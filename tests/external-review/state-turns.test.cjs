'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { spawn, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { makeRepo, reviewText, ownSkill, runTool } = require('./helpers/repo.cjs');

const scripts = path.join(__dirname, '../../skills/external-review/scripts');
const { computeState, RequestError } = require(path.join(scripts, 'lib/state.cjs'));
const { reviewPath, OPT_OUT_LINE } = require(path.join(scripts, 'lib/documents.cjs'));
const { lockFile, claimFile, takeLock, releaseLock } = require(path.join(scripts, 'lib/lock.cjs'));

const CONFIG = '.superpowers.review.json';
const SPEC = 'docs/superpowers/specs/2026-12-22-foo-design.md';
const PLAN = 'docs/superpowers/plans/2026-12-23-foo.md';
const PLAN_B = 'docs/superpowers/plans/2026-12-24-bar.md';
const PLAN_TEXT = '# Plan\n\n**Spec:** [spec](../specs/2026-12-22-foo-design.md)\n';
const PHASES = ['spec', 'plan', 'implementation'];
const ONLY_PLAN = { mode: { spec: 'off', plan: 'manual', implementation: 'off' } };
const ONLY_IMPLEMENTATION = { mode: { spec: 'off', plan: 'off', implementation: 'manual' } };

const P2 = { severity: 'P2', title: 'wrong' };
const P3 = { severity: 'P3', title: 'typo' };

const codes = (state) => state.problems.map((problem) => problem.code);
const modes = (state) => PHASES.map((phase) => state.phases[phase].mode);

const setConfig = (r, config) =>
  r.write(CONFIG, typeof config === 'string' ? config : JSON.stringify(config));

// A repository with the config, the spec and the given plans, committed.
function project({ config = {}, spec = '# Foo\n', plans = [] } = {}) {
  const r = makeRepo();
  setConfig(r, config);
  r.write(SPEC, spec);
  for (const plan of plans) r.write(plan, PLAN_TEXT);
  r.commit('documents');
  return r;
}

function writeReview(r, phase, document, round, options = {}) {
  const file = reviewPath(phase, document, round);
  const findings = options.verdict === 'changes-required' ? [P2] : [];
  r.write(file, reviewText({ phase, round, commit: r.head(), verdict: 'approved', findings, ...options }));
  return file;
}

function answeredReview(r, phase, document, round, options = {}) {
  const file = writeReview(r, phase, document, round, { response: true, ...options });
  r.commit(`${phase} review ${round}`);
  return file;
}

const ask = (r, phase, document, extra = {}) =>
  computeState(r.dir, { role: 'author', phase, document, ...extra });
const askSpec = (r, extra) => ask(r, 'spec', SPEC, { commit: r.head(), ...extra });
const askPlan = (r, extra) => ask(r, 'plan', PLAN, { commit: r.head(), ...extra });

function run(...args) {
  return spawnSync(process.execPath, [path.join(scripts, 'state.cjs'), ...args], { encoding: 'utf8' });
}

function assertUsageError(result) {
  assert.equal(result.status, 2);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /^[^\n]+\n$/);
  assert.doesNotMatch(result.stderr, / {4}at /);
}

test('no config', () => {
  const r = makeRepo();
  r.write(SPEC, '# Foo\n');
  r.commit('spec');
  assert.deepEqual(askSpec(r), {
    skill: { fingerprint: ownSkill },
    config: { status: 'none' },
    reviewer: null,
    request: { phase: 'spec', commit: r.git('rev-parse', 'HEAD'), base: null, head: null },
    documents: {
      spec: SPEC, plan: null, plans: [], sources: [], optOut: false, optOutUncommitted: false,
      inHead: { spec: false, plan: false }, commitBeforeExecution: false,
    },
    phases: {},
    phase: null,
    round: null,
    reviewFile: null,
    earlierReviews: [],
    turn: 'none',
    review: null,
    problems: [],
  });
});

test('invalid config', () => {
  const s = askSpec(project({ config: '{"mode":"sometimes"}' }), { cli: 'claude' });
  assert.equal(s.config.status, 'invalid');
  assert.equal(s.config.path, CONFIG);
  assert.equal(s.config.errors.length, 1);
  assert.deepEqual(codes(s), ['config-invalid']);
  assert.equal(s.turn, 'none');
  assert.equal(s.reviewer, null);
  assert.deepEqual(s.phases, {});
});

test('invalid config that is also disabled', () => {
  const s = askSpec(project({ config: '{"enabled":false,"mode":"sometimes"}' }));
  assert.deepEqual(codes(s), ['config-invalid']);
});

// Nothing ever writes to the pipe, so a script that opens it is killed at the timeout.
test('a named pipe in place of the config is an invalid config and is not opened', {
  skip: process.platform === 'win32' && 'Windows has no named pipes in folders',
}, () => {
  const inWorktree = project();
  const link = project();
  const inMain = project();
  const other = inMain.addWorktree('side');
  fs.rmSync(path.join(other.dir, CONFIG));
  const pipe = path.join(link.dir, '.git/pipe');
  // The project that is asked, and where its pipe is.
  const cases = {
    'in the worktree': [inWorktree, path.join(inWorktree.dir, CONFIG)],
    'at the end of a link': [link, pipe],
    'in the main worktree only': [other, path.join(inMain.dir, CONFIG)],
  };
  for (const [name, [r, file]] of Object.entries(cases)) {
    fs.rmSync(file, { force: true });
    assert.equal(runTool('mkfifo', [file]).status, 0);
    if (file === pipe) {
      fs.rmSync(path.join(r.dir, CONFIG));
      fs.symlinkSync(pipe, path.join(r.dir, CONFIG));
    }
    const { status, stdout, stderr } = spawnSync(process.execPath, [path.join(scripts, 'state.cjs'),
      '--role', 'author', '--phase', 'spec', '--document', SPEC, '-C', r.dir],
    { encoding: 'utf8', timeout: 10000, killSignal: 'SIGKILL' });
    assert.deepEqual([status, stderr], [0, ''], name);
    const s = JSON.parse(stdout);
    assert.equal(s.config.status, 'invalid', name);
    assert.deepEqual(s.config.errors, ['it is not a regular file'], name);
    assert.deepEqual(codes(s), ['config-invalid'], name);
    assert.ok(fs.statSync(file).isFIFO(), name);
  }
});

test('a link to a regular config is read like the config itself', () => {
  const r = project({ config: { mode: 'auto' } });
  const file = path.join(r.dir, CONFIG);
  const { edits, ...before } = askSpec(r).config;
  fs.renameSync(file, path.join(r.dir, '.git/config.json'));
  fs.symlinkSync('.git/config.json', file);
  const { edits: editsNow, ...now } = askSpec(r).config;
  assert.equal(now.status, 'ok');
  assert.deepEqual(now, before);
});

test('spec, nothing yet', () => {
  const s = askSpec(project());
  assert.equal(s.phase, 'spec');
  assert.equal(s.round, 1);
  assert.equal(s.turn, 'reviewer');
  assert.equal(s.reviewFile, reviewPath('spec', SPEC, 1));
  assert.equal(s.review, null);
  assert.deepEqual(s.phases.spec,
    { mode: 'manual', approved: false, reopened: false, used: 0, max: 4, left: 4 });
  assert.equal(s.phases.implementation.max, 6);
  assert.deepEqual(s.documents.inHead, { spec: true, plan: false });
  assert.deepEqual(s.problems, []);
});

test('sources of the spec', () => {
  const s = askSpec(project({ spec: '# Foo\n\n**Sources:** [brief](../brief.md)\n' }));
  assert.deepEqual(s.documents.sources, ['docs/superpowers/brief.md']);
});

test('spec, review 1 pending', () => {
  const r = project();
  const file = writeReview(r, 'spec', SPEC, 1, { verdict: 'changes-required' });
  const s = askSpec(r);
  assert.equal(s.turn, 'author');
  assert.equal(s.round, 1);
  assert.equal(s.reviewFile, file);
  assert.deepEqual(s.review, {
    valid: true, errors: [], replaceable: false, verdict: 'changes-required',
    open: { P0: 0, P1: 0, P2: 1, P3: 0 }, upheld: [],
  });
  assert.deepEqual(s.problems, []);
});

test('spec, review 1 pending with an uncommitted response', () => {
  const r = project();
  writeReview(r, 'spec', SPEC, 1, { response: true });
  const s = askSpec(r);
  assert.equal(s.turn, 'author');
  assert.equal(s.phases.spec.approved, false);
});

test('spec, review 1 committed without a response', () => {
  const r = project();
  const commit = r.head();
  const file = writeReview(r, 'spec', SPEC, 1);
  r.commit('review only');
  assert.equal(askSpec(r, { commit }).turn, 'author');
  fs.rmSync(path.join(r.dir, file));
  assert.equal(askSpec(r, { commit }).turn, 'author');
});

