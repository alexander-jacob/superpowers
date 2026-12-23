'use strict';
// Whose turn it is in a feature's external review, and what stands in the way.
// All paths in the result are relative to the top of the working tree, with "/".

const fs = require('node:fs');
const path = require('node:path');

const { tops, resolveCommit } = require('./git.cjs');
const { PHASES, CLIS, loadConfig, effectiveMode, reviewerFor, configEdits } = require('./config.cjs');
const { isAnswered, parseReview, validateReview } = require('./review-file.cjs');
const {
  reviewPath, readAt, specOfPlan, sourcesOfSpec, hasOptOut, plansOfSpec,
} = require('./documents.cjs');
const { fingerprint, SKILL_DIR } = require('./fingerprint.cjs');
const { changedInputs, uncommittedInputs, missingInputs } = require('./inputs.cjs');
const {
  namedCommit, ownRangeFault, lostOwnBase, featureReviews, assessApprovals, requestFault,
} = require('./state-checks.cjs');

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

// What is wrong with the fingerprint the command gave the reviewer, or null.
function skillFault(own, given) {
  if (given === own) return null;
  const said = given === undefined ? 'names no fingerprint'
    : /^[0-9a-f]{12}$/.test(given) ? `expects ${given}`
      : `names "${given}", which is not a fingerprint`;
  return `this CLI runs external-review ${own}, the command ${said}.`;
}

// --- Paths and documents ---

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

const readWorking = (root, file) => (outside(file) ? null : readAt(root, null, file));

// The feature's documents and what is missing of them. Upstream leaves a plan
// uncommitted in the main checkout, so a linked worktree may not have it. The
// plan found there serves only to find the spec and its opt-out line.
function findDocuments({ top, mainTop }, phase, file) {
  const requested = readWorking(top, file);
  const missing = [];
  if (requested === null) {
    missing.push(`the ${phase === 'spec' ? 'spec' : 'plan'} ${file} is not in this working tree`);
  }

  let spec = file;
  let specText = requested;
  if (phase !== 'spec') {
    const planText = requested ?? readWorking(mainTop, file);
    spec = planText === null ? null : specOfPlan(planText, file);
    specText = spec === null ? null : readWorking(top, spec);
    if (requested === null) {
      if (spec !== null) specText ??= readWorking(mainTop, spec);
    } else if (spec === null) {
      missing.push(`the plan ${file} names no spec on a "**Spec:**" line`);
    } else if (specText === null) {
      missing.push(`the spec ${spec}, named by the plan ${file}, is not in this working tree`);
    }
  }

  const plan = phase === 'spec' ? null : file;
  const plans = new Set(spec === null ? [] : plansOfSpec(top, spec));
  if (plan !== null) plans.add(plan);
  const inHead = (document) => document !== null && readAt(top, 'HEAD', document) !== null;
  return {
    missing,
    documents: {
      spec,
      plan,
      plans: [...plans],
      sources: specText === null ? [] : sourcesOfSpec(specText, spec),
      optOut: specText !== null && hasOptOut(specText),
      inHead: { spec: inHead(spec), plan: inHead(plan) },
    },
  };
}

// --- Review files ---

// An id that names no commit is reported as such, not as a different commit.
function sameCommit(top) {
  return (actual, wanted) => {
    const commit = namedCommit(top, actual);
    return commit === null ? null : commit === resolveCommit(top, wanted);
  };
}

// Whether any line is the response marker, also one inside a code block. A block
// the reviewer never closed can hide a real response, which must not be
// overwritten, so a marker that is only quoted counts too.
const holdsResponse = (text) => text.split('\n').some((line) => isAnswered(line));

// The review file of the next round, checked against the request. The request
// names commits for its own phase only, and may leave them out. A review is then
// measured by the fixed base of the implementation, once there is one, and
// otherwise by the commits it names itself, which must exist. Its range and its
// inputs are checked in any case, because the request may not name them. A review
// whose inputs have changed since is not valid either; `stale` lists them.
// `lostBase` is the review's own base, if a rewrite took it out of the branch and
// the request does not name another one.
function readPending(top, request, documents, fixedBase, { phase, document, round, path: file, inHead }) {
  const text = readWorking(top, file) ?? readAt(top, 'HEAD', file) ?? '';
  const parsed = parseReview(text);
  const { header } = parsed;
  const asked = phase === request.phase ? request : {};
  const expected = {
    phase,
    round,
    commit: (phase === 'implementation' ? asked.head : asked.commit) ?? header?.commit,
    base: asked.base ?? fixedBase?.commit ?? fixedBase?.id ?? header?.base,
  };
  const earlier = round > 1 ? readAt(top, 'HEAD', reviewPath(phase, document, round - 1)) : null;
  const previous = earlier === null ? null : parseReview(earlier);
  const errors = validateReview(parsed, expected, previous, sameCommit(top));
  const ownBaseCounts = phase === 'implementation' && fixedBase === null && header?.base !== undefined
    && sameCommit(top)(header.base, expected.base);
  const lostBase = ownBaseCounts ? lostOwnBase(top, file, header) : null;
  if (lostBase) errors.push(lostBase.unsettled);
  if (errors.length === 0) {
    const useless = phase === 'implementation' ? ownRangeFault(top, header) ?? fixedBase?.unsettled : null;
    if (useless) errors.push(useless);
    const absent = missingInputs(top, phase, documents, namedCommit(top, header.commit));
    if (absent.length > 0) errors.push(`not in the reviewed commit ${header.commit}: ${absent.join(', ')}`);
  }
  const stale = errors.length > 0 ? []
    : changedInputs(top, phase, documents, namedCommit(top, header.commit), 'HEAD');
  if (stale.length > 0) errors.push(`changed since the reviewed commit ${header.commit}: ${stale.join(', ')}`);

  const valid = errors.length === 0;
  const review = { valid, errors, replaceable: !valid && !inHead && !holdsResponse(text) };
  if (header) Object.assign(review, { verdict: header.verdict, open: header.open, upheld: header.upheld });
  return { review, stale, lostBase };
}

