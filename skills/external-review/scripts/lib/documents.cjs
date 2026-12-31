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
const PURPOSE_PREFIX = '**Purpose:**';
const REVIEW_NAME = { spec: 'review', plan: 'plan-review', implementation: 'implementation-review',
  document: 'document-review' };
// The file name of a review of any phase.
const REVIEW_FILE_NAME = /^(?:plan-|implementation-|document-)?review-[1-9]\d*\.md$/;
// Inline links as in CommonMark. A bracket that is escaped or in backticks is
// ordinary text, so those are parts of their own.
const LABEL_PART = /\\.|(?<!`)(`+)(?!`).*?(?<!`)\1(?!`)|[[\]]/g;
const ANGLED_TARGET = /^<((?:\\.|[^<>\\])*)>/;
const LINK_END = /^(?:\s+(?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\((?:\\.|[^()\\])*\)))?\s*\)/;
const ESCAPED = /\\([!-/:-@[-`{-~])/g;

// The folder of a document's reviews: the document's path without ".md".
const reviewFolder = (document) => document.replace(/\.md$/, '');

// The start of the paths of a phase's reviews, up to the number of the round.
const reviewStem = (phase, document) => `${reviewFolder(document)}/${REVIEW_NAME[phase]}-`;

const reviewPath = (phase, document, round) => `${reviewStem(phase, document)}${round}.md`;

// Why the document can have no folder for its reviews, or null. Without ".md" the folder
// would be the document itself, and a name that starts with a dot leaves none of its own:
// ".md" gives the folder of the document, ".git.md" that of Git. `named` says in the
// message how the document was named, when the request did not name it.
function nameFault(document, named = `the document ${document}`) {
  const name = path.posix.basename(document);
  if (name.endsWith('.md') && !name.startsWith('.')) return null;
  return `${named} can have no reviews: its file name must end in ".md" and must not start with a dot`;
}

// The name that a review in the folder of its document had before reviews got folders:
// "x/review-2.md" was "x.review-2.md". Null for a file that is no review in a folder.
function oldReviewName(file) {
  const folder = path.posix.dirname(file);
  const name = path.posix.basename(file);
  if (folder === '.' || !REVIEW_FILE_NAME.test(name)) return null;
  return `${folder}.${name}`;
}

// Without the newline handling of git(), which drops a final newline.
function readCommitted(top, commit, file) {
  const object = `${commit}:${file}`;
  const text = tryGit(top, ['cat-file', 'blob', object]);
  if (text === null) return null;
  const size = Number(git(top, ['cat-file', '-s', object]));
  return Buffer.byteLength(text) < size ? `${text}\n` : text;
}

// Whether the path is, or leads to, a pipe, a socket or a device. To open one can wait for
// ever, so its type is looked at first.
function isSpecialFile(top, file) {
  try {
    const stat = fs.statSync(path.join(top, file));
    return !stat.isFile() && !stat.isDirectory();
  } catch (error) {
    if (['ENOENT', 'ENOTDIR'].includes(error.code)) return false;
    throw error;
  }
}

