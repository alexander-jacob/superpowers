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
// Inline links as in CommonMark. A link's text may hold one level of brackets.
const LINK_START = /\[(?:\\.|\[[^\]]*\]|[^\\[\]])*\]\(\s*/g;
const ANGLED_TARGET = /^<((?:\\.|[^<>\\])*)>/;
const LINK_END = /^(?:\s+(?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\((?:\\.|[^()\\])*\)))?\s*\)/;
const ESCAPED = /\\([!-/:-@[-`{-~])/g;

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

// The links in a line: { index, target, raw }. The target is null when what
// follows the link's text cannot be read as a target and an optional title;
// `raw` is the line from the link on.
function linksIn(line) {
  const links = [];
  const start = new RegExp(LINK_START);
  for (let match = start.exec(line); match !== null; match = start.exec(line)) {
    const rest = line.slice(start.lastIndex);
    const angled = ANGLED_TARGET.exec(rest);
    const length = angled ? angled[0].length : bareLength(rest);
    const end = length === null ? null : LINK_END.exec(rest.slice(length));
    const target = end && (angled ? angled[1] : rest.slice(0, length));
    links.push({ index: match.index, target, raw: line.slice(match.index) });
    if (end) start.lastIndex += length + end[0].length;
  }
  return links;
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

function specOfPlan(planText, planPath) {
  const rest = lineAfter(planText, SPEC_PREFIX);
  if (!rest) return null;
  // Whichever comes first: a link (its text may be in backticks) or backticks.
  const [link] = linksIn(rest);
  const quoted = /`([^`]+)`/.exec(rest);
  if (link && !(quoted?.index < link.index)) return resolveLink(planPath, link);
  return path.posix.normalize(quoted ? quoted[1] : rest);
}

function sourcesOfSpec(specText, specPath) {
  const rest = lineAfter(specText, SOURCES_PREFIX) ?? '';
  return linksIn(rest).map((link) => resolveLink(specPath, link)).filter((file) => file !== null);
}

// With a tab or four spaces before it, the line can be an indented code block.
const hasOptOut = (specText) =>
  outsideFences(specText).lines.some((l) => l.text.replace(/^ {1,3}/, '').trimEnd() === OPT_OUT_LINE);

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