test('spec, review 1 answered', () => {
  const r = project();
  const file = answeredReview(r, 'spec', SPEC, 1, { verdict: 'changes-required' });
  const s = askSpec(r);
  assert.equal(s.turn, 'reviewer');
  assert.equal(s.round, 2);
  assert.equal(s.reviewFile, reviewPath('spec', SPEC, 2));
  assert.deepEqual(s.earlierReviews, [file]);
  assert.equal(s.phases.spec.used, 1);
  assert.deepEqual(s.problems, []);
});

test('invalid review file: reviewer turn, same round, not counted', () => {
  const r = project();
  const file = writeReview(r, 'spec', SPEC, 1, { findings: [P2] });
  const s = askSpec(r);
  assert.equal(s.turn, 'reviewer');
  assert.equal(s.round, 1);
  assert.equal(s.phases.spec.used, 0);
  assert.equal(s.review.valid, false);
  assert.deepEqual(codes(s), ['review-invalid']);
  assert.ok(s.problems[0].message.includes(file));
  assert.ok(s.problems[0].message.includes(s.review.errors[0]));
});

test('review file without a readable header', () => {
  const r = project();
  r.write(reviewPath('spec', SPEC, 1), 'Looks good.\n');
  const s = askSpec(r);
  assert.deepEqual(codes(s), ['review-invalid']);
  assert.deepEqual(Object.keys(s.review), ['valid', 'errors', 'replaceable']);
});

test('review of another commit than the requested one', () => {
  const r = project();
  const commit = r.head();
  r.write('note.md', 'x\n');
  r.commit('note');
  writeReview(r, 'spec', SPEC, 1);
  assert.deepEqual(codes(askSpec(r, { commit })), ['review-invalid']);
  const unknown = askSpec(r, { commit: '0123abc' });
  assert.deepEqual(codes(unknown), ['review-invalid']);
  assert.match(unknown.review.errors[0], /not the expected commit 0123abc/);
});

test('pending review of an earlier phase than the requested one', () => {
  const r = project({ plans: [PLAN] });
  writeReview(r, 'spec', SPEC, 1);
  r.write('note.md', 'x\n');
  r.commit('note', 'note.md');
  const s = askPlan(r);
  assert.equal(s.phase, 'spec');
  assert.equal(s.turn, 'author');
  assert.equal(s.phases.spec.used, 1);
  assert.deepEqual(s.problems, []);
});

test('approved review with one P3, not yet committed: author turn, no extra round', () => {
  const r = makeRepo();
  r.write(CONFIG, '{}');
  r.write(SPEC, '# Foo\n');
  const c = r.commit('spec');
  r.write(reviewPath('spec', SPEC, 1),
    reviewText({ phase: 'spec', round: 1, commit: c, verdict: 'approved', findings: [{ severity: 'P3', title: 't' }] }));
  const s = computeState(r.dir, { role: 'author', phase: 'spec', document: SPEC, commit: c });
  assert.equal(s.turn, 'author');
  assert.equal(s.round, 1);
  assert.equal(s.phases.spec.approved, false);
  assert.equal(s.phases.spec.used, 1);
  assert.deepEqual(s.problems, []);
});

test('the same after a switch to a new worktree', () => {
  const r = project();
  writeReview(r, 'spec', SPEC, 1, { findings: [P3] });
  const s = askSpec(r.addWorktree('other'));
  assert.equal(s.turn, 'reviewer');
  assert.equal(s.round, 1);
  assert.equal(s.phases.spec.used, 0);
});

test('approved and answered', () => {
  const r = project({ plans: [PLAN] });
  answeredReview(r, 'spec', SPEC, 1);
  const s = askPlan(r);
  assert.equal(s.phases.spec.approved, true);
  assert.equal(s.phase, 'plan');
});

test('approved spec, request for the spec: the plan is due, but no plan is named', () => {
  const r = project({ plans: [PLAN] });
  answeredReview(r, 'spec', SPEC, 1);
  answeredReview(r, 'plan', PLAN, 1);
  const s = askSpec(r);
  assert.equal(s.phase, 'plan');
  assert.equal(s.round, null);
  assert.equal(s.reviewFile, null);
  assert.equal(s.turn, 'none');
  assert.deepEqual(s.phases.plan,
    { mode: 'manual', approved: false, reopened: false, used: 0, max: 4, left: 4 });
});

test('plan phase', () => {
  const r = project({ plans: [PLAN] });
  answeredReview(r, 'spec', SPEC, 1);
  const s = askPlan(r);
  assert.equal(s.phase, 'plan');
  assert.equal(s.round, 1);
  assert.equal(s.turn, 'reviewer');
  assert.equal(s.reviewFile, reviewPath('plan', PLAN, 1));
  assert.equal(s.documents.spec, SPEC);
  assert.deepEqual(s.documents.inHead, { spec: true, plan: true });
  assert.deepEqual(s.earlierReviews, []);
});

test('implementation phase', () => {
  const r = project({ plans: [PLAN] });
  answeredReview(r, 'spec', SPEC, 1);
  answeredReview(r, 'plan', PLAN, 1);
  const base = r.head();
  r.write('upload.js', '1\n');
  const head = r.commit('code');
  const before = ask(r, 'implementation', PLAN, { base, head });
  assert.equal(before.phase, 'implementation');
  assert.equal(before.turn, 'reviewer');

  writeReview(r, 'implementation', PLAN, 1, { base });
  assert.equal(ask(r, 'implementation', PLAN, { base, head }).turn, 'author');
  assert.deepEqual(codes(ask(r, 'implementation', PLAN, { base: `${base}~1`, head })), ['review-invalid']);

  r.write(reviewPath('implementation', PLAN, 1), reviewText({
    phase: 'implementation', round: 1, commit: head, base, verdict: 'approved', response: true,
  }));
  r.commit('answered');
  const after = ask(r, 'implementation', PLAN, { base, head });
  assert.equal(after.phase, null);
  assert.equal(after.turn, 'none');
  assert.equal(after.phases.implementation.approved, true);
});

test('phase off', () => {
  const s = askPlan(project({ config: { mode: { spec: 'off' } }, plans: [PLAN] }));
  assert.equal(s.phases.spec.mode, 'off');
  assert.equal(s.phase, 'plan');
});

test('all off', () => {
  const s = askSpec(project({ config: { mode: 'off' } }));
  assert.equal(s.phase, null);
  assert.equal(s.turn, 'none');
  assert.deepEqual(modes(s), ['off', 'off', 'off']);
});

test('disabled', () => {
  const s = askSpec(project({ config: { enabled: false, mode: { spec: 'auto' } } }));
  assert.deepEqual(modes(s), ['off', 'off', 'off']);
  assert.equal(s.config.enabled, false);
  assert.equal(s.config.mode.spec, 'auto');
  assert.deepEqual(s.config.edits, { tracked: true, staged: false, unstaged: false });
  assert.equal(s.phase, null);
  // The timeout goes by the mode that is configured, also when every phase is off.
  const withTimeout = askSpec(project({ config: { enabled: false, mode: { spec: 'auto' }, timeoutMinutes: 5 } }), { cli: 'claude' });
  assert.deepEqual(modes(withTimeout), ['off', 'off', 'off']);
  assert.equal(withTimeout.config.timeoutMinutes, 5);
});

test('opt-out marker', () => {
  const r = project({ spec: `# Foo\n\n${OPT_OUT_LINE}\n`, plans: [PLAN] });
  const result = run('--role', 'author', '--phase', 'plan', '--document', PLAN, '-C', r.dir);
  assert.equal(result.status, 0);
  const s = JSON.parse(result.stdout);
  assert.deepEqual(modes(s), ['off', 'off', 'off']);
  assert.equal(s.documents.optOut, true);
  assert.equal(s.documents.commitBeforeExecution, false);
  assert.equal(s.turn, 'none');
});

// The script reads the spec in the working tree. A line that stands only there is missing
// in every worktree that is made from the commit.
test('an opt-out line that is not in the spec\'s last commit is reported as uncommitted', () => {
  const r = project({ plans: [PLAN] });
  const optOut = () => {
    const { documents } = ask(r, 'plan', PLAN, { commit: r.head() });
    return [documents.optOut, documents.optOutUncommitted];
  };
  assert.deepEqual(optOut(), [false, false]);
  r.write(SPEC, `# Foo\n\n${OPT_OUT_LINE}\n`);
  assert.deepEqual(optOut(), [true, true]);
  r.git('add', '--', SPEC);
  assert.deepEqual(optOut(), [true, true], 'staged is not committed');

  const other = r.addWorktree('feature');
  assert.equal(ask(other, 'plan', PLAN).documents.optOut, false);

  r.commit('opt-out');
  assert.deepEqual(optOut(), [true, false]);
});

test('an opt-out line in a spec that was never committed is not reported as uncommitted', () => {
  const r = makeRepo();
  setConfig(r, {});
  r.commit('config');
  r.write(SPEC, `# Foo\n\n${OPT_OUT_LINE}\n`);
  const { documents } = ask(r, 'spec', SPEC);
  assert.deepEqual([documents.optOut, documents.optOutUncommitted, documents.inHead.spec], [true, false, false]);
});

