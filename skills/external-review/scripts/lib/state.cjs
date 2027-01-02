'use strict';
// Whose turn it is in the external review of a feature or of a single document, and what
// stands in the way.
// All paths in the result are relative to the top of the working tree, with "/".

const fs = require('node:fs');
const path = require('node:path');

const { fingerprint, scriptsInPlace } = require('./fingerprint.cjs');

// The code of this process. A process keeps the modules it loaded, whatever happens to the
// files, so computeState() needs two things from the moment of loading, both taken before
// the other modules are loaded: whether the scripts were plain files, because a link loads
// code from beside its target, which stays when the link is repaired; and their hash, to
// notice a replacement. A fault is not thrown here but by the call, and scripts/state.cjs
// asks for it.
const OWN_SKILL = path.resolve(__dirname, '../..');
const LOADED_FAULT = faultOf(() => {
  // The one module that is loaded before this check, and the check is its code.
  const [file, real] = [path.join(__dirname, 'fingerprint.cjs'), require.resolve('./fingerprint.cjs')];
  if (real !== file) {
    throw new Error(`the skill folder cannot be used: ${file} is a link (${real}), and links below scripts/ are not supported`);
  }
  scriptsInPlace(OWN_SKILL);
});
const LOADED_SCRIPTS = fingerprint(path.join(OWN_SKILL, 'scripts'));

function faultOf(check) {
  try {
    check();
    return null;
  } catch (error) {
    return error;
  }
}

const { resolveCommit, tryGit } = require('./git.cjs');
const { FEATURE_PHASES, DOCUMENT_PHASE, loadConfig, effectiveMode, reviewerFor, configEdits } = require('./config.cjs');
const { isAnswered, parseReview, validateReview } = require('./review-file.cjs');
const {
  reviewPath, nameFault, listReviews, isSpecialFile, readAt, specOfPlan, unreadSpecLink, sourcesOfSpec, hasOptOut,
  plansOfSpec, PURPOSE_PREFIX, purposeOf, duplicatedMetadata,
} = require('./documents.cjs');
const { RequestError, outside, relativeTo, openRequest } = require('./request.cjs');
const { liveLock } = require('./lock.cjs');
const { changedInputs, uncommittedInputs, missingInputs } = require('./inputs.cjs');
const { assessHandoff } = require('./auto-advance.cjs');
const {
  namedCommit, ownRangeFault, lostOwnBase, featureReviews, assessApprovals, assessDocument, requestFault, phaseNames,
  rolesInFeatures,
} = require('./state-checks.cjs');

// --- Documents ---

const readWorking = (root, file) => (outside(file) ? null : readAt(root, null, file));

