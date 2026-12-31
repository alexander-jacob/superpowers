'use strict';
// Which approvals hold, and whether a request fits the repository.
// Earlier reviews and their records are read as they are in HEAD, never from
// the working tree. Whatever cannot be verified does not count as approved.

const { FEATURE_PHASES, DOCUMENT_PHASE, RequestError } = require('./request.cjs');
const { git, tryGit, resolveCommit } = require('./git.cjs');
const { parseReview, validateReview } = require('./review-file.cjs');
const { reviewPath, oldReviewName, listReviews, readAt, plansOfSpec, nameFault } = require('./documents.cjs');
const { changedInputs, missingInputs } = require('./inputs.cjs');

// --- Commits ---

// The full id of a commit named by an id in a review file. A branch or tag
// whose name looks like an id does not count: it can move.
function namedCommit(top, id) {
  const commit = resolveCommit(top, id);
  return commit?.startsWith(id.toLowerCase()) ? commit : null;
}

// True also when both are the same commit.
const isAncestor = (top, older, newer) =>
  tryGit(top, ['merge-base', '--is-ancestor', older, newer]) !== null;

// Why the range a review names itself covers nothing, or null, also when one of
// its ids names no commit: that is a fault of its own.
function ownRangeFault(top, { base, commit }) {
  const [start, end] = [base, commit].map((id) => namedCommit(top, id));
  if (start === null || end === null) return null;
  if (start === end) return `its range ${base}..${commit} is empty`;
  return isAncestor(top, start, end) ? null : `its base ${base} is not an ancestor of its commit ${commit}`;
}

// The old name of a review, when this commit moved it from there into the folder of its
// document: it added the file and removed the one under the old name, which its parent
// had. Otherwise null. The rule is fixed and does not ask Git, whose rename detection
// loses a file when the move changed many of its lines.
function movedFrom(top, commit, file) {
  const old = oldReviewName(file);
  if (old === null) return null;
  const typeAt = (rev, name) => tryGit(top, ['cat-file', '-t', `${rev}:${name}`]);
  const parent = `${commit}^`;
  const added = typeAt(commit, file) === 'blob' && typeAt(parent, file) === null;
  const removed = typeAt(parent, old) === 'blob' && typeAt(commit, old) === null;
  return added && removed ? old : null;
}

// The commit that first added the file as seen from `from`, or null. The options keep
// the user's log settings out.
function addedIn(top, from, file) {
  const log = git(top, ['--literal-pathspecs', 'log', '--no-follow', '--no-show-signature', '--root',
    '--diff-filter=A', '--format=%H', from, '--', file]);
  return log.split('\n').at(-1) || null;
}

// The commit that first added the file, or null. For a review that was moved, the one
// that added it under its old name.
function firstCommit(top, file) {
  const added = addedIn(top, 'HEAD', file);
  const old = added && movedFrom(top, added, file);
  return (old && addedIn(top, `${added}^`, old)) || added;
}

// The commit that a line is blamed on, and the number the line has there.
function blamed(top, from, file, line) {
  // Without --no-textconv, Git starts the text converter that its config names for the file.
  const blame = git(top, ['-c', 'blame.ignoreRevsFile=', 'blame', '--no-textconv', '--porcelain',
    '-L', `${line},${line}`, from, '--', file]);
  const [commit, lineThere] = blame.split(' ');
  return { commit, line: Number(lineThere) };
}

// The commit that wrote the line. A move kept the line numbers, so for a line that is
// blamed on the move the old file is asked, at the number the line had in that commit.
function commitOfLine(top, file, line) {
  const here = blamed(top, 'HEAD', file, line);
  const old = movedFrom(top, here.commit, file);
  return old === null ? here.commit : blamed(top, `${here.commit}^`, old, here.line).commit;
}

// --- Review files and their records ---

// The phase names a review may use: a review of a document knows only its own phase.
const phaseNames = (phase) => (phase === DOCUMENT_PHASE ? [DOCUMENT_PHASE] : FEATURE_PHASES);

const readReview = (top, file, phase) => {
  const text = readAt(top, 'HEAD', file);
  return text === null ? null : parseReview(text, phaseNames(phase));
};

// Every review file of the feature, by phase and document, oldest round first.
function featureReviews(top, { spec, plans }) {
  const of = (phase, document) =>
    listReviews(top, phase, document).map((review) => ({ ...review, phase, document }));
  return [
    ...(spec === null ? [] : of('spec', spec)),
    ...plans.flatMap((plan) => [...of('plan', plan), ...of('implementation', plan)]),
  ];
}