test('next feature after an opt-out', () => {
  const r = project({ spec: `# Foo\n\n${OPT_OUT_LINE}\n` });
  const next = 'docs/superpowers/specs/2026-12-25-next-design.md';
  r.write(next, '# Next\n');
  const s = ask(r, 'spec', next, { commit: r.commit('next') });
  assert.equal(s.phase, 'spec');
  assert.equal(s.documents.optOut, false);
});

test('small change, only implementation on', () => {
  const r = project({ config: ONLY_IMPLEMENTATION, plans: [PLAN] });
  assert.equal(ask(r, 'implementation', PLAN).phase, 'implementation');
});

const capped = { maxCycles: { spec: 1 } };

test("cap reached, reviewer's turn", () => {
  const r = project({ config: capped });
  answeredReview(r, 'spec', SPEC, 1, { verdict: 'changes-required' });
  const s = askSpec(r);
  assert.equal(s.round, 2);
  assert.equal(s.phases.spec.left, 0);
  assert.deepEqual(codes(s), ['cap-reached']);
});

test("cap reached, author's turn", () => {
  const r = project({ config: capped });
  writeReview(r, 'spec', SPEC, 1, { verdict: 'changes-required' });
  const s = askSpec(r);
  assert.equal(s.turn, 'author');
  assert.deepEqual(codes(s), ['cap-reached']);
  assert.deepEqual(codes(askSpec(r, { role: 'reviewer', skill: ownSkill })), ['author-turn']);
});

test('last allowed review approves', () => {
  const r = project({ config: capped });
  writeReview(r, 'spec', SPEC, 1);
  const s = askSpec(r);
  assert.equal(s.turn, 'author');
  assert.deepEqual(s.problems, []);
});

test('extra rounds', () => {
  const r = project({ config: capped });
  answeredReview(r, 'spec', SPEC, 1, { verdict: 'changes-required' });
  const s = askSpec(r, { extraRounds: 1 });
  assert.deepEqual(s.problems, []);
  assert.equal(s.phases.spec.max, 2);
  assert.equal(s.phases.spec.left, 1);
  assert.equal(s.phases.plan.max, 4);
});

test('granted round, seen from the reviewer', () => {
  const r = project({ config: capped });
  answeredReview(r, 'spec', SPEC, 1, { verdict: 'changes-required' });
  const args = ['--phase', 'spec', '--document', SPEC, '--commit', r.head(), '-C', r.dir];
  const result = run('--role', 'reviewer', `--skill=${ownSkill}`, ...args);
  assert.equal(result.status, 0);
  assert.equal(result.stderr, '');
  const s = JSON.parse(result.stdout);
  assert.deepEqual(s.problems, []);
  assert.equal(s.round, 2);
  assert.equal(s.turn, 'reviewer');

  const author = (...extra) => codes(JSON.parse(run('--role', 'author', ...args, ...extra).stdout));
  assert.deepEqual(author(), ['cap-reached']);
  assert.deepEqual(author('--extra-rounds', '1', '--commits-only'), []);
});

test('the round after a granted one', () => {
  const r = project({ config: capped });
  answeredReview(r, 'spec', SPEC, 1, { verdict: 'changes-required' });
  answeredReview(r, 'spec', SPEC, 2,
    { verdict: 'changes-required', recheck: [{ id: '1.1', status: 'resolved' }] });
  const s = askSpec(r);
  assert.equal(s.round, 3);
  assert.deepEqual(codes(s), ['cap-reached']);
});

test('resolved request', () => {
  const r = project({ plans: [PLAN] });
  const first = r.git('rev-parse', 'HEAD~1');
  const full = r.git('rev-parse', 'HEAD');
  assert.deepEqual(askSpec(r).request, { phase: 'spec', commit: full, base: null, head: null });
  assert.deepEqual(
    ask(r, 'implementation', PLAN, { base: first.slice(0, 7), head: full.slice(0, 7) }).request,
    { phase: 'implementation', commit: null, base: first, head: full });
  assert.equal(askSpec(r, { commit: '0123abc' }).request.commit, null);
});

test('commit before execution', () => {
  const answer = (config) =>
    askPlan(project({ config, plans: [PLAN] })).documents.commitBeforeExecution;
  assert.equal(answer(ONLY_IMPLEMENTATION), true);
  assert.equal(answer({ mode: { implementation: 'off' } }), false);
  assert.equal(answer({ enabled: false }), false);
});

test('spec request finds the plan', () => {
  assert.deepEqual(askSpec(project({ plans: [PLAN] })).documents.plans, [PLAN]);
});

test('the plan of the request is listed before it is committed', () => {
  const r = project({ plans: [PLAN] });
  r.write(PLAN_B, PLAN_TEXT);
  assert.deepEqual(ask(r, 'plan', PLAN_B).documents.plans, [PLAN, PLAN_B]);
  assert.deepEqual(ask(r, 'plan', PLAN).documents.plans, [PLAN]);
});

test('two plans, A approved', () => {
  const r = project({ config: ONLY_PLAN, plans: [PLAN, PLAN_B] });
  answeredReview(r, 'plan', PLAN, 1);
  const b = ask(r, 'plan', PLAN_B, { commit: r.head() });
  assert.equal(b.phases.plan.approved, false);
  assert.equal(b.phases.plan.used, 0);
  assert.equal(b.round, 1);
  assert.deepEqual(b.earlierReviews, []);
  assert.equal(askPlan(r).phases.plan.approved, true);
});

test('two plans, A needs changes', () => {
  const r = project({ config: ONLY_PLAN, plans: [PLAN, PLAN_B] });
  answeredReview(r, 'plan', PLAN, 1, { verdict: 'changes-required' });
  const b = ask(r, 'plan', PLAN_B, { commit: r.head() });
  assert.equal(b.round, 1);
  assert.equal(b.phases.plan.used, 0);
  assert.equal(b.reviewFile, reviewPath('plan', PLAN_B, 1));
  assert.equal(askPlan(r).round, 2);
});

test('opt-out, plan only in the main worktree', () => {
  const r = project({ spec: `# Foo\n\n${OPT_OUT_LINE}\n` });
  const other = r.addWorktree('feature');
  r.write(PLAN, PLAN_TEXT);
  for (const document of [PLAN, path.join(r.dir, PLAN)]) {
    const s = ask(other, 'plan', document);
    assert.equal(s.documents.optOut, true);
    assert.equal(s.documents.plan, PLAN);
    assert.deepEqual(modes(s), ['off', 'off', 'off']);
    assert.equal(s.turn, 'none');
    assert.deepEqual(s.problems, []);
  }
});

test('opt-out, plan and spec only in the main worktree', () => {
  const r = makeRepo();
  const other = r.addWorktree('feature');
  setConfig(r, {});
  r.write(SPEC, `${OPT_OUT_LINE}\n`);
  r.write(PLAN, PLAN_TEXT);
  const s = ask(other, 'implementation', PLAN);
  assert.equal(s.config.source, 'main');
  assert.equal(s.documents.optOut, true);
  assert.deepEqual(s.problems, []);
});

test('plan only in the main worktree, no opt-out', () => {
  const r = project();
  const other = r.addWorktree('feature');
  r.write(PLAN, PLAN_TEXT);
  for (const document of [PLAN, path.join(r.dir, PLAN)]) {
    const s = ask(other, 'implementation', document);
    assert.deepEqual(codes(s), ['artifact-missing']);
    assert.ok(s.problems[0].message.includes(PLAN));
    assert.equal(s.turn, 'none');
  }
});

test('all off, plan missing', () => {
  for (const config of [{ mode: 'off' }, { enabled: false }]) {
    const s = askPlan(project({ config }));
    assert.equal(s.turn, 'none');
    assert.deepEqual(s.problems, []);
  }
});

test('upheld', () => {
  const r = project();
  answeredReview(r, 'spec', SPEC, 1, {
    verdict: 'changes-required',
    findings: [P2, P2],
    response: { rows: [{ finding: 1, decision: 'fixed' }, { finding: 2, decision: 'rejected' }] },
  });
  writeReview(r, 'spec', SPEC, 2, {
    verdict: 'changes-required',
    recheck: [{ id: '1.1', status: 'resolved' }, { id: '1.2', status: 'open: 1' }],
    upheld: ['1.2'],
  });
  const s = askSpec(r);
  assert.equal(s.turn, 'author');
  assert.deepEqual(s.review.upheld, ['1.2']);
  assert.deepEqual(codes(s), ['upheld']);
  assert.match(s.problems[0].message, /1\.2/);
});

test('upheld after a faulty response', () => {
  const faulty = (upheld, carried) => {
    const r = project();
    const file = writeReview(r, 'spec', SPEC, 1, {
      verdict: 'changes-required',
      findings: [P2, P2, P3],
      response: { rows: [{ finding: '**1**', decision: 'rejected' }, { finding: 2, decision: 'declined' }] },
    });
    r.commit('spec review 1', file);
    writeReview(r, 'spec', SPEC, 2, {
      verdict: 'changes-required',
      recheck: [1, 2, 3].map((n) => ({ id: `1.${n}`, status: n === carried ? 'open: 1' : 'resolved' })),
      upheld,
    });
    return askSpec(r);
  };
  for (const carried of [1, 2, 3]) {
    const s = faulty([`1.${carried}`], carried);
    assert.equal(s.review.valid, true, s.review.errors.join('; '));
    assert.equal(s.turn, 'author');
    assert.deepEqual(codes(s), ['upheld']);
  }
  // The rejection of 1.1 can be read, so leaving it out does not lose the stop.
  assert.deepEqual(codes(faulty([], 1)), ['review-invalid']);
  assert.deepEqual(codes(faulty([], 2)), []);
});

