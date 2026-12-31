'use strict';
// Whether a run of the reviewer is clean, with every reason why not, and the move of the
// review of one that is not.

const fs = require('node:fs');
const path = require('node:path');
const { isDeepStrictEqual } = require('node:util');

const { git } = require('./git.cjs');
const { isAnswered, parseReview } = require('./review-file.cjs');
const { phaseNames } = require('./state-checks.cjs');
const { closingLines } = require('./closing-line.cjs');
const { addedBy, untrackedRecord, isUnchanged, describeChanges } = require('./project-changes.cjs');

// --- The review file ---

const statOf = (top, file) => fs.lstatSync(path.join(top, file), { throwIfNoEntry: false });

// Whether the path is a regular file that is not in the index. The query names such a file
// also when an ignore rule covers it. It does not look at the history: a committed file that
// was taken out of the index is named too, and `changed.review` tells it apart.
const isUntrackedFile = (top, file) => statOf(top, file)?.isFile() === true
  && git(top, ['--literal-pathspecs', 'ls-files', '--others', '-z', '--', file]) === `${file}\0`;

// Moves the review into the log folder and returns its new path, or null when there is
// nothing to move: a folder, a link, and a file in the index or in a commit stay where they
// are. Without `changed` the history is asked here, and a failure of that keeps the file.
function moveReview(top, reviewFile, logFolder, changed) {
  if (!statOf(top, reviewFile)?.isFile()) return null;
  const isTracked = changed === null ? addedBy(top, reviewFile) !== null : changed.review !== null;
  if (isTracked || !isUntrackedFile(top, reviewFile)) return null;
  const [from, to] = [path.join(top, reviewFile), path.join(logFolder, path.basename(reviewFile))];
  try {
    fs.renameSync(from, to);
  } catch (error) {
    if (error.code !== 'EXDEV') throw error; // the log folder is on another file system
    fs.copyFileSync(from, to);
    fs.unlinkSync(from);
  }
  return to;
}

// Removes the folder when it is an empty folder. One that is missing, not empty or not a
// folder stays as it is.
function dropEmptyFolder(top, folder) {
  try {
    fs.rmdirSync(path.join(top, folder));
  } catch (error) {
    if (!['ENOENT', 'ENOTEMPTY', 'EEXIST', 'ENOTDIR'].includes(error.code)) throw error;
  }
}

// --- The judgment ---

// The reasons why a run is not clean. attempt() returns what the look returns; a look that
// throws gives null and a reason. Two looks can fail for one cause, which is named once.
function reasonList() {
  const reasons = [];
  const report = (code, message) => reasons.push({ code, message });
  const attempt = (look) => {
    try {
      return look();
    } catch (error) {
      const reason = { code: 'check-failed', message: error.message };
      if (!reasons.some((other) => isDeepStrictEqual(other, reason))) reasons.push(reason);
      return null;
    }
  };
  return { reasons, report, attempt };
}

function checkExit({ code, signal }, report) {
  if (signal !== null) report('signal', `the reviewer was ended by the signal ${signal}`);
  else if (code !== 0) report('exit-code', `the reviewer ended with exit code ${code}`);
}

const lineOf = ({ round, phase, verdict, open }) => `Review ${round} of the ${phase}: ${verdict}. `
  + `${Object.entries(open).map(([severity, count]) => `${severity}: ${count}`).join(', ')}.`;

// The last message has to hold one closing line, the one for this round and this review.
// Without a readable header there is no verdict and there are no counts to compare it with.
function checkLastMessage(lastMessage, { phase, round }, header, report) {
  if (lastMessage === null || lastMessage.trim() === '') {
    report('no-last-message', `the reviewer's last message is ${lastMessage === null ? 'missing' : 'empty'}`);
    return;
  }
  const isRefusal = lastMessage.trimStart().startsWith('skill-mismatch:');
  if (isRefusal) report('refused', `the reviewer refused: ${lastMessage.trim()}`);

  const lines = closingLines(lastMessage);
  const wanted = { round, phase, ...(header && { verdict: header.verdict, open: header.open }) };
  const shown = header ? lineOf(wanted) : `Review ${round} of the ${phase}: …`;
  const isWanted = (line) => isDeepStrictEqual(header ? line : { round: line.round, phase: line.phase }, wanted);
  const others = lines.filter((line) => !isWanted(line));
  if (lines.length === 0 && !isRefusal) {
    report('no-closing-line', `the last message has no closing line; expected "${shown}"`);
  }
  if (lines.length > 1) {
    report('closing-line-repeated', `the last message has ${lines.length} closing lines; expected one, "${shown}"`);
  }
  if (others.length > 0) {
    report('closing-line-differs',
      `the closing line is ${others.map((line) => `"${lineOf(line)}"`).join(' and ')}; expected "${shown}"`);
  }
}

// Why the state after the run shows no valid review of the round, or null when it does. A
// link does not count, also when it leads to a valid review. Without a state, only the file
// itself is looked at.
function reviewFault(top, { phase, round, reviewFile }, state) {
  const stat = statOf(top, reviewFile);
  if (stat === undefined) return `there is no file at ${reviewFile}`;
  if (!stat.isFile()) return `${reviewFile} is ${stat.isSymbolicLink() ? 'a link' : 'not a regular file'}`;
  if (state === null) return null;
  if (state.phase !== phase || state.round !== round || state.reviewFile !== reviewFile) {
    const problems = state.problems.map((problem) => `; ${problem.message}`).join('');
    return `the state does not show round ${round} of the ${phase} as the one under review any more${problems}`;
  }
  return state.review.valid ? null : `${reviewFile}: ${state.review.errors.join('; ')}`;
}

// Reports every reason why the run is not clean, so none for a clean one. What could not be
// looked at is null, and has its reason already. `lastMessage` is what lastMessageOf() of
// reviewers.cjs returns; its `text` is null when the reviewer left no last message.
function judge(top, due, { exit, lastMessage, text, state, after, changed }, { report, attempt }) {
  const { reviewFile } = due;

  if (exit !== null) checkExit(exit, report);
  const header = text === null ? null : parseReview(text, phaseNames(due.phase)).header;
  if (lastMessage !== null) checkLastMessage(lastMessage.text, due, header, report);
  const fault = attempt(() => reviewFault(top, due, state));
  if (fault !== null) report('no-valid-review', fault);
  if (text !== null && isAnswered(text)) report('review-answered', `${reviewFile} already holds a response of the author`);
  if (changed === null) return;
  // The author could not commit its response to such a review: git add or git commit refuses
  // the file. Where Git does not confirm that it is untracked, moveReview() leaves it alone.
  const isListed = changed.review !== null || after.status.includes(untrackedRecord(reviewFile));
  if (!isListed && attempt(() => statOf(top, reviewFile)?.isFile())) {
    const isUntracked = attempt(() => isUntrackedFile(top, reviewFile));
    report('review-not-listed', `git status has no entry for the new file ${reviewFile}; ${isUntracked
      ? 'an ignore rule is the likely cause'
      : 'Git does not confirm that it is untracked, so it stays in the project'}`);
  }
  if (!isUnchanged(changed)) report('project-changed', `the project changed during the run: ${describeChanges(changed)}`);
}

module.exports = { statOf, moveReview, dropEmptyFolder, reasonList, judge };