function oldestFirst(top, records) {
  if (records.length < 2) return records;
  const commits = git(top, ['rev-list', '--topo-order', '--reverse', 'HEAD']).split('\n');
  const position = new Map(commits.map((commit, index) => [commit, index]));
  return records.sort((a, b) => position.get(a.commit) - position.get(b.commit));
}

const NEW_BASE = /^reopens: implementation \(new base ([0-9a-f]{7,40})\)$/i;

// The committed records with the commit that introduced each. A "keeps" without
// a reason is a fault of the response and no record.
function readRecords(top, reviews) {
  const records = [];
  for (const { path: file, phase, document } of reviews.filter((review) => review.answeredInHead)) {
    const text = readAt(top, 'HEAD', file);
    const lines = text.split('\n');
    for (const { kind, phases, reason, line } of parseReview(text, phaseNames(phase)).response.records) {
      if (kind === 'keeps' && reason === '') continue;
      const newBase = NEW_BASE.exec(lines[line - 1].trimEnd())?.[1] ?? null;
      records.push({ kind, phases, document, file, newBase, commit: commitOfLine(top, file, line) });
    }
  }
  return oldestFirst(top, records);
}

// --- Approvals ---

// Why a base no longer holds, or null. When it is not in the history of HEAD,
// the branch has commits before the reviewed range that no review saw, also
// when no file differs.
function lostBase(top, { id, file, commit }) {
  const lost = commit === null ? 'names no commit any more'
    : !isAncestor(top, commit, 'HEAD') && 'is no longer an ancestor of HEAD';
  return lost ? `the branch was rewritten: the base ${id}, given in ${file}, ${lost}` : null;
}

// The base every implementation review of the plan must have: that of the first
// one, until a record names a new one. A record takes effect only when the
// branch was rewritten, that is when the base it replaces is not in its history.
// Otherwise it could shorten the range an approval has to cover.
// A first review whose own range covers nothing fixes no base. Passing over it
// would let the next review choose one, and leave out what came before. So the
// base is `unsettled`, which says why, until a record names it. So is a base
// that a rewrite took out of the branch.
function fixedBaseOf(top, reviews, records) {
  const named = (id, file) => ({ id, file, commit: namedCommit(top, id), unsettled: null });
  const firstBase = ({ path: file }) => {
    const { header } = readReview(top, file, 'implementation');
    const useless = header?.base === undefined ? null : ownRangeFault(top, header);
    if (!useless) return named(header?.base ?? '(unreadable)', file);
    const unsettled = `no base is fixed, because ${file} covers nothing: ${useless}; `
      + 'a record has to name the base of the whole branch: "reopens: implementation (new base <id>)"';
    return { id: null, file, commit: null, unsettled };
  };
  const first = reviews.find((review) => review.inHead);
  let base = first ? firstBase(first) : null;
  for (const { newBase, file, commit } of records) {
    if (newBase === null) continue;
    if (base === null || base.commit === null || !isAncestor(top, base.commit, commit)) {
      base = named(newBase, file);
    }
  }
  return base && { ...base, unsettled: base.unsettled ?? lostBase(top, base) };
}

// The base that a waiting review names itself, while no committed one has fixed
// it, if a rewrite took it out of the branch. Otherwise null. No record can or
// need name a new one then: a review with the right base takes this one's place.
function lostOwnBase(top, file, header) {
  const base = { id: header.base, file, commit: namedCommit(top, header.base) };
  const lost = base.commit === null || ownRangeFault(top, header) ? null : lostBase(top, base);
  return lost && {
    ...base,
    unsettled: `${lost}; no committed review has fixed it, so ask for the same round again with the base of `
      + 'the whole branch, without a record',
  };
}