test('missing artifact', () => {
  const r = project();
  const missing = (phase, document, name) => {
    const s = ask(r, phase, document);
    assert.deepEqual(codes(s), ['artifact-missing']);
    assert.ok(s.problems[0].message.includes(name), s.problems[0].message);
    assert.equal(s.turn, 'none');
    assert.equal(s.reviewFile, null);
  };
  missing('plan', PLAN, PLAN);
  missing('spec', 'docs/none.md', 'docs/none.md');
  missing('spec', '../outside.md', '../outside.md');

  r.write(PLAN, '# Plan\n');
  missing('plan', PLAN, '**Spec:**');

  r.write(PLAN, '# Plan\n\n**Spec:** docs/gone.md\n');
  missing('plan', PLAN, 'docs/gone.md');
});

test('reviewer settings', () => {
  const codex = { model: 'some-model', effort: 'high' };
  const r = project({ config: { reviewer: { codex } } });
  assert.deepEqual(askSpec(r, { cli: 'claude' }).reviewer, { cli: 'codex', ...codex });
  assert.deepEqual(askSpec(r, { cli: 'codex' }).reviewer, { cli: 'claude' });
  assert.equal(askSpec(r).reviewer, null);
});

test('run from a subfolder', () => {
  const r = project();
  answeredReview(r, 'spec', SPEC, 1, { verdict: 'changes-required' });
  const request = { role: 'author', phase: 'spec', document: SPEC, commit: r.head() };
  const fromTop = computeState(r.dir, request);
  assert.equal(fromTop.round, 2);
  assert.equal(fromTop.config.path, CONFIG);
  assert.deepEqual(computeState(path.join(r.dir, 'docs'), request), fromTop);
});

test('document as an absolute path', () => {
  const r = project();
  const expected = askSpec(r);
  assert.deepEqual(ask(r, 'spec', path.join(r.dir, SPEC), { commit: r.head() }), expected);
  assert.deepEqual(ask(r, 'spec', `./${SPEC}`, { commit: r.head() }), expected);

  const link = path.join(makeRepo().dir, 'link');
  fs.symlinkSync(r.dir, link);
  assert.deepEqual(ask(r, 'spec', path.join(link, SPEC), { commit: r.head() }), expected);
});

test('path with a space', () => {
  const r = project();
  const spec = 'docs/my specs/foo design.md';
  r.write(spec, '# Foo\n');
  r.commit('spec');
  const file = writeReview(r, 'spec', spec, 1);
  const s = ask(r, 'spec', spec, { commit: r.head() });
  assert.equal(file, 'docs/my specs/foo design/review-1.md');
  assert.equal(s.reviewFile, file);
  assert.equal(s.turn, 'author');
});

test('detached HEAD', () => {
  const r = project();
  r.git('checkout', '-q', '--detach');
  const s = askSpec(r);
  assert.equal(s.phase, 'spec');
  assert.equal(s.round, 1);
  assert.equal(s.turn, 'reviewer');
  assert.deepEqual(s.problems, []);
});

const specArgs = ['--role', 'author', '--phase', 'spec', '--document', SPEC];

test('command line outside a repository', () => {
  const r = makeRepo();
  fs.rmSync(path.join(r.dir, '.git'), { recursive: true });
  assertUsageError(run(...specArgs, '-C', r.dir));
});

test('command line, repository without a commit', () => {
  const r = makeRepo();
  fs.rmSync(path.join(r.dir, '.git'), { recursive: true });
  r.git('init', '-q');
  const result = run(...specArgs, '-C', r.dir);
  assertUsageError(result);
  assert.match(result.stderr, /no commit/);
});

test('command line, usage errors', () => {
  const { dir } = project();
  const cases = [
    [],
    ['--role', 'judge', '--phase', 'spec', '--document', SPEC],
    ['--role', 'author', '--phase', 'design', '--document', SPEC],
    ['--role', 'author', '--phase', 'spec'],
    [...specArgs, '--cli', 'gemini'],
    [...specArgs, '--extra-rounds', '1.5'],
    [...specArgs, '--extra-rounds='],
    [...specArgs, '--extra-rounds=-1'],
    [...specArgs, '--base', 'HEAD', '--head', 'HEAD'],
    [...specArgs, '--bogus'],
    [...specArgs, 'extra'],
    ['--role', 'author', '--phase', 'implementation', '--document', PLAN, '--commit', 'HEAD'],
    ['--role', 'author', '--phase', 'implementation', '--document', PLAN, '--base', 'HEAD'],
  ];
  for (const args of cases) assertUsageError(run(...args, '-C', dir));
  assertUsageError(run(...specArgs, '-C', path.join(dir, 'none')));
});

// --- Skill fingerprint ---

const WRONG_SKILL = '000000000000';
const askAsReviewer = (r, extra) => askSpec(r, { role: 'reviewer', ...extra });

// The one problem and nothing about the round.
function assertMismatch(state, given) {
  assert.deepEqual(state.problems,
    [{ code: 'skill-mismatch', message: `this CLI runs external-review ${ownSkill}, the command ${given}.` }]);
  assert.equal(state.turn, 'none');
  for (const key of ['config', 'phase', 'round', 'reviewFile']) assert.equal(state[key], null, key);
}

test('skill fingerprint: in every output', () => {
  const r = project();
  for (const state of [askSpec(r), askAsReviewer(r, { skill: ownSkill }), askAsReviewer(r)]) {
    assert.equal(state.skill.fingerprint, ownSkill);
    assert.equal(Object.keys(state)[0], 'skill');
  }
});

test('skill fingerprint: the right value', () => {
  const s = askAsReviewer(project(), { skill: ownSkill });
  assert.deepEqual(s.problems, []);
  assert.equal(s.turn, 'reviewer');
  assert.equal(s.reviewFile, reviewPath('spec', SPEC, 1));
});

test('skill fingerprint: a wrong value', () => {
  assertMismatch(askAsReviewer(project(), { skill: WRONG_SKILL }), `expects ${WRONG_SKILL}`);
});

test('skill fingerprint: no value', () => {
  assertMismatch(askAsReviewer(project()), 'names no fingerprint');
});

test('skill fingerprint: malformed values', () => {
  const r = project();
  for (const skill of ['3f9a2c', '3F9A2C1B04DE', '-3f9a2c', ` ${ownSkill}`, `skill=${ownSkill}`, '']) {
    assertMismatch(askAsReviewer(r, { skill }), `names "${skill}", which is not a fingerprint`);
  }
});

// The reviewer passes the message on as one line, also to a reader for whom U+0085,
// U+2028 and U+2029 end a line.
test('skill fingerprint: a value with line breaks or quotes', () => {
  const r = project();
  const shown = {
    '\n': '\\n', '\r\n': '\\r\\n', '\u0085': '\\u0085', '\u2028': '\\u2028', '\u2029': '\\u2029', '"': '\\"',
  };
  for (const [added, text] of Object.entries(shown)) {
    const state = askAsReviewer(r, { skill: `${ownSkill}${added}` });
    assertMismatch(state, `names "${ownSkill}${text}", which is not a fingerprint`);
    assert.doesNotMatch(state.problems[0].message, /[\r\n\u0085\u2028\u2029]/);
  }
});

test('skill fingerprint: checked before the config', () => {
  const without = makeRepo();
  without.write(SPEC, '# Foo\n');
  without.commit('spec');
  const projects = [project({ config: '{"mode":"sometimes"}' }), without, project({ config: { enabled: false } })];
  for (const r of projects) {
    assertMismatch(askAsReviewer(r, { skill: WRONG_SKILL }), `expects ${WRONG_SKILL}`);
  }
});

test('skill fingerprint: checked before the review file', () => {
  const r = project();
  writeReview(r, 'spec', SPEC, 1);
  assert.deepEqual(codes(askAsReviewer(r, { skill: ownSkill })), ['author-turn']);
  assertMismatch(askAsReviewer(r, { skill: WRONG_SKILL }), `expects ${WRONG_SKILL}`);
});

