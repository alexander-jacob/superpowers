'use strict';
// The request, and whether the reviewer's copy of the skill is the one it was made for.
// The state script loads this before any other module that a refusal does not need: a
// copy that lacks one of those still has to say that it differs. So this file may
// require only git.cjs.

const fs = require('node:fs');
const path = require('node:path');

const { tops, resolveCommit } = require('./git.cjs');

const FEATURE_PHASES = ['spec', 'plan', 'implementation'];
const DOCUMENT_PHASE = 'document';
const PHASES = [...FEATURE_PHASES, DOCUMENT_PHASE];
const CLIS = ['claude', 'codex'];
const ROLES = ['author', 'reviewer'];

class RequestError extends Error {}

function checkRequest({ role, phase, document, commit, base, head, skill, cli, extraRounds = 0 }) {
  const oneOf = (name, value, allowed) => {
    if (!allowed.includes(value)) throw new RequestError(`${name} must be one of ${allowed.join(', ')}`);
  };
  oneOf('role', role, ROLES);
  oneOf('phase', phase, PHASES);
  if (cli !== undefined) oneOf('cli', cli, CLIS);
  if (!document) throw new RequestError('the document is missing');
  if (skill !== undefined && role !== 'reviewer') throw new RequestError('--skill is only for the reviewer');
  if (!Number.isInteger(extraRounds) || extraRounds < 0) {
    throw new RequestError('extra rounds must be a whole number of 0 or more');
  }
  if (phase !== 'implementation') {
    if (base !== undefined || head !== undefined) {
      throw new RequestError('base and head are only allowed for implementation');
    }
  } else if (commit !== undefined || (base === undefined) !== (head === undefined)) {
    throw new RequestError('implementation takes base and head together, and no commit');
  }
}

// --- The two copies of the skill ---

// A value as a JSON string without a line break. JSON leaves in U+0085, U+2028 and
// U+2029, which some readers take for one.
const quoted = (value) => JSON.stringify(value)
  .replace(/[\u0085\u2028\u2029]/g, (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`);

// What is wrong with the fingerprint the command gave the reviewer, or null. The
// reviewer passes this on as one line.
function skillFault(own, given) {
  if (given === own) return null;
  const said = given === undefined ? 'names no fingerprint'
    : /^[0-9a-f]{12}$/.test(given) ? `expects ${given}`
      : `names ${quoted(given)}, which is not a fingerprint`;
  return `this CLI runs external-review ${own}, the command ${said}.`;
}

// --- Paths ---

const outside = (file) => file === '..' || file.startsWith('../');

const relativeTo = (root, file) => path.relative(root, file).split(path.sep).join('/');

function realFolder(file) {
  try {
    return path.join(fs.realpathSync(path.dirname(file)), path.basename(file));
  } catch {
    return file;
  }
}

// An absolute path into the main worktree stands for the same path in this one.
function repoPath({ top, mainTop }, document) {
  if (!path.isAbsolute(document)) return path.posix.normalize(document);
  for (const file of [document, realFolder(document)]) {
    for (const root of [top, mainTop]) {
      const relative = relativeTo(root, file);
      if (!outside(relative)) return relative;
    }
  }
  return relativeTo(top, document);
}

// --- The start of the state ---

// The documents of a request, before anything is read: those of a feature, and that of a
// single document, which is reviewed apart from any feature.
const openedFeature = (phase, file) => ({
  spec: phase === 'spec' ? file : null,
  plan: phase === 'spec' ? null : file,
  plans: [],
  sources: [],
  optOut: false,
  optOutUncommitted: false,
  inHead: { spec: false, plan: false },
  commitBeforeExecution: false,
});

const openedDocument = (file) => ({
  document: file, purpose: null, sources: [], alsoReviewedAs: [], inHead: { document: false },
});

// The state before anything but the request is known. When `refused` is true, it is
// also the final one. `failure` is the error of a repository where HEAD leads to no commit,
// or null. Only the author gets it: a reviewer run can be the cause, and completeState()
// looks for one.
function openRequest(cwd, request, own) {
  checkRequest(request);
  const roots = tops(cwd);
  const { top } = roots;
  const failure = resolveCommit(top, 'HEAD') === null ? new RequestError('the repository has no commit yet') : null;
  if (failure !== null && request.role !== 'author') throw failure;

  const fullId = (id) => (id === undefined ? null : resolveCommit(top, id));
  const file = repoPath(roots, request.document);
  const state = {
    skill: { fingerprint: own },
    config: null,
    reviewer: null,
    request: {
      phase: request.phase,
      commit: fullId(request.commit),
      base: fullId(request.base),
      head: fullId(request.head),
    },
    documents: request.phase === DOCUMENT_PHASE ? openedDocument(file) : openedFeature(request.phase, file),
    phases: {},
    phase: null,
    round: null,
    reviewFile: null,
    earlierReviews: [],
    turn: 'none',
    review: null,
    problems: [],
  };
  const report = (code, message) => state.problems.push({ code, message });

  // The skill. With another version of it, nothing further could be trusted.
  const mismatch = request.role === 'reviewer' ? skillFault(own, request.skill) : null;
  if (mismatch) report('skill-mismatch', mismatch);
  return { roots, file, state, refused: mismatch !== null, failure };
}

module.exports = { FEATURE_PHASES, DOCUMENT_PHASE, PHASES, CLIS, RequestError, outside, relativeTo, openRequest };