// Why the committed review does not approve its phase, or null when it does.
function approvalFault(top, phase, documents, { round, path: file, document }, fixedBase) {
  const fault = (code, why) => ({ code, message: `${file} does not approve the ${phase}: ${why}` });
  const parsed = readReview(top, file, phase);
  const previous = round > 1 ? readReview(top, reviewPath(phase, document, round - 1), phase) : null;
  const errors = validateReview(parsed, { phase, round }, previous, () => true);
  if (errors.length > 0) return fault('approval-invalid', errors.join('; '));

  const { commit, base } = parsed.header;
  const reviewed = namedCommit(top, commit);
  if (reviewed === null) return fault('approval-unverifiable', `its commit ${commit} no longer exists`);
  // A path that is missing here and in the parent below shows no difference
  // there, as after a rename.
  const absent = missingInputs(top, phase, documents, reviewed);
  if (absent.length > 0) {
    return fault('approval-invalid', `not in the reviewed commit ${commit}: ${absent.join(', ')}`);
  }
  const start = phase === 'implementation' ? namedCommit(top, base) : null;
  if (phase === 'implementation' && start === null) {
    return fault('approval-unverifiable', `its base ${base} no longer exists`);
  }
  const useless = phase === 'implementation' ? ownRangeFault(top, parsed.header) : null;
  if (useless) return fault('approval-invalid', useless);

  // What the response commit was built on must be what was reviewed.
  const added = firstCommit(top, file);
  const parent = added && resolveCommit(top, `${added}^`);
  if (!parent) {
    return fault('approval-unverifiable', 'the commit its response was built on is not in this repository');
  }
  const changed = changedInputs(top, phase, documents, reviewed, parent);
  if (changed.length > 0) {
    return fault('approval-invalid',
      `changed between the reviewed commit ${commit} and the response: ${changed.join(', ')}`);
  }
  if (phase === 'implementation' && (fixedBase.unsettled || start !== fixedBase.commit)) {
    return fault('approval-invalid', fixedBase.unsettled
      ?? `its base ${base} is not ${fixedBase.id}, the base given in ${fixedBase.file}`);
  }
  return null;
}

// The commit whose artifact and references count as approved: that of the
// approving review, or a later one with a "keeps" record. A reopening moves
// nothing, because the review that settles it comes after it. A record for the
// implementation covers changes to the spec and the plan, never to the code.
function approvedCommit(top, phase, documents, { path: file }, records) {
  let approved = firstCommit(top, file);
  for (const { kind, commit } of records) {
    if (kind !== 'keeps' || !isAncestor(top, approved, commit)) continue;
    const codeChanged = phase === 'implementation'
      && changedInputs(top, phase, documents, approved, commit)
        .some((path) => path !== documents.spec && path !== documents.plan);
    if (!codeChanged) approved = commit;
  }
  return approved;
}

function unrecordedChange(top, phase, documents, review, records) {
  const approved = approvedCommit(top, phase, documents, review, records);
  const changed = changedInputs(top, phase, documents, approved, 'HEAD');
  if (changed.length === 0) return null;
  return {
    code: 'unrecorded-change',
    message: `the ${phase} was approved, and changed since without a record: ${changed.join(', ')}`,
  };
}

// A reopening is settled by a review of the phase that was first committed
// after the commit with the record.
function hasUnsettledReopening(top, reviews, records) {
  const reopenings = records.filter(({ kind }) => kind === 'reopens');
  if (reopenings.length === 0) return false;
  const added = reviews.filter((review) => review.inHead).map(({ path: file }) => firstCommit(top, file));
  return reopenings.some(({ commit }) =>
    !added.some((later) => later !== null && later !== commit && isAncestor(top, commit, later)));
}

function assessPhase(top, phase, documents, reviews, records, fixedBase) {
  // The old approval has no effect any more, so its faults do not matter.
  if (hasUnsettledReopening(top, reviews, records)) {
    return { approved: false, reopened: true, fault: null };
  }
  const open = { approved: false, reopened: false, fault: null };
  const last = reviews.filter((review) => review.answeredInHead).at(-1);
  if (!last) return open;
  // A header that cannot be read may have said "approved": that is a fault.
  const { header } = readReview(top, last.path, phase);
  if (header && header.verdict !== 'approved') return open;
  const fault = approvalFault(top, phase, documents, last, fixedBase)
    ?? unrecordedChange(top, phase, documents, last, records);
  return { ...open, approved: fault === null && last === reviews.at(-1), fault };
}

// For each phase: { approved, reopened, fault: { code, message } | null }, and
// the fixed base of the implementation: { id, file, commit, unsettled } | null.
// Records about the spec count in every review file of the feature, those about
// the plan and the implementation only in the review files of this plan.
function assessApprovals(top, documents, reviews) {
  const records = readRecords(top, reviews);
  const about = (phase) => records.filter(({ phases, document }) =>
    phases.includes(phase) && (phase === 'spec' || document === documents.plan));
  const reviewsOf = (phase) => reviews.filter((review) => review.phase === phase
    && review.document === (phase === 'spec' ? documents.spec : documents.plan));

  const fixedBase = fixedBaseOf(top, reviewsOf('implementation'), about('implementation'));
  const phases = Object.fromEntries(FEATURE_PHASES.map((phase) =>
    [phase, assessPhase(top, phase, documents, reviewsOf(phase), about(phase), fixedBase)]));
  return { phases, fixedBase };
}