test('skill fingerprint: the author is not checked', () => {
  const r = project();
  assert.deepEqual(codes(askAsReviewer(r, { skill: WRONG_SKILL })), ['skill-mismatch']);
  const { skill, ...author } = askSpec(r);
  assert.deepEqual(author, {
    config: {
      status: 'ok', path: CONFIG, edits: { tracked: true, staged: false, unstaged: false },
      source: 'worktree', enabled: true,
      mode: { spec: 'manual', plan: 'manual', implementation: 'manual' },
      maxCycles: { spec: 4, plan: 4, implementation: 6 },
    },
    reviewer: null,
    request: { phase: 'spec', commit: r.git('rev-parse', 'HEAD'), base: null, head: null },
    documents: {
      spec: SPEC, plan: null, plans: [], sources: [], optOut: false, optOutUncommitted: false,
      inHead: { spec: true, plan: false }, commitBeforeExecution: true,
    },
    phases: {
      spec: { mode: 'manual', approved: false, reopened: false, used: 0, max: 4, left: 4 },
      plan: { mode: 'manual', approved: false, reopened: false, used: 0, max: 4, left: 4 },
      implementation: { mode: 'manual', approved: false, reopened: false, used: 0, max: 6, left: 6 },
    },
    phase: 'spec',
    round: 1,
    reviewFile: reviewPath('spec', SPEC, 1),
    earlierReviews: [],
    turn: 'reviewer',
    review: null,
    problems: [],
  });
});

test('base and head are refused for a document', () => {
  const r = project();
  assert.throws(() => computeState(r.dir, { role: 'author', phase: 'document', document: SPEC, base: 'HEAD', head: 'HEAD' }),
    /base and head are only allowed for implementation/);
});

test('a request for the spec lists three phases and three modes', () => {
  const s = askSpec(project());
  assert.deepEqual(Object.keys(s.phases), ['spec', 'plan', 'implementation']);
  assert.deepEqual(Object.keys(s.config.mode), ['spec', 'plan', 'implementation']);
  assert.deepEqual(Object.keys(s.config.maxCycles), ['spec', 'plan', 'implementation']);
});

test('skill fingerprint: --skill is only for the reviewer', () => {
  const r = project();
  for (const skill of [ownSkill, '']) {
    assert.throws(() => askSpec(r, { skill }), (error) => error instanceof RequestError
      && error.message === '--skill is only for the reviewer');
  }
});

test('auto: the timeout is reported only when a phase is set to auto', () => {
  assert.equal('timeoutMinutes' in askSpec(project(), { cli: 'claude' }).config, false);
  assert.equal('timeoutMinutes' in askSpec(project({ config: { timeoutMinutes: 5 } }), { cli: 'claude' }).config, false);
  const auto = askSpec(project({ config: { mode: { plan: 'auto' }, timeoutMinutes: 5 } }), { cli: 'claude' });
  assert.equal(auto.config.timeoutMinutes, 5);
  assert.deepEqual(modes(auto), ['manual', 'auto', 'manual']);
});

test('auto: both authors get auto, and no state has a fallback', () => {
  for (const cli of ['claude', 'codex']) {
    const s = askSpec(project({ config: { mode: 'auto' } }), { cli });
    assert.deepEqual(modes(s), ['auto', 'auto', 'auto']);
    assert.equal(s.reviewer.cli, cli === 'claude' ? 'codex' : 'claude');
    for (const phase of PHASES) assert.equal('fallback' in s.phases[phase], false);
  }
});

// --- A reviewer run in progress ---

const STARTED = '2026-12-26T10:00:00.000Z';
const REVIEW = reviewPath('spec', SPEC, 1);
const CHANGES = { verdict: 'changes-required' };

// The id of a process that runs until the test ends. If the tests themselves are killed,
// its standard input ends, and so does it.
function livePid(t) {
  const child = spawn(process.execPath, ['-e', 'process.stdin.resume()'], { stdio: ['pipe', 'ignore', 'ignore'] });
  t.after(() => child.kill('SIGKILL'));
  return child.pid;
}

const writeLock = (r, pid) => fs.writeFileSync(lockFile(r.dir), JSON.stringify({ pid, started: STARTED }));

// The two sides of a reviewer run that is not clean: its lock and its review, and then
// the review is moved out of the project before the lock is removed.
function startRun(r, pid, options = CHANGES) {
  writeLock(r, pid);
  writeReview(r, 'spec', SPEC, 1, options);
}

function endRun(r) {
  fs.renameSync(path.join(r.dir, REVIEW), path.join(r.dir, '.git/moved-review.md'));
  fs.rmSync(lockFile(r.dir));
}

// Does something around the first calls of a function of `fs` for one path. Returns a
// function that says how many calls there were for that path.
function around(t, name, file, { before = () => {}, after = () => {}, times = 1 }) {
  const real = fs[name];
  let calls = 0;
  t.mock.method(fs, name, (target, ...rest) => {
    if (target !== file) return real(target, ...rest);
    calls += 1;
    if (calls > times) return real(target, ...rest);
    before();
    const result = real(target, ...rest);
    after();
    return result;
  });
  return () => calls;
}

// The folder of the spec's reviews is listed once each time the state is read.
const aroundListing = (t, r, actions) =>
  around(t, 'readdirSync', path.join(r.dir, path.dirname(REVIEW)), actions);
// The folder is there from the first round on. A test that puts something else than a
// review at the review's path, or acts after the listing, makes it first.
const makeReviewFolder = (r) => fs.mkdirSync(path.join(r.dir, path.dirname(REVIEW)), { recursive: true });
const aroundReview = (t, r, actions) => around(t, 'readFileSync', path.join(r.dir, REVIEW), actions);

function assertNoReview(state) {
  assert.equal(state.turn, 'reviewer');
  assert.equal(state.round, 1);
  assert.equal(state.review, null);
  assert.equal(state.phases.spec.used, 0);
  assert.deepEqual(state.problems, []);
}

test('run-in-progress: a live lock is reported to the author, whatever else the state is', () => {
  const r = project({ plans: [PLAN] });
  const lock = takeLock(r.dir);
  for (const state of [askSpec(r), askPlan(r)]) {
    const [problem] = state.problems.filter((p) => p.code === 'run-in-progress');
    assert.equal(problem.message, `a reviewer run started at ${lock.started} is in progress in this working tree `
      + `(lock ${lock.file}, process ${process.pid})`);
  }
  writeReview(r, 'spec', SPEC, 1);
  assert.ok(codes(askSpec(r)).includes('run-in-progress'));
  assert.deepEqual(codes(askSpec(r, { ownLockPid: process.pid })), []);
  const reviewer = { role: 'reviewer', phase: 'spec', document: SPEC, commit: r.head(), skill: ownSkill };
  assert.deepEqual(codes(computeState(r.dir, reviewer)), ['author-turn']);
  releaseLock(lock);
  assert.deepEqual(codes(askSpec(r)), []);
});

test('run-in-progress: a lock of a dead process is not reported, a broken one is', () => {
  const r = project();
  writeLock(r, spawnSync(process.execPath, ['-e', '']).pid);
  assert.deepEqual(askSpec(r).problems, []);

  const unreadable = (file) => [{
    code: 'run-in-progress', message: `the lock ${file} cannot be read; if no reviewer is running, remove it`,
  }];
  for (const text of ['', '{', '{"pid":"x"}']) {
    fs.writeFileSync(lockFile(r.dir), text);
    assert.deepEqual(askSpec(r).problems, unreadable(lockFile(r.dir)));
    assert.deepEqual(askSpec(r, { ownLockPid: process.pid }).problems, unreadable(lockFile(r.dir)));
  }

  fs.rmSync(lockFile(r.dir));
  fs.writeFileSync(claimFile(r.dir), '');
  assert.deepEqual(askSpec(r).problems, []);
  const old = new Date(Date.now() - 11000);
  fs.utimesSync(claimFile(r.dir), old, old);
  assert.deepEqual(askSpec(r).problems, unreadable(claimFile(r.dir)));
});

test('run-in-progress: reported without a config, with an invalid one, a disabled project and an opt-out', () => {
  const unconfigured = makeRepo();
  unconfigured.write(SPEC, '# Foo\n');
  unconfigured.commit('spec');
  const cases = {
    'no config': unconfigured,
    'an invalid config': project({ config: '{"mode":"sometimes"}' }),
    'a disabled project': project({ config: { enabled: false } }),
    'an opt-out': project({ spec: `# Foo\n\n${OPT_OUT_LINE}\n` }),
  };
  for (const [name, r] of Object.entries(cases)) {
    const without = askSpec(r);
    const lock = takeLock(r.dir);
    const { problems, ...rest } = askSpec(r);
    assert.deepEqual(problems.map((problem) => problem.code), [...codes(without), 'run-in-progress'], name);
    assert.deepEqual({ ...rest, problems: without.problems }, without, name);
    releaseLock(lock);
    assert.deepEqual(askSpec(r), without, name);
  }
});

test('run-in-progress: a run that ends while the state is read leaves no review in the state', (t) => {
  const pid = livePid(t);
  const r = project({ config: capped });
  startRun(r, pid);
  const reads = aroundReview(t, r, { after: () => endRun(r) });
  assertNoReview(askSpec(r));
  assert.ok(reads() > 0);
});

test('run-in-progress: the review of a run that ends well while the state is read is found', (t) => {
  const pid = livePid(t);
  const r = project();
  makeReviewFolder(r);
  writeLock(r, pid);
  const listings = aroundListing(t, r, {
    after() {
      writeReview(r, 'spec', SPEC, 1);
      fs.rmSync(lockFile(r.dir));
    },
  });
  const s = askSpec(r);
  assert.equal(s.turn, 'author');
  assert.equal(s.review.valid, true);
  assert.deepEqual(s.problems, []);
  assert.equal(listings(), 2);
});