// Whether the file is a link, in the working tree or as HEAD has it.
function isLink(top, file) {
  if (outside(file)) return false;
  try {
    if (fs.lstatSync(path.join(top, file), { throwIfNoEntry: false })?.isSymbolicLink()) return true;
  } catch (error) {
    // A file where a folder of the path should be: the document is not there.
    if (error.code !== 'ENOTDIR') throw error;
  }
  return /^120000 /.test(tryGit(top, ['--literal-pathspecs', 'ls-tree', 'HEAD', '--', file]) ?? '');
}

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
  // The spec of a plan can be the text of a link that cannot be read, which is no path.
  let specIsPath = true;
  if (phase !== 'spec') {
    const planText = requested ?? readWorking(mainTop, file);
    spec = planText === null ? null : specOfPlan(planText, file);
    specIsPath = planText === null || !unreadSpecLink(planText);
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
  const optOut = specText !== null && hasOptOut(specText);
  // The spec is read where it lies. A line that its last commit does not have is missing in
  // every worktree that is made from that commit.
  const committedSpec = optOut ? readAt(top, 'HEAD', spec) : null;
  return {
    missing,
    specIsPath,
    documents: {
      spec,
      plan,
      plans: [...plans],
      sources: specText === null ? [] : sourcesOfSpec(specText, spec),
      optOut,
      optOutUncommitted: committedSpec !== null && !hasOptOut(committedSpec),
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
// the request does not name another one. `read` is the file with its text in the
// working tree, null when it has none there, or null when HEAD gave the text. A pipe, a
// socket or a device holds no review and may not be written to, also in place of a
// committed review.
function readPending(top, request, documents, fixedBase, { phase, document, round, path: file, inHead }) {
  if (isSpecialFile(top, file)) {
    const review = { valid: false, errors: ['it is not a regular file'], replaceable: false };
    return { review, stale: [], lostBase: null, read: { file, text: null } };
  }
  const working = readWorking(top, file);
  const committed = working === null ? readAt(top, 'HEAD', file) : null;
  const text = working ?? committed ?? '';
  const parsed = parseReview(text, phaseNames(phase));
  const { header } = parsed;
  const asked = phase === request.phase ? request : {};
  const expected = {
    phase,
    round,
    commit: (phase === 'implementation' ? asked.head : asked.commit) ?? header?.commit,
    base: asked.base ?? fixedBase?.commit ?? fixedBase?.id ?? header?.base,
  };
  const earlier = round > 1 ? readAt(top, 'HEAD', reviewPath(phase, document, round - 1)) : null;
  const previous = earlier === null ? null : parseReview(earlier, phaseNames(phase));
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
  return { review, stale, lostBase, read: committed === null ? { file, text: working } : null };
}

// The document that a phase reviews.
function documentOf(documents, phase) {
  if (phase === DOCUMENT_PHASE) return documents.document;
  return phase === 'spec' ? documents.spec : documents.plan;
}

// The rounds of one phase of one document: the answered review files, oldest
// first, and the review of the round after them, if its file exists.
function readRounds(top, request, documents, reviews, fixedBase, phase) {
  const document = documentOf(documents, phase);
  const files = reviews.filter((file) => file.phase === phase && file.document === document);
  const answered = files.filter((file) => file.answeredInHead);
  const round = answered.length + 1;
  const next = files.find((file) => file.round === round);
  const pending = next ? readPending(top, request, documents, fixedBase, next)
    : { review: null, stale: [], lostBase: null, read: null };
  return { document, round, answered, ...pending };
}

// --- The rules ---

function describeConfig(top, { status, path: file, source, errors, config }, chain) {
  if (status === 'none') return { status };
  const found = { status, path: relativeTo(top, file), edits: configEdits(top) };
  if (status === 'invalid') return { ...found, errors };
  const { enabled, timeoutMinutes } = config;
  const only = (values) => Object.fromEntries(chain.map((phase) => [phase, values[phase]]));
  const mode = only(config.mode);
  const described = { ...found, source, enabled, mode, maxCycles: only(config.maxCycles) };
  // Only the automatic mode has a use for it.
  if (Object.values(mode).includes('auto')) described.timeoutMinutes = timeoutMinutes;
  return described;
}

function describePhase(config, request, phase) {
  const max = config.maxCycles[phase] + (phase === request.phase ? request.extraRounds ?? 0 : 0);
  return { mode: effectiveMode(config, phase), approved: false, reopened: false, used: 0, max, left: max };
}

const isDue = ({ mode, approved }) => mode !== 'off' && !approved;

// What the rounds and the approval of a phase say about it.
function countRounds(info, { answered, review }, { approved, reopened }) {
  info.used = answered.length + (review?.valid ? 1 : 0);
  info.left = info.max - info.used;
  Object.assign(info, { approved, reopened });
}

// The first thing wrong with the commits of the request. The author asks for no round of a
// phase that is off or approved.
function faultOfRequest(top, request, state, documents, fixedBase, review) {
  const asks = request.role === 'reviewer' || isDue(state.phases[request.phase]);
  return asks ? requestFault(top, request, state.request, documents, fixedBase, review) : null;
}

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

// The fingerprint of the skill in `dir`. Throws unless the code of this process is that of
// the skill as it is now.
function ownFingerprint(dir) {
  // First, because with a fault the functions of fingerprint.cjs can be those of another copy.
  if (LOADED_FAULT) {
    throw new Error(
      `${LOADED_FAULT.message} (found when this process loaded the scripts; once repaired, start a new process)`,
      { cause: LOADED_FAULT },
    );
  }
  scriptsInPlace(dir);
  const [file, own] = [path.resolve(dir, 'scripts/lib/state.cjs'), fs.realpathSync.native(__filename)];
  if (fs.realpathSync.native(file) !== own) {
    throw new Error(`the skill folder cannot be used: ${file} is not the file that runs (${own})`);
  }
  // Taken before the comparison: a replacement in between is then noticed.
  const value = fingerprint(fs.realpathSync.native(dir));
  if (fingerprint(path.resolve(dir, 'scripts')) !== LOADED_SCRIPTS) {
    throw new Error(`the skill folder cannot be used: the scripts below ${dir} changed since they were loaded, start a new process`);
  }
  return value;
}

// For callers in the same process; the CLI does these steps itself. `skillDir` is the
// skill this module was loaded from. A caller that went through a link has to name it,
// because the default is the skill the link leads to.
function computeState(cwd, request, skillDir = OWN_SKILL) {
  const opened = openRequest(cwd, request, ownFingerprint(skillDir));
  return opened.refused ? opened.state : completeState(opened, request);
}

// --- A reviewer run in progress ---

const ATTEMPTS = 5;

function describeLock({ file, pid, started }) {
  return pid === null
    ? `the lock ${file} cannot be read; if no reviewer is running, remove it`
    : `a reviewer run started at ${started} is in progress in this working tree (lock ${file}, process ${pid})`;
}

// Whether a review file is as it was read. One that was listed and had no text when it
// was read is unchanged only if something without a text is still there, such as a link
// that leads nowhere.
function isUnchanged(top, { file, text }) {
  if (readWorking(top, file) !== text) return false;
  return text !== null || fs.lstatSync(path.join(top, file), { throwIfNoEntry: false }) !== undefined;
}

// The state of a request that was opened and not refused. The author also learns of a
// reviewer run in this working tree, and never gets a review that such a run has moved
// away meanwhile. A run moves its review before it removes its lock, so the state holds
// if there was no lock before it was read, there is none after, and then the reviews are
// still as they were read. Otherwise it is read again. A run can also keep the state from
// being read. The author then learns of the run and of the error, and of nothing else. That
// goes for every lock that liveLock() returns, also for one that cannot be read and for an
// old claim: they are reported whatever else the state is, until somebody removes the file,
// and the message holds the error too.
function completeState(opened, request) {
  if (request.role !== 'author') return readState(opened, request).state;

  const { top } = opened.roots;
  const foreignLock = () => {
    const lock = liveLock(top);
    return lock !== null && lock.pid !== request.ownLockPid ? lock : null;
  };
  let current = opened;
  for (let attempt = 1; ; attempt += 1) {
    const before = foreignLock();
    let read;
    let failure = null;
    try {
      // Between the two looks at the lock, like the rest.
      if (current.failure !== null) current = openRequest(top, request, opened.state.skill.fingerprint);
      if (current.failure !== null) throw current.failure;
      read = readState(current, request);
    } catch (error) {
      failure = error;
    }
    const after = foreignLock();
    if (failure !== null) {
      if (after !== null) return unreadState(current, after, failure);
      if (before === null || attempt === ATTEMPTS) throw failure;
      continue; // the run has just ended
    }
    const { state, report, pending, handoff } = read;
    if (after !== null) {
      report('run-in-progress', describeLock(after));
      return state;
    }
    if (before === null && pending.every((review) => isUnchanged(top, review))) {
      if (handoff) Object.assign(state.phases[request.phase], handoff);
      return state;
    }
    if (attempt === ATTEMPTS) {
      report('run-in-progress', 'reviewer runs are starting and ending; ask again');
      return state;
    }
  }
}

// The opened state, which knows only the request, with the run as its one problem.
function unreadState({ state: start }, lock, error) {
  const state = structuredClone(start);
  const message = `${describeLock(lock)}; the look at the project failed: ${error.message}`;
  state.problems.push({ code: 'run-in-progress', message });
  return state;
}

// Reads the state once, into a copy of the opened one. `pending` lists the waiting
// reviews that were read from the working tree.
function readState({ roots, file, state: start }, request) {
  const state = structuredClone(start);
  const report = (code, message) => state.problems.push({ code, message });
  const pending = [];
  const resolved = fillState({ roots, file, state, report, pending }, request);
  // Keep the result apart until the second lock check and the check of the pending reviews.
  const handoff = resolved && state.config.auto_advance && !request.commitsOnly && request.ownLockPid === undefined
    ? assessHandoff(roots.top, request, state) : null;
  return { state, report, pending, handoff };
}

// Returns true only for a feature whose documents resolved to paths in this worktree.
function fillState({ roots, file, state, report, pending }, request) {
  const { top } = roots;

  // Config. An invalid one says nothing about the phases, not even "off".
  const loaded = loadConfig(top);
  const isDocument = request.phase === DOCUMENT_PHASE;
  state.config = describeConfig(top, loaded, isDocument ? [DOCUMENT_PHASE] : FEATURE_PHASES);
  if (loaded.status === 'invalid') {
    report('config-invalid', `${state.config.path}: ${loaded.errors.join('; ')}`);
  }
  if (loaded.status !== 'ok') return;
  const { config } = loaded;
  if (request.cli !== undefined) state.reviewer = reviewerFor(config, request.cli);
  if (isDocument) {
    fillDocumentState({ roots, file, state, report, pending }, request, config);
    return;
  }

  // Modes. With every phase off no document is needed, so none can be missing.
  for (const phase of FEATURE_PHASES) state.phases[phase] = describePhase(config, request, phase);
  if (config.hasAutoAdvance && request.role === 'author' && ['spec', 'plan'].includes(request.phase)) {
    state.config.auto_advance = { ...config.auto_advance };
    state.phases[request.phase].autoAdvanceEligible = false;
  }
  if (FEATURE_PHASES.every((phase) => state.phases[phase].mode === 'off')) return;

  // Documents.
  const { documents, missing, specIsPath } = findDocuments(roots, request.phase, file);
  if (documents.optOut) {
    for (const phase of FEATURE_PHASES) state.phases[phase].mode = 'off';
  }
  state.documents = {
    ...documents,
    commitBeforeExecution: state.phases.implementation.mode !== 'off',
  };
  if (documents.optOut) return;

  // Names. Every document whose reviews are listed has to leave a folder name of its own.
  // The text of a link that cannot be read is no document: it is reported as missing below,
  // and nothing is listed for it.
  const listed = specIsPath ? documents : { ...documents, spec: null };
  // How a document got here that the request did not name: as the spec of the plan, or as
  // another plan of the spec. Without a spec that is a path there is nothing to name.
  const named = (document) => {
    if (document === file || listed.spec === null) return undefined;
    return document === listed.spec
      ? `the spec ${document}, named by the plan ${file},`
      : `the plan ${document}, of the spec ${listed.spec},`;
  };
  const badName = [file, listed.spec, ...listed.plans].filter((document) => document !== null)
    .map((document) => nameFault(document, named(document))).find((found) => found !== null);
  if (badName) throw new RequestError(badName);

  // Rounds and approval of each phase.
  const reviews = featureReviews(top, listed);
  const approvals = assessApprovals(top, documents, reviews);
  const rounds = {};
  for (const phase of FEATURE_PHASES) {
    rounds[phase] = readRounds(top, request, documents, reviews, approvals.fixedBase, phase);
    if (rounds[phase].read !== null) pending.push(rounds[phase].read);
    countRounds(state.phases[phase], rounds[phase], approvals.phases[phase]);
  }

  // The commits of the request.
  const { review, lostBase } = rounds[request.phase];
  const fault = faultOfRequest(top, request, state, documents, approvals.fixedBase ?? lostBase, review);

  // Nothing to review.
  if (missing.length > 0) {
    if (fault) report(fault.code, fault.message);
    else report('artifact-missing', missing.join('; '));
    return;
  }

  const failed = FEATURE_PHASES.filter((phase) => state.phases[phase].mode !== 'off')
    .map((phase) => approvals.phases[phase].fault);
  settleTurn(top, state, request, report, { reviews, failed, fault, rounds, chain: FEATURE_PHASES });
  return specIsPath;
}

// The state of a single document. It has one phase of its own, and nothing it has makes a
// phase of a feature due. The opt-out line of a spec means nothing here.
function fillDocumentState({ roots, file, state, report, pending }, request, config) {
  const { top } = roots;
  state.phases = { [DOCUMENT_PHASE]: describePhase(config, request, DOCUMENT_PHASE) };
  if (state.phases[DOCUMENT_PHASE].mode === 'off') return;

  // The name comes first: a document that is not there cannot have reviews either.
  const badName = nameFault(file);
  if (badName) throw new RequestError(badName);

  // A link is committed as the path it leads to, and read in the working tree as the file
  // there: the lines the reviewer sees would not be the ones that are checked.
  if (isLink(top, file)) throw new RequestError(`the document ${file} is a link; name the Markdown file it leads to`);

  const text = readWorking(top, file);
  const documents = {
    document: file,
    purpose: text === null ? null : purposeOf(text),
    sources: text === null ? [] : sourcesOfSpec(text, file),
    alsoReviewedAs: [],
    inHead: { document: readAt(top, 'HEAD', file) !== null },
  };
  state.documents = documents;
  if (text === null) {
    report('artifact-missing', `the document ${file} is not in this working tree`);
    return;
  }
  documents.alsoReviewedAs = rolesInFeatures(top, file);

  // Rounds and approval.
  const reviews = listReviews(top, DOCUMENT_PHASE, file)
    .map((review) => ({ ...review, phase: DOCUMENT_PHASE, document: file }));
  const rounds = { [DOCUMENT_PHASE]: readRounds(top, request, documents, reviews, null, DOCUMENT_PHASE) };
  const { read, review } = rounds[DOCUMENT_PHASE];
  if (read !== null) pending.push(read);
  const approval = assessDocument(top, documents, reviews);
  countRounds(state.phases[DOCUMENT_PHASE], rounds[DOCUMENT_PHASE], approval);

  // What the review is measured by.
  if (documents.purpose === null) {
    report('purpose-missing', `the document ${file} has no "${PURPOSE_PREFIX}" line, or an empty one`);
  }
  const duplicated = duplicatedMetadata(text);
  if (duplicated.length > 0) {
    report('metadata-duplicate',
      `the document ${file} has more than one line that starts with ${duplicated.join(' and ')}`);
  }

  const fault = faultOfRequest(top, request, state, documents, null, review);
  settleTurn(top, state, request, report, {
    reviews, failed: [approval.fault], fault, rounds, chain: [DOCUMENT_PHASE],
  });
}

// What stops both sides, whatever is requested: an answered review with uncommitted changes,
// the `failed` approvals and the fault of the request. Then the phase under review, the first
// due one of the `chain`, whose turn it is there, and what stops this side.
function settleTurn(top, state, request, report, { reviews, failed, fault, rounds, chain }) {
  const dirty = reviews.filter((review) => review.answeredInHead && review.dirty);
  if (dirty.length > 0) {
    report('earlier-review-dirty', `uncommitted changes in answered reviews: ${dirty.map((r) => r.path).join(', ')}`);
  }
  for (const approvalFault of failed) {
    if (approvalFault) report(approvalFault.code, approvalFault.message);
  }
  if (fault) report(fault.code, fault.message);

  const due = chain.find((phase) => isDue(state.phases[phase]));
  if (due !== undefined) takeTurn(state, due, rounds[due]);
  if (request.role === 'reviewer') {
    if (!fault) checkPlace(top, state, request.phase, report);
    return;
  }
  if (!isDue(state.phases[request.phase])) reportWrongPhase(state, request.phase, report);
  if (due === undefined) return;
  checkReview(top, state, rounds[due].stale, request.commitsOnly, report);
  checkCap(state, report);
  checkUpheld(state, report);
}

module.exports = { computeState, completeState, LOADED_FAULT, RequestError };