// The rounds of one phase of one document: the answered review files, oldest
// first, and the review of the round after them, if its file exists.
function readRounds(top, request, documents, reviews, fixedBase, phase) {
  const document = phase === 'spec' ? documents.spec : documents.plan;
  const files = reviews.filter((file) => file.phase === phase && file.document === document);
  const answered = files.filter((file) => file.answeredInHead);
  const round = answered.length + 1;
  const next = files.find((file) => file.round === round);
  const pending = next ? readPending(top, request, documents, fixedBase, next)
    : { review: null, stale: [], lostBase: null };
  return { document, round, answered, ...pending };
}

// --- The rules ---

function describeConfig(top, { status, path: file, source, errors, config }) {
  if (status === 'none') return { status };
  const found = { status, path: relativeTo(top, file), edits: configEdits(top) };
  if (status === 'invalid') return { ...found, errors };
  const { enabled, mode, maxCycles } = config;
  return { ...found, source, enabled, mode, maxCycles };
}

function describePhase(config, request, phase) {
  const max = config.maxCycles[phase] + (phase === request.phase ? request.extraRounds ?? 0 : 0);
  return { mode: effectiveMode(config, phase), approved: false, reopened: false, used: 0, max, left: max };
}

const isDue = ({ mode, approved }) => mode !== 'off' && !approved;

// Whose turn it is in the phase under review. Without a document, as for the
// plan after a request for the spec, only the phase itself is known.
function takeTurn(state, phase, { document, round, answered, review }) {
  state.phase = phase;
  if (document === null) return;
  state.round = round;
  state.reviewFile = reviewPath(phase, document, round);
  state.earlierReviews = answered.map((file) => file.path);
  state.review = review;
  state.turn = review?.valid ? 'author' : 'reviewer';
}

// The review the author is about to take. The reviewer finds the same faults in
// `review.errors`, where they are no obstacle to a retry.
function checkReview(top, state, stale, commitsOnly, report) {
  const { review, reviewFile } = state;
  if (review === null) return;
  if (!review.valid) {
    report(stale.length > 0 ? 'review-stale' : 'review-invalid', `${reviewFile}: ${review.errors.join('; ')}`);
    if (stale.length === 0) return;
  }
  const edited = commitsOnly ? null : editedInputs(top, state.phase, state.documents);
  if (edited) report('uncommitted-inputs', edited);
}

function editedInputs(top, phase, documents) {
  const edits = Object.entries(uncommittedInputs(top, phase, documents))
    .filter(([, files]) => files.length > 0)
    .map(([kind, files]) => `${kind}: ${files.join(', ')}`);
  return edits.length > 0 ? `uncommitted changes, ${edits.join('; ')}` : null;
}

function reportWrongPhase({ phases, phase: due }, requested, report) {
  const { mode, approved } = phases[requested];
  const why = mode === 'off' ? 'off' : approved ? 'approved' : 'not under review yet';
  report('wrong-phase', `the ${requested} is ${why}; ${due === null ? 'no phase is due' : `the ${due} is due`}`);
}

// What keeps the reviewer from writing the round's file, in this order.
function checkPlace(top, state, requested, report) {
  if (state.phase !== requested) {
    reportWrongPhase(state, requested, report);
    return;
  }
  const edited = editedInputs(top, requested, state.documents);
  if (edited) {
    report('uncommitted-artifact', edited);
  } else if (state.review && !state.review.replaceable) {
    state.turn = 'author';
    report('author-turn', `${state.reviewFile} exists and may not be replaced; it is the author's turn`);
  }
}