test('run-in-progress: a whole run between the two looks leaves no review in the state', (t) => {
  const pid = livePid(t);
  const r = project({ config: capped });
  aroundListing(t, r, { before: () => startRun(r, pid) });
  const reads = aroundReview(t, r, { after: () => endRun(r) });
  assertNoReview(askSpec(r));
  assert.ok(reads() > 0);
});

// `then` runs when the read fails.
function failingReview(t, r, { then = () => {}, times = Infinity }) {
  return aroundReview(t, r, {
    times,
    before() {
      then();
      throw Object.assign(new Error('EACCES: permission denied'), { code: 'EACCES' });
    },
  });
}

test('run-in-progress: a run that ends when the state could not be read is no reason to fail', (t) => {
  const pid = livePid(t);
  const r = project({ config: capped });
  startRun(r, pid);
  const reads = failingReview(t, r, { then: () => endRun(r), times: 1 });
  assertNoReview(askSpec(r));
  assert.equal(reads(), 1);
});

test('run-in-progress: a run that ends and leaves a state that cannot be read is an error', (t) => {
  const pid = livePid(t);
  const r = project();
  startRun(r, pid);
  const reads = failingReview(t, r, { then: () => fs.rmSync(lockFile(r.dir), { force: true }) });
  assert.throws(() => askSpec(r), { code: 'EACCES' });
  assert.equal(reads(), 2);
});

test('run-in-progress: a lock that cannot be read and an old claim are named also when the state cannot be read', (t) => {
  const r = project();
  writeReview(r, 'spec', SPEC, 1);
  failingReview(t, r, {});
  const old = new Date(Date.now() - 11000);
  for (const file of [lockFile(r.dir), claimFile(r.dir)]) {
    fs.writeFileSync(file, '');
    fs.utimesSync(file, old, old);
    const s = askSpec(r);
    assert.deepEqual(s.problems, [{
      code: 'run-in-progress',
      message: `the lock ${file} cannot be read; if no reviewer is running, remove it; `
        + 'the look at the project failed: EACCES: permission denied',
    }]);
    assert.deepEqual([s.turn, s.review], ['none', null]);
    fs.rmSync(file);
    assert.throws(() => askSpec(r), { code: 'EACCES' });
  }
});

test('run-in-progress: a run that ends when HEAD could not be read is no reason to fail', (t) => {
  const pid = livePid(t);
  const r = project();
  const [head, commit] = [path.join(r.dir, '.git/HEAD'), r.head()];
  const text = fs.readFileSync(head, 'utf8');
  fs.writeFileSync(head, 'ref: refs/heads/none\n');
  const request = { role: 'author', phase: 'spec', document: SPEC, commit };
  assert.throws(() => computeState(r.dir, request), { message: 'the repository has no commit yet' });

  // The run ends right before the second look at the lock, after HEAD was looked at.
  writeLock(r, pid);
  const looks = around(t, 'readFileSync', lockFile(r.dir), {
    before() {
      if (looks() !== 2) return;
      fs.writeFileSync(head, text);
      fs.rmSync(lockFile(r.dir));
    },
    times: 2,
  });
  const s = computeState(r.dir, request);
  assertNoReview(s);
  assert.equal(s.request.commit, r.git('rev-parse', 'HEAD'));
  assert.equal(looks(), 4);
});

test('run-in-progress: a run that starts when the state could not be read is reported', (t) => {
  const pid = livePid(t);
  const r = project();
  writeReview(r, 'spec', SPEC, 1);
  failingReview(t, r, { then: () => writeLock(r, pid) });
  const s = askSpec(r);
  assert.deepEqual(codes(s), ['run-in-progress']);
  assert.ok(s.problems[0].message.includes(STARTED));
  assert.deepEqual([s.turn, s.review], ['none', null]);
});

test('a state that cannot be read is an error without a run, and for the reviewer also with one', (t) => {
  const pid = livePid(t);
  const r = project();
  writeReview(r, 'spec', SPEC, 1);
  const reads = failingReview(t, r, {});
  assert.throws(() => askSpec(r), { code: 'EACCES' });
  assert.equal(reads(), 1);
  // Its own run holds the lock, as when the harness judges it.
  writeLock(r, pid);
  assert.throws(() => askSpec(r, { ownLockPid: pid }), { code: 'EACCES' });
  const reviewer = { role: 'reviewer', phase: 'spec', document: SPEC, commit: r.head(), skill: ownSkill };
  assert.throws(() => computeState(r.dir, reviewer), { code: 'EACCES' });
});

test('a review that is replaced while the state is read is read again', (t) => {
  const r = project();
  writeReview(r, 'spec', SPEC, 1, CHANGES);
  aroundReview(t, r, { after: () => writeReview(r, 'spec', SPEC, 1) });
  assert.equal(askSpec(r).review.verdict, 'approved');
});

test('a review that vanishes between the listing and the read is not reported as invalid', (t) => {
  const pid = livePid(t);
  const r = project();
  const listings = aroundListing(t, r, { before: () => startRun(r, pid, {}), after: () => endRun(r) });
  assertNoReview(askSpec(r));
  assert.equal(listings(), 2);
});

test('a review file that is there and has no text is invalid at the first attempt', (t) => {
  const empty = project();
  empty.write(REVIEW, '');
  const dangling = project();
  makeReviewFolder(dangling);
  fs.symlinkSync('nowhere.md', path.join(dangling.dir, REVIEW));
  for (const r of [empty, dangling]) {
    const listings = aroundListing(t, r, {});
    assert.deepEqual(codes(askSpec(r)), ['review-invalid']);
    assert.equal(listings(), 1);
  }
});

// Nothing ever writes to the pipe, so a script that opens it is killed at the timeout.
test('a named pipe at the review path is not opened and may not be replaced', {
  skip: process.platform === 'win32' && 'Windows has no named pipes in folders',
}, () => {
  const mkfifo = (file) => assert.equal(runTool('mkfifo', [file]).status, 0);
  const cases = {
    'a pipe': (r, file) => mkfifo(file),
    'a link to a pipe': (r, file) => {
      mkfifo(path.join(r.dir, '.git/pipe'));
      fs.symlinkSync(path.join(r.dir, '.git/pipe'), file);
    },
    'a pipe in place of a committed review': (r, file) => {
      writeReview(r, 'spec', SPEC, 1);
      r.commit('review only');
      fs.rmSync(file);
      mkfifo(file);
    },
  };
  const roles = { author: ['review-invalid', []], reviewer: ['author-turn', ['--skill', ownSkill]] };
  for (const [name, place] of Object.entries(cases)) {
    const r = project();
    const file = path.join(r.dir, REVIEW);
    makeReviewFolder(r);
    place(r, file);
    for (const [role, [code, extra]] of Object.entries(roles)) {
      const { status, stdout, stderr } = spawnSync(process.execPath, [path.join(scripts, 'state.cjs'), '--role', role,
        '--phase', 'spec', '--document', SPEC, '--commit', r.head(), ...extra, '-C', r.dir],
      { encoding: 'utf8', timeout: 10000, killSignal: 'SIGKILL' });
      assert.deepEqual([status, stderr], [0, ''], `${name}, ${role}`);
      const s = JSON.parse(stdout);
      assert.deepEqual(codes(s), [code], `${name}, ${role}`);
      assert.deepEqual([s.review.valid, s.review.replaceable, s.phases.spec.used], [false, false, 0], name);
      assert.match(s.review.errors.join(), /not a regular file/, name);
    }
    assert.ok(fs.statSync(file).isFIFO(), name);
  }
});

test('a path that leads through a file is one without a file', () => {
  const r = project();
  makeReviewFolder(r);
  fs.symlinkSync(path.join(r.dir, SPEC, 'review.md'), path.join(r.dir, REVIEW));
  const s = askSpec(r);
  assert.deepEqual(codes(s), ['review-invalid']);
  assert.equal(s.review.replaceable, true);
  assert.ok(codes(ask(r, 'spec', `${SPEC}/other.md`)).includes('artifact-missing'));
});

test('a review that is only in HEAD is not read twice for this', (t) => {
  const r = project();
  const commit = r.head();
  writeReview(r, 'spec', SPEC, 1);
  r.commit('review only');
  fs.rmSync(path.join(r.dir, REVIEW));
  const listings = aroundListing(t, r, {});
  const s = askSpec(r, { commit });
  assert.equal(s.turn, 'author');
  assert.equal(s.review.valid, true);
  assert.deepEqual(s.problems, []);
  assert.equal(listings(), 1);
});

test('run-in-progress: a lock and a review that appear while the state is read are not missed', (t) => {
  const pid = livePid(t);
  const r = project();
  aroundListing(t, r, { before: () => startRun(r, pid, {}) });
  const s = askSpec(r);
  assert.equal(s.turn, 'author');
  assert.equal(s.review.valid, true);
  assert.deepEqual(codes(s), ['run-in-progress']);
});