function readAt(top, commit, file) {
  if (commit !== null) return readCommitted(top, commit, file);
  if (isSpecialFile(top, file)) return null;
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
  // An entry is "<mode> <type> <object>", a tab and the path. Folders are left out here too.
  const args = ['--literal-pathspecs', 'ls-tree', '-z', 'HEAD'];
  if (folder !== '.') args.push('--', `${folder}/`);
  const committed = (tryGit(top, args) ?? '').split('\0').filter(Boolean)
    .map((entry) => [entry.slice(0, entry.indexOf('\t')).split(' ')[1], entry.slice(entry.indexOf('\t') + 1)])
    .filter(([type]) => type === 'blob')
    .map(([, file]) => file);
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
  const { present, committed } = filesInFolder(top, reviewFolder(document));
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

// The length of a target without angle brackets: up to the first whitespace or
// the ")" that closes the link. Null when its own parentheses do not match.
function bareLength(text) {
  if (text.startsWith('<')) return null;
  let depth = 0;
  for (const { 0: found, index } of text.matchAll(/\\[()\\]|[()\s]/g)) {
    if (found === '(') depth += 1;
    else if (found === ')' && depth > 0) depth -= 1;
    else if (found.length === 1) return depth === 0 ? index : null;
  }
  return null;
}

// Two backticks that belong to different links can take in what is between them.
const quotesLink = (part) => part.startsWith('`') && part.includes('](');

// The index after the "]" that closes the bracket at `start`. Null when none
// does, or when the text holds a link itself: then only the inner one is a link.
// An image may stand there.
function labelEnd(line, start) {
  const text = line.slice(start);
  const open = [];
  for (const { 0: found, index } of text.matchAll(LABEL_PART)) {
    if (quotesLink(found)) return null;
    if (found === '[') open.push(index);
    if (found !== ']') continue;
    const from = open.pop();
    if (open.length === 0) return start + index + 1;
    if (text[index + 1] === '(' && text[from - 1] !== '!') return null;
  }
  return null;
}

// The inline links in a line, as { index, target, raw }. The target is null
// when what follows the link's text cannot be read as a target and an optional
// title; `raw` is the line from the link on. `unread` is the line from the first
// bracket on that belongs to no inline link, such as that of a reference link,
// or null. In backticks only what looks like a link counts for it.
function linksIn(line) {
  const links = [];
  let unread = null;
  const part = new RegExp(LABEL_PART);
  for (let match = part.exec(line); match !== null; match = part.exec(line)) {
    const { 0: found, index } = match;
    const end = found === '[' ? labelEnd(line, index) : null;
    if (end === null || line[end] !== '(') {
      if (found === '[' || found === ']' || quotesLink(found)) unread ??= line.slice(index);
      continue;
    }
    const start = end + /^\(\s*/.exec(line.slice(end))[0].length;
    const rest = line.slice(start);
    const angled = ANGLED_TARGET.exec(rest);
    const length = angled ? angled[0].length : bareLength(rest);
    const close = length === null ? null : LINK_END.exec(rest.slice(length));
    const target = close && (angled ? angled[1] : rest.slice(0, length));
    links.push({ index, target, raw: line.slice(index) });
    part.lastIndex = close ? start + length + close[0].length : start;
  }
  return { links, unread };
}

// The file a link in the file `from` names, or null when it names no file of
// the repository (a URL, or only a #fragment). A link that cannot be read
// stands for itself: no file has that name, so it is reported as missing.
function resolveLink(from, { target, raw }) {
  if (target === null) return raw;
  const file = target.replace(ESCAPED, '$1').replace(/#.*/, '');
  if (file === '' || /^[a-z][a-z0-9+.-]*:/i.test(file)) return null;
  let decoded = file;
  try {
    decoded = decodeURIComponent(file);
  } catch {
    // A "%" that starts no escape is part of the name.
  }
  return path.posix.join(path.posix.dirname(from), decoded);
}

// What the Spec line of a plan names: a link, or a path as text. Null without the line.
function specReference(planText) {
  const rest = lineAfter(planText, SPEC_PREFIX);
  if (!rest) return null;
  // Whichever comes first: a link (its text may be in backticks) or backticks.
  const [link] = linksIn(rest).links;
  const quoted = /`([^`]+)`/.exec(rest);
  if (link && !(quoted?.index < link.index)) return { link };
  return { text: quoted ? quoted[1] : rest };
}

function specOfPlan(planText, planPath) {
  const named = specReference(planText);
  if (named === null) return null;
  return named.link ? resolveLink(planPath, named.link) : path.posix.normalize(named.text);
}

// Whether specOfPlan gives the text of a link that cannot be read, and not a path.
const unreadSpecLink = (planText) => specReference(planText)?.link?.target === null;

// What cannot be read as a link is listed as it stands, like a link without a
// readable target. Text and backticks without a link are no source.
function sourcesOfSpec(specText, specPath) {
  const rest = lineAfter(specText, SOURCES_PREFIX) ?? '';
  const { links, unread } = linksIn(rest);
  return [...links.map((link) => resolveLink(specPath, link)), unread].filter((file) => file !== null);
}

// What a document says its purpose is: the text after the first Purpose line, or null
// without the line or when nothing follows it.
const purposeOf = (text) => lineAfter(text, PURPOSE_PREFIX) || null;

// The metadata lines, Purpose before Sources, that start more than one line.
function duplicatedMetadata(text) {
  const { lines } = outsideFences(text);
  return [PURPOSE_PREFIX, SOURCES_PREFIX]
    .filter((prefix) => lines.filter((l) => l.text.startsWith(prefix)).length > 1);
}

// With a tab or four spaces before it, the line can be an indented code block.
const hasOptOut = (specText) =>
  outsideFences(specText).lines.some((l) => l.text.replace(/^ {1,3}/, '').trimEnd() === OPT_OUT_LINE);

// Whether the file is a review: it has the name of one, and the document whose folder it
// is in is in HEAD. A plan may be called like a review where no document has that folder.
function isReview(top, file) {
  const folder = path.posix.dirname(file);
  return folder !== '.' && REVIEW_FILE_NAME.test(path.posix.basename(file))
    && tryGit(top, ['cat-file', '-t', `HEAD:${folder}.md`]) === 'blob';
}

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
    .filter((file) => !isReview(top, file) && specOfPlan(readAt(top, 'HEAD', file), file) === spec)
    .sort();
}

module.exports = {
  reviewPath, nameFault, oldReviewName, listReviews, isSpecialFile, readAt,
  specOfPlan, unreadSpecLink, sourcesOfSpec, OPT_OUT_LINE, hasOptOut, plansOfSpec,
  PURPOSE_PREFIX, purposeOf, duplicatedMetadata,
};
