'use strict';
// Where specs, plans and review files are, and how they name each other.
// All paths are relative to the top of the working tree, with "/".

const fs = require('node:fs');
const path = require('node:path');
const { GitError, git, tryGit } = require('./git.cjs');
const { outsideFences, isAnswered } = require('./review-file.cjs');

const OPT_OUT_LINE = 'External review: off for this change. <!-- external-review: off -->';

const SPEC_PREFIX = '**Spec:**';
const SOURCES_PREFIX = '**Sources:**';
const REVIEW_INFIX = { spec: 'review', plan: 'plan-review', implementation: 'implementation-review' };
const REVIEW_FILE = /\.(?:plan-|implementation-)?review-[1-9]\d*\.md$/;
// A target in angle brackets may contain spaces; a title may follow either form.
const LINK = String.raw`\[[^\]]*\]\((?:<([^>]*)>|([^)\s]+))(?:\s+"[^"]*")?\)`;

// The document's path without ".md", followed by the phase's infix.
const reviewStem = (phase, document) => `${document.replace(/\.md$/, '')}.${REVIEW_INFIX[phase]}-`;

const reviewPath = (phase, document, round) => `${reviewStem(phase, document)}${round}.md`;

// Without the newline handling of git(), which drops a final newline.
function readCommitted(top, commit, file) {
  const object = `${commit}:${file}`;
  const text = tryGit(top, ['cat-file', 'blob', object]);
  if (text === null) return null;
  const size = Number(git(top, ['cat-file', '-s', object]));
  return Buffer.byteLength(text) < size ? `${text}\n` : text;
}

function readAt(top, commit, file) {
  if (commit !== null) return readCommitted(top, commit, file);
  try {
    return fs.readFileSync(path.join(top, file), 'utf8');
  } catch (error) {
    if (['ENOENT', 'ENOTDIR', 'EISDIR'].includes(error.code)) return null;
    throw error;
  }
}

function filesInFolder(top, folder) {
  let present = [];
  try {
    present = fs.readdirSync(path.join(top, folder), { withFileTypes: true })
      .filter((entry) => !entry.isDirectory())
      .map((entry) => path.posix.join(folder, entry.name));
  } catch (error) {
    if (!['ENOENT', 'ENOTDIR'].includes(error.code)) throw error;
  }
  const args = ['--literal-pathspecs', 'ls-tree', '-z', '--name-only', 'HEAD'];
  if (folder !== '.') args.push('--', `${folder}/`);
  const committed = (tryGit(top, args) ?? '').split('\0').filter(Boolean);
  return { present, committed };
}

// The two comparisons are separate: a staged edit that the working copy takes
// back shows only in the first.
function differsFromHead(top, file) {
  const same = (...options) =>
    tryGit(top, ['--literal-pathspecs', 'diff', ...options, '--quiet', '--', file]) !== null;
  return !same('--cached') || !same();
}

function listReviews(top, phase, document) {
  const stem = reviewStem(phase, document);
  const { present, committed } = filesInFolder(top, path.posix.dirname(document));
  const reviews = [];
  for (const file of new Set([...present, ...committed])) {
    const match = file.startsWith(stem) && /^([1-9]\d*)\.md$/.exec(file.slice(stem.length));
    if (!match) continue;
    const text = committed.includes(file) ? readAt(top, 'HEAD', file) : null;
    const inHead = text !== null;
    reviews.push({
      round: Number(match[1]),
      path: file,
      inHead,
      answeredInHead: inHead && isAnswered(text),
      dirty: !inHead || differsFromHead(top, file),
    });
  }
  return reviews.sort((a, b) => a.round - b.round);
}

// What follows the prefix on the first line that starts with it, or null.
// Lines in fenced code blocks are ordinary text.
function lineAfter(text, prefix) {
  const line = outsideFences(text).lines.find((l) => l.text.startsWith(prefix));
  return line === undefined ? null : line.text.slice(prefix.length).trim();
}

// A link target as written in the file `from`, or null when it names no file
// of the repository (a URL, or only a #fragment).
function resolveTarget(from, target) {
  const file = target.replace(/#.*/, '');
  if (file === '' || /^[a-z][a-z0-9+.-]*:/i.test(file)) return null;
  let decoded = file;
  try {
    decoded = decodeURIComponent(file);
  } catch {
    // A "%" that starts no escape is part of the name.
  }
  return path.posix.join(path.posix.dirname(from), decoded);
}

function specOfPlan(planText, planPath) {
  const rest = lineAfter(planText, SPEC_PREFIX);
  if (!rest) return null;
  // Whichever comes first: a link (its text may be in backticks) or backticks.
  const match = new RegExp(`${LINK}|\`([^\`]+)\``).exec(rest);
  const link = match?.[1] ?? match?.[2];
  if (link !== undefined) return resolveTarget(planPath, link);
  return path.posix.normalize(match ? match[3] : rest);
}

function sourcesOfSpec(specText, specPath) {
  const rest = lineAfter(specText, SOURCES_PREFIX) ?? '';
  return [...rest.matchAll(new RegExp(LINK, 'g'))]
    .map((match) => resolveTarget(specPath, match[1] ?? match[2]))
    .filter((file) => file !== null);
}

const hasOptOut = (specText) =>
  outsideFences(specText).lines.some((l) => l.text.trim() === OPT_OUT_LINE);

function plansOfSpec(top, spec) {
  let found;
  try {
    found = git(top, ['grep', '-lz', '-F', SPEC_PREFIX, 'HEAD', '--', '*.md']);
  } catch (error) {
    // Status 1 is "no match"; anything else must not pass for "no plans".
    if (error instanceof GitError && error.status === 1) return [];
    throw error;
  }
  return found.split('\0')
    .filter(Boolean)
    .map((entry) => entry.slice('HEAD:'.length))
    .filter((file) => !REVIEW_FILE.test(file) && specOfPlan(readAt(top, 'HEAD', file), file) === spec)
    .sort();
}

module.exports = {
  reviewPath, listReviews, readAt, specOfPlan, sourcesOfSpec, OPT_OUT_LINE, hasOptOut, plansOfSpec,
};