test('run-in-progress: runs that start and end at every attempt are reported after the fifth', (t) => {
  const pid = livePid(t);
  const r = project();
  const listings = aroundListing(t, r, { before: () => startRun(r, pid), after: () => endRun(r), times: Infinity });
  const { problems } = askSpec(r);
  assert.equal(listings(), 5);
  assert.deepEqual(problems.at(-1),
    { code: 'run-in-progress', message: 'reviewer runs are starting and ending; ask again' });
});

// --- Auto-advance after an approved spec or plan ---

const bothOn = { approve_spec: true, approve_plan: true };
const advanceConfig = { mode: 'auto', auto_advance: bothOn };
const eligible = s => s.phases[s.request.phase].autoAdvanceEligible;
const hidden = s => assert.doesNotMatch(JSON.stringify(s), /auto_advance|autoAdvance|hasAutoAdvance/);

test('handoff switches, pending response, last round and exact commit', () => {
  for (const approve_spec of [false, true]) for (const approve_plan of [false, true]) {
    const auto_advance = { approve_spec, approve_plan };
    const r = project({ config: { mode: 'auto', auto_advance,
      maxCycles: { spec: 1, plan: 1 } }, plans: [PLAN] });
    const commit = r.head();
    writeReview(r, 'spec', SPEC, 1);
    assert.equal(eligible(askSpec(r)), false);
    answeredReview(r, 'spec', SPEC, 1);
    const s = askSpec(r);
    assert.deepEqual(s.config.auto_advance, auto_advance);
    assert.deepEqual(codes(s), ['wrong-phase']);
    assert.equal(eligible(s), approve_spec);
    assert.equal(s.phases.plan.autoAdvanceEligible, undefined);
    assert.equal(eligible(askSpec(r, { commit })), false);
    assert.equal(eligible(ask(r, 'spec', SPEC)), false);
    assert.equal(eligible(askSpec(r, { commitsOnly: true })), false);
    answeredReview(r, 'plan', PLAN, 1);
    assert.equal(eligible(askPlan(r)), approve_plan);
    assert.equal(askPlan(r).phases.plan.autoAdvanceBlockedPaths, undefined);
    hidden(askPlan(r, { role: 'reviewer', skill: ownSkill }));
    hidden(ask(r, 'implementation', PLAN, { base: commit, head: r.head() }));
    hidden(ask(r, 'document', SPEC, { commit: r.head() }));
  }
  hidden(askSpec(project({ config: { mode: 'auto' } })));
});

test('handoff respects mode, opt-out, earlier review and no phase due', () => {
  for (const config of [{ ...advanceConfig, enabled: false },
    { ...advanceConfig, mode: 'manual' }, { ...advanceConfig, mode: 'off' }]) {
    const r = project({ config });
    answeredReview(r, 'spec', SPEC, 1);
    assert.equal(eligible(askSpec(r)), false);
  }
  const opted = project({ config: advanceConfig, spec: '# Foo\n\n' + OPT_OUT_LINE + '\n' });
  assert.equal(eligible(askSpec(opted)), false);
  assert.deepEqual(askSpec(project({ config: { auto_advance: {} } })).config.auto_advance,
    { approve_spec: false, approve_plan: false });
  const mode = { spec: 'manual', plan: 'auto', implementation: 'off' };
  const r = project({ config: { ...advanceConfig, mode }, plans: [PLAN] });
  answeredReview(r, 'plan', PLAN, 1);
  assert.equal(askPlan(r).phase, 'spec');
  assert.equal(eligible(askPlan(r)), false);
  answeredReview(r, 'spec', SPEC, 1);
  assert.equal(eligible(askSpec(r)), false);
  assert.equal(askPlan(r).phase, null);
  assert.equal(eligible(askPlan(r)), true);
});

test('spec-only review leaves the uncommitted plan for a personal handoff', () => {
  const mode = { spec: 'auto', plan: 'off', implementation: 'off' };
  const config = { mode, auto_advance: { approve_spec: true } };
  const source = 'docs/superpowers/brief.md';
  const r = project({ config, spec: '# Foo\n\n**Sources:** [brief](../brief.md)\n' });
  r.write(source, 'intent');
  r.commit('source');
  answeredReview(r, 'spec', SPEC, 1);
  assert.equal(eligible(askSpec(r)), true);
  r.write(PLAN, PLAN_TEXT);
  const s = askPlan(r);
  assert.equal(s.documents.inHead.plan, false);
  assert.equal(s.documents.commitBeforeExecution, false);
  assert.deepEqual(codes(s), ['wrong-phase']);
  assert.equal(eligible(s), false);
  assert.equal(s.phases.plan.autoAdvanceBlockedPaths, undefined);

  r.write(source, 'new intent');
  assert.deepEqual(askPlan(r).phases.plan.autoAdvanceBlockedPaths, [source]);
});

test('handoff still needs the plan commit for either later review', () => {
  for (const phase of ['plan', 'implementation']) {
    const mode = { spec: 'auto', plan: 'off', implementation: 'off', [phase]: 'manual' };
    const r = project({ config: { ...advanceConfig, mode } });
    answeredReview(r, 'spec', SPEC, 1);
    r.write(PLAN, PLAN_TEXT);
    assert.deepEqual(askPlan(r).phases.plan.autoAdvanceBlockedPaths, [PLAN]);
  }
});

test('handoff names missing and dirty paths across both phases once', () => {
  const source = 'docs/superpowers/brief.md';
  const spec = '# Foo\n\n**Sources:** [brief](../brief.md)\n';
  const r = project({ config: advanceConfig, spec, plans: [PLAN] });
  assert.deepEqual(askPlan(r).phases.plan.autoAdvanceBlockedPaths, [source]);
  r.write(source, 'intent');
  r.commit('source');
  answeredReview(r, 'spec', SPEC, 1);
  const review = answeredReview(r, 'plan', PLAN, 1);
  assert.equal(eligible(askPlan(r)), true);
  setConfig(r, { ...advanceConfig, timeoutMinutes: 17 });
  assert.equal(eligible(askPlan(r)), false);
  r.git('add', CONFIG);
  assert.equal(eligible(askPlan(r)), false);
  r.commit('settle config');
  r.write(source, 'index');
  r.git('add', source);
  r.write(source, 'working');
  assert.deepEqual(askPlan(r).phases.plan.autoAdvanceBlockedPaths, [source]);
  assert.equal(eligible(askPlan(r)), false);
  r.write(PLAN, PLAN_TEXT + '\nMore\n');
  r.write(SPEC, spec + '\nMore\n');
  assert.deepEqual(askPlan(r).phases.plan.autoAdvanceBlockedPaths.sort(), [source, PLAN, SPEC].sort());
  assert.equal(eligible(askPlan(r)), false);
  r.git('restore', '--staged', '--worktree', '--', SPEC, PLAN, source);
  assert.equal(eligible(askPlan(r)), true);
  fs.appendFileSync(path.join(r.dir, review), '\n');
  assert.ok(codes(askPlan(r)).includes('earlier-review-dirty'));
  assert.ok(codes(askPlan(r)).includes('wrong-phase'));
  assert.equal(eligible(askPlan(r)), false);
});

test('handoff checks the tracked config supplying the fallback', () => {
  const main = project({ config: advanceConfig });
  const linked = main.addWorktree('feature');
  linked.git('rm', CONFIG);
  linked.commit('use main config');
  answeredReview(linked, 'spec', SPEC, 1);
  assert.equal(askSpec(linked).config.source, 'main');
  assert.equal(eligible(askSpec(linked)), true);
  setConfig(main, { ...advanceConfig, timeoutMinutes: 21 });
  assert.equal(eligible(askSpec(linked)), false);
  assert.deepEqual(askSpec(linked).phases.spec.autoAdvanceBlockedPaths, [CONFIG]);
});

function replaceWithLink(r, file) {
  const target = `${file}.target`;
  fs.renameSync(path.join(r.dir, file), path.join(r.dir, target));
  fs.symlinkSync(path.basename(target), path.join(r.dir, file));
  r.commit('track link and target');
  return target;
}

const brief = 'docs/superpowers/brief.md';
test('a clean linked source only rules out delegation, including in manual mode', () => {
  for (const config of [{ auto_advance: {} }, advanceConfig]) {
    const r = project({ config, spec: '# Foo\n\n**Sources:** [brief](../brief.md)\n' });
    r.write(brief, 'intent');
    const target = replaceWithLink(r, brief);
    for (const reviewed of [false, true]) {
      if (reviewed) answeredReview(r, 'spec', SPEC, 1);
      const s = askSpec(r, { cli: 'claude' });
      assert.equal(eligible(s), false);
      assert.equal(s.phases.spec.autoAdvanceBlockedPaths, undefined);
      assert.deepEqual(s.phases.spec.autoAdvanceLinkedPaths, [brief]);
      assert.equal(s.autoAdvanceMessage, undefined);
    }
    r.write(target, 'edited');
    r.git('add', target);
    r.write(target, 'intent');
    assert.deepEqual(askSpec(r).phases.spec.autoAdvanceBlockedPaths, [brief]);
    fs.unlinkSync(path.join(r.dir, target));
    assert.deepEqual(askSpec(r).phases.spec.autoAdvanceBlockedPaths, [brief]);
  }
});