// The approval of a single document: { approved, reopened, fault }. Its records are those of
// one file, the latest review that is answered in HEAD. A line appended to the response of an
// earlier round is no record, whenever it was committed.
function assessDocument(top, documents, reviews) {
  const latest = reviews.filter((review) => review.answeredInHead).slice(-1);
  const records = readRecords(top, latest).filter(({ phases }) => phases.includes(DOCUMENT_PHASE));
  return assessPhase(top, DOCUMENT_PHASE, documents, reviews, records, null);
}

// --- The request ---

// The fixed base comes first: when the head does not have it, no base the request
// could name is right, and that it is unrelated or empty would be the wrong advice.
function rangeFault(top, asked, { base, head }, fixedBase) {
  if (fixedBase !== null) {
    const { id, file, commit } = fixedBase;
    if (!isAncestor(top, commit, head)) {
      return {
        code: 'base-changed',
        message: `the branch was rewritten: the base ${id}, given in ${file}, is no longer an ancestor of the head ${asked.head}`,
      };
    }
    if (base !== commit) {
      return { code: 'base-changed', message: `the base must be ${id}, as given in ${file}, not ${asked.base}` };
    }
  }
  if (base !== null && git(top, ['rev-list', '--count', `${base}..${head}`]) === '0') {
    return { code: 'range-empty', message: `${asked.head} has no commit that ${asked.base} lacks` };
  }
  if (base === null || !isAncestor(top, base, head)) {
    return { code: 'base-unrelated', message: `the base ${asked.base} is not an ancestor of the head ${asked.head}` };
  }
  return null;
}

// The first thing wrong with the commits of the request, or null. `asked` is
// the request as given, `ids` its commits as full ids, `review` the review that
// waits in the requested phase. The author may leave the commits out. An
// unsettled base stops both sides, whatever they ask.
function requestFault(top, asked, ids, documents, fixedBase, review) {
  if (asked.phase === 'implementation' && fixedBase?.unsettled) {
    return { code: 'base-changed', message: fixedBase.unsettled };
  }
  const names = asked.phase === 'implementation' ? ['base', 'head'] : ['commit'];
  const name = names.at(-1);
  const target = ids[name];
  if (asked.role === 'reviewer') {
    const missing = names.filter((key) => ids[key] === null)
      .map((key) => (asked[key] === undefined ? `the request names no ${key}` : `the ${key} ${asked[key]} does not exist`));
    if (missing.length > 0) return { code: 'commit-missing', message: missing.join('; ') };
    if (target !== resolveCommit(top, 'HEAD')) {
      return { code: 'not-head', message: `the ${name} ${asked[name]} is not the current HEAD` };
    }
  } else if (asked[name] === undefined) {
    return null;
  }

  if (target === null) {
    // A review that waits is measured against this commit and says so itself.
    return review ? null
      : { code: 'inputs-missing', message: `the ${name} ${asked[name]} does not exist, so nothing can be reviewed there` };
  }
  const range = asked.phase === 'implementation' ? rangeFault(top, asked, ids, fixedBase) : null;
  if (range) return range;
  const absent = missingInputs(top, asked.phase, documents, target);
  if (absent.length === 0) return null;
  return { code: 'inputs-missing', message: `not in the ${name} ${asked[name]}: ${absent.join(', ')}` };
}

// Which roles in a feature the file has, a subset of ['spec', 'plan'] in this order: it is
// a spec when it has reviews of its own, or when a plan of it has reviews of the phases
// that follow the spec; it is a plan when it has reviews of the plan or the implementation.
// Only reviews that exist count. The modes in the config play no part: a spec whose review
// is off is still a spec, and an edit of it still reaches the plan.
function rolesInFeatures(top, file) {
  const hasReviews = (document, phases) => phases.some((phase) => listReviews(top, phase, document).length > 0);
  const later = ['plan', 'implementation'];
  // Every name comes first: no folder of a plan that can have none is read.
  const plans = plansOfSpec(top, file);
  for (const plan of plans) {
    const fault = nameFault(plan, `the plan ${plan}, of the spec ${file},`);
    if (fault) throw new RequestError(fault);
  }
  const asSpec = hasReviews(file, ['spec']) || plans.some((plan) => hasReviews(plan, later));
  return [asSpec && 'spec', hasReviews(file, later) && 'plan'].filter(Boolean);
}

module.exports = {
  rolesInFeatures, namedCommit, ownRangeFault, lostOwnBase, featureReviews, assessApprovals, assessDocument, requestFault,
  firstCommit, commitOfLine, phaseNames,
};