// Only the author hears of the cap. A round granted in the author's session is
// stored nowhere, so the reviewer cannot tell it from one too many.
function checkCap(state, report) {
  if (state.turn === 'none') return;
  const needsRound = state.turn === 'reviewer' || state.review.verdict === 'changes-required';
  const { used, max, left } = state.phases[state.phase];
  if (needsRound && left < 1) {
    report('cap-reached', `the ${state.phase} needs another review, and ${used} of ${max} are used`);
  }
}

function checkUpheld(state, report) {
  if (state.turn === 'author' && state.review.upheld.length > 0) {
    report('upheld', `the reviewer upholds rejected findings: ${state.review.upheld.join(', ')}`);
  }
}

function computeState(cwd, request) {
  checkRequest(request);
  const roots = tops(cwd);
  const { top } = roots;
  if (resolveCommit(top, 'HEAD') === null) throw new RequestError('the repository has no commit yet');

  const fullId = (id) => (id === undefined ? null : resolveCommit(top, id));
  const file = repoPath(roots, request.document);
  const state = {
    skill: { fingerprint: fingerprint(SKILL_DIR) },
    config: null,
    reviewer: null,
    request: {
      phase: request.phase,
      commit: fullId(request.commit),
      base: fullId(request.base),
      head: fullId(request.head),
    },
    documents: {
      spec: request.phase === 'spec' ? file : null,
      plan: request.phase === 'spec' ? null : file,
      plans: [],
      sources: [],
      optOut: false,
      inHead: { spec: false, plan: false },
      commitBeforeExecution: false,
    },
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

  // The skill. With another version of it, nothing below could be trusted.
  if (request.role === 'reviewer') {
    const mismatch = skillFault(state.skill.fingerprint, request.skill);
    if (mismatch) {
      report('skill-mismatch', mismatch);
      return state;
    }
  }

  // Config. An invalid one says nothing about the phases, not even "off".
  const loaded = loadConfig(top);
  state.config = describeConfig(top, loaded);
  if (loaded.status === 'invalid') {
    report('config-invalid', `${state.config.path}: ${loaded.errors.join('; ')}`);
  }
  if (loaded.status !== 'ok') return state;
  const { config } = loaded;
  if (request.cli !== undefined) state.reviewer = reviewerFor(config, request.cli);

  // Modes. With every phase off no document is needed, so none can be missing.
  for (const phase of PHASES) state.phases[phase] = describePhase(config, request, phase);
  if (PHASES.every((phase) => state.phases[phase].mode === 'off')) return state;

  // Documents.
  const { documents, missing } = findDocuments(roots, request.phase, file);
  if (documents.optOut) {
    for (const phase of PHASES) state.phases[phase].mode = 'off';
  }
  state.documents = {
    ...documents,
    commitBeforeExecution: state.phases.implementation.mode !== 'off',
  };
  if (documents.optOut) return state;

  // Rounds and approval of each phase.
  const reviews = featureReviews(top, documents);
  const approvals = assessApprovals(top, documents, reviews);
  const rounds = {};
  for (const phase of PHASES) {
    rounds[phase] = readRounds(top, request, documents, reviews, approvals.fixedBase, phase);
    const info = state.phases[phase];
    info.used = rounds[phase].answered.length + (rounds[phase].review?.valid ? 1 : 0);
    info.left = info.max - info.used;
    info.approved = approvals.phases[phase].approved;
    info.reopened = approvals.phases[phase].reopened;
  }

  // The commits of the request. The author asks for no round of a phase that is
  // off or approved.
  const isReviewer = request.role === 'reviewer';
  const wanted = isDue(state.phases[request.phase]);
  const { review, lostBase } = rounds[request.phase];
  const fault = isReviewer || wanted
    ? requestFault(top, request, state.request, documents, approvals.fixedBase ?? lostBase, review)
    : null;

  // Nothing to review.
  if (missing.length > 0) {
    if (fault) report(fault.code, fault.message);
    else report('artifact-missing', missing.join('; '));
    return state;
  }

  // What stops both sides, whatever is requested.
  const dirty = reviews.filter((review) => review.answeredInHead && review.dirty);
  if (dirty.length > 0) {
    report('earlier-review-dirty', `uncommitted changes in answered reviews: ${dirty.map((r) => r.path).join(', ')}`);
  }
  for (const phase of PHASES) {
    const failed = approvals.phases[phase].fault;
    if (failed && state.phases[phase].mode !== 'off') report(failed.code, failed.message);
  }
  if (fault) report(fault.code, fault.message);

  // The phase under review, whose turn it is there, and what stops this side.
  const due = PHASES.find((phase) => isDue(state.phases[phase]));
  if (due !== undefined) takeTurn(state, due, rounds[due]);
  if (isReviewer) {
    if (!fault) checkPlace(top, state, request.phase, report);
    return state;
  }
  if (!wanted) reportWrongPhase(state, request.phase, report);
  if (due === undefined) return state;
  checkReview(top, state, rounds[due].stale, request.commitsOnly, report);
  checkCap(state, report);
  checkUpheld(state, report);
  return state;
}

module.exports = { computeState, RequestError };