test('auto-advance activation is a user-facing draft with settings, workspace, waits and launch warning', () => {
  const r = project({ config: advanceConfig });
  const preflight = () => ask(r, 'spec', 'docs/superpowers/specs/new.md', { cli: 'codex' });
  const s = preflight();
  assert.deepEqual(codes(s), ['artifact-missing']);
  assert.match(s.autoAdvanceMessage, /step 2.*spec.*step 5.*plan.*this checkout/i);
  assert.match(s.autoAdvanceMessage, /each reviewer launch.*outside.*round 1/i);
  assert.match(s.autoAdvanceMessage, /product decisions.*review problems.*branch/i);
  assert.doesNotMatch(s.autoAdvanceMessage, /only if|reply now|background|say who|apply the live/i);
  setConfig(r, { ...advanceConfig, mode: { spec: 'manual', plan: 'auto', implementation: 'off' } });
  assert.match(preflight().autoAdvanceMessage, /step 2.*manual.*step 5.*auto/i);
  setConfig(r, { mode: 'auto', auto_advance: {} });
  assert.match(preflight().autoAdvanceMessage, /step 2.*wait.*step 5.*wait/i);
  assert.match(preflight().autoAdvanceMessage, /ask.*workspace/i);
  assert.equal(ask(r, 'spec', SPEC, { commitsOnly: true }).autoAdvanceMessage, undefined);
  setConfig(r, {});
  assert.equal(preflight().autoAdvanceMessage, undefined);
});

test('auto-advance activation when taking a review never substitutes for the approval', () => {
  const r = project({ config: advanceConfig });
  writeReview(r, 'spec', SPEC, 1);
  const pending = askSpec(r, { cli: 'claude' });
  assert.equal(eligible(pending), false);
  assert.match(pending.autoAdvanceMessage, /step 2.*step 5.*permission/i);
  assert.doesNotMatch(pending.autoAdvanceMessage, /delegated approval of/i);
  assert.equal(askSpec(r, { commitsOnly: true }).autoAdvanceMessage, undefined);
});

test('auto-advance explains both waits without a launch warning when review is disabled or opted out', () => {
  for (const [options, reason] of [
    [{ config: { ...advanceConfig, enabled: false } }, /disabled for this project/],
    [{ config: advanceConfig, spec: `# Foo\n\n${OPT_OUT_LINE}\n` }, /off for this change/],
  ]) {
    const r = project(options);
    for (const cli of ['claude', 'codex']) {
      const s = ask(r, 'spec', SPEC, { cli });
      assert.deepEqual(modes(s), ['off', 'off', 'off']);
      assert.equal(eligible(s), false);
      assert.match(s.autoAdvanceMessage, reason);
      assert.match(s.autoAdvanceMessage, /wait.*step 2.*design.*step 5.*plan/i);
      assert.doesNotMatch(s.autoAdvanceMessage, /permission|sandbox|I can approve/i);
      assert.equal(ask(r, 'spec', SPEC, { cli, commitsOnly: true }).autoAdvanceMessage, undefined);
    }
  }
  const edited = project({ config: advanceConfig });
  edited.write(SPEC, `# Foo\n\n${OPT_OUT_LINE}\n`);
  assert.equal(ask(edited, 'spec', SPEC).autoAdvanceMessage, undefined);
});

test('auto-advance omits notices with all phases off and launch warnings with only manual reviews', () => {
  const off = project({ config: { ...advanceConfig, mode: 'off' } });
  assert.equal(ask(off, 'spec', SPEC).autoAdvanceMessage, undefined);
  const r = project({ config: { mode: 'manual', auto_advance: bothOn } });
  const message = ask(r, 'spec', SPEC, { cli: 'codex' }).autoAdvanceMessage;
  assert.match(message, /step 2.*wait.*step 5.*wait/i);
  assert.doesNotMatch(message, /launch|permission|sandbox/i);
});

test('auto-advance messages name the eligible handoff only after the stable approval check', () => {
  const r = project({ config: advanceConfig, plans: [PLAN] });
  const spec = () => askSpec(r, { cli: 'claude' });
  const plan = () => askPlan(r, { cli: 'claude' });
  assert.equal(spec().autoAdvanceMessage, undefined);
  answeredReview(r, 'spec', SPEC, 1);
  const message = spec().autoAdvanceMessage;
  assert.match(message, /^Delegated approval of \[spec\].*changes.*Next I'll.*plan/i);
  assert.doesNotMatch(message, /only if|report the review|background|state significant/i);
  assert.ok(message.includes(SPEC) && message.includes(r.head()));
  assert.equal(plan().autoAdvanceMessage, undefined);
  answeredReview(r, 'plan', PLAN, 1);
  const approved = plan().autoAdvanceMessage;
  assert.ok(approved.includes(PLAN) && approved.includes(r.head()));
  assert.match(approved, /^Delegated approval of \[plan\].*changes.*method.*reason.*Next I'll/i);
  assert.equal(askPlan(r, { commitsOnly: true }).autoAdvanceMessage, undefined);
  const lock = takeLock(r.dir);
  try { assert.equal(plan().autoAdvanceMessage, undefined); } finally { releaseLock(lock); }
  r.write(PLAN, PLAN_TEXT + 'edit');
  assert.equal(plan().autoAdvanceMessage, undefined);
});

for (const [phase, file] of [['spec', SPEC], ['plan', SPEC], ['plan', PLAN], ['plan', brief]]) {
  test(`handoff for the ${phase} blocks a link at ${file} when its target changes`, () => {
    const config = { ...advanceConfig, mode: { spec: 'auto', plan: phase === 'plan' ? 'auto' : 'off',
      implementation: 'off' } };
    const r = project({ config, spec: '# Foo\n\n**Sources:** [brief](../brief.md)\n', plans: [PLAN] });
    r.write(brief, 'intent');
    const target = replaceWithLink(r, file);
    answeredReview(r, 'spec', SPEC, 1);
    if (phase === 'plan') answeredReview(r, 'plan', PLAN, 1);
    fs.appendFileSync(path.join(r.dir, target), '\nChanged intent\n');
    const s = phase === 'plan' ? askPlan(r) : askSpec(r);
    assert.equal(s.phases[phase].approved, true);
    assert.deepEqual(codes(s), ['wrong-phase']);
    assert.equal(eligible(s), false);
    assert.deepEqual(s.phases[phase].autoAdvanceBlockedPaths, [file]);
  });
}

for (const source of ['worktree', 'main']) {
  test(`handoff blocks a tracked config link in the ${source} checkout`, () => {
    const main = project({ config: advanceConfig });
    replaceWithLink(main, CONFIG);
    const r = source === 'main' ? main.addWorktree('feature') : main;
    if (r !== main) {
      r.git('rm', CONFIG);
      r.commit('use main config');
    }
    answeredReview(r, 'spec', SPEC, 1);
    setConfig(main, { ...advanceConfig, timeoutMinutes: 21 });
    const s = askSpec(r);
    assert.equal(s.config.source, source);
    assert.equal(s.phases.spec.approved, true);
    assert.deepEqual(codes(s), ['wrong-phase']);
    assert.equal(eligible(s), false);
    assert.deepEqual(s.phases.spec.autoAdvanceBlockedPaths, [CONFIG]);
  });
}

test('handoff loses eligibility if a lock appears during the read', t => {
  const r = project({ config: advanceConfig });
  answeredReview(r, 'spec', SPEC, 1);
  assert.equal(eligible(askSpec(r)), true);
  const pid = livePid(t);
  aroundListing(t, r, { after: () => writeLock(r, pid) });
  const s = askSpec(r);
  assert.ok(codes(s).includes('run-in-progress'));
  assert.equal(eligible(s), false);
});

test('handoff after reopening preserves the separate implementation cap', () => {
  const config = { ...advanceConfig, maxCycles: { implementation: 1 } };
  const r = project({ config, plans: [PLAN] });
  answeredReview(r, 'spec', SPEC, 1);
  answeredReview(r, 'plan', PLAN, 1);
  const base = r.head();
  r.write('work.txt', 'done');
  r.commit('work');
  r.write(PLAN, PLAN_TEXT + '\nRevised\n');
  answeredReview(r, 'implementation', PLAN, 1, { base, verdict: 'changes-required',
    response: { rows: [{ finding: 1, decision: 'fixed' }], records: ['reopens: plan'] } });
  assert.equal(eligible(askPlan(r)), false);
  answeredReview(r, 'plan', PLAN, 2, { recheck: [] });
  const p = askPlan(r, { extraRounds: 1 });
  assert.deepEqual(codes(p), ['wrong-phase', 'cap-reached']);
  assert.equal(eligible(p), true);
  const impl = extraRounds => ask(r, 'implementation', PLAN, { base, head: r.head(), extraRounds });
  assert.deepEqual(codes(impl(0)), ['cap-reached']);
  assert.deepEqual(codes(impl(1)), []);
  assert.equal(impl(1).round, p.round);
});
