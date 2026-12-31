'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { makeRepo, reviewText, ownSkill } = require('./helpers/repo.cjs');

const scripts = path.join(__dirname, '../../skills/external-review/scripts');
const { computeState } = require(path.join(scripts, 'lib/state.cjs'));
const { reviewPath } = require(path.join(scripts, 'lib/documents.cjs'));

const CONFIG = '.superpowers.review.json';
const BRIEF = 'docs/superpowers/brief.md';
const SPEC = 'docs/superpowers/specs/2026-12-22-foo-design.md';
const PLAN = 'docs/superpowers/plans/2026-12-23-bar.md';
const PLAN_B = 'docs/superpowers/plans/2026-12-24-other.md';
const PLAN_TEXT = '# Plan\n\n**Spec:** [spec](../specs/2026-12-22-foo-design.md)\n';
const ROLES = ['author', 'reviewer'];
const as = (role) => (role === 'reviewer' ? { role, skill: ownSkill } : { role });
const ONLY_IMPLEMENTATION = { mode: { spec: 'off', plan: 'off', implementation: 'manual' } };

const P2 = { severity: 'P2', title: 'wrong' };
const RESOLVED = [{ id: '1.1', status: 'resolved' }];

const specText = (limit = '5 MiB') =>
  `# Foo\n\n**Sources:** [brief](../brief.md)\n\nThe limit is ${limit}.\n`;
const codes = (state) => state.problems.map((problem) => problem.code);
const messageOf = (state, code) => state.problems.find((problem) => problem.code === code)?.message;

// --- Fixtures ---

function project({ config = {}, plans = [] } = {}) {
  const r = makeRepo();
  r.write(CONFIG, JSON.stringify(config));
  r.write(BRIEF, 'Uploads up to 5 MiB.\n');
  r.write('other.txt', 'one\n');
  r.write(SPEC, specText());
  for (const plan of plans) r.write(plan, PLAN_TEXT);
  r.commit('documents');
  return r;
}

function review(r, phase, document, round, options = {}) {
  const file = reviewPath(phase, document, round);
  const findings = options.verdict === 'changes-required' ? [P2] : [];
  r.write(file, reviewText({ phase, round, commit: r.head(), verdict: 'approved', findings, ...options }));
  return file;
}

// Commits the review with its response, and whatever else has changed.
function answer(r, phase, document, round, options = {}) {
  const file = review(r, phase, document, round, { response: true, ...options });
  r.commit(`${phase} review ${round}`);
  return file;
}

// Git runs a program from its config through a shell, so a path is quoted for one there.
const forShell = (text) => `'${text.replaceAll("'", "'\\''")}'`;

const read = (r, file) => fs.readFileSync(path.join(r.dir, file), 'utf8');
const append = (r, file, line) => fs.appendFileSync(path.join(r.dir, file), `\n${line}\n`);

function record(r, file, line) {
  append(r, file, line);
  return r.commit(line, file);
}

function approvedDocuments(options = {}) {
  const r = project({ plans: [PLAN], ...options });
  answer(r, 'spec', SPEC, 1);
  answer(r, 'plan', PLAN, 1);
  return r;
}

function addCode(r) {
  const base = r.head();
  r.write('upload.js', 'const limit = 5;\n');
  return { r, base, head: r.commit('upload') };
}

const feature = (config = ONLY_IMPLEMENTATION) => addCode(project({ config, plans: [PLAN] }));

function clone(r) {
  const copy = makeRepo();
  for (const name of fs.readdirSync(copy.dir)) fs.rmSync(path.join(copy.dir, name), { recursive: true });
  copy.git('clone', '-q', '--no-local', r.dir, '.');
  copy.git('config', 'user.name', 'Test');
  copy.git('config', 'user.email', 'test@example.com');
  copy.git('config', 'commit.gpgsign', 'false');
  return copy;
}

// --- Requests ---

const ask = (r, phase, document, extra = {}) =>
  computeState(r.dir, { role: 'author', phase, document, ...extra });
const askSpec = (r, extra) => ask(r, 'spec', SPEC, { commit: r.head(), ...extra });
const askPlan = (r, extra) => ask(r, 'plan', PLAN, { commit: r.head(), ...extra });
const askCode = (r, base, extra) => ask(r, 'implementation', PLAN, { base, head: r.head(), ...extra });

// The same question from a process that shares nothing with earlier calls.
function fresh(r, role, phase, document, ids) {
  const args = Object.entries({ ...as(role), phase, document, ...ids }).map(([key, value]) => `--${key}=${value}`);
  const result = spawnSync(process.execPath, [path.join(scripts, 'state.cjs'), ...args, '-C', r.dir],
    { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
}

const freshSpec = (r, role) => fresh(r, role, 'spec', SPEC, { commit: r.head() });
const freshCode = (r, role, base) => fresh(r, role, 'implementation', PLAN, { base, head: r.head() });

// --- Stale reviews ---

test('stale, code commit', () => {
  const { r, base, head } = feature();
  review(r, 'implementation', PLAN, 1, { base });
  assert.equal(ask(r, 'implementation', PLAN, { base, head }).turn, 'author');
  r.write('upload.js', 'const limit = 10;\n');
  r.commit('limit', 'upload.js');
  const s = ask(r, 'implementation', PLAN, { base, head });
  assert.deepEqual(codes(s), ['review-stale']);
  assert.match(s.problems[0].message, /upload\.js/);
  assert.equal(s.turn, 'reviewer');
  assert.equal(s.round, 1);
  assert.equal(s.review.valid, false);
  assert.match(s.review.errors.join(), /upload\.js/);
  assert.equal(s.phases.implementation.used, 0);
});

test('stale, staged and unstaged edits to the reviewed document', () => {
  for (const staged of [true, false]) {
    const r = project();
    review(r, 'spec', SPEC, 1);
    r.write(SPEC, specText('10 MiB'));
    if (staged) r.git('add', SPEC);
    const s = askSpec(r);
    assert.deepEqual(codes(s), ['uncommitted-inputs']);
    assert.ok(s.problems[0].message.includes(SPEC));
    assert.equal(s.turn, 'author');
    assert.equal(s.review.valid, true);
  }
});

test('stale, spec changed while a plan review is pending, spec phase off', () => {
  const r = project({ config: { mode: { spec: 'off' } }, plans: [PLAN] });
  const commit = r.head();
  review(r, 'plan', PLAN, 1);
  r.write(SPEC, specText('10 MiB'));
  r.commit('limit', SPEC);
  const s = askPlan(r, { commit });
  assert.deepEqual(codes(s), ['review-stale']);
  assert.ok(s.problems[0].message.includes(SPEC));
});

test('not stale, unrelated commit', () => {
  const r = project();
  const commit = r.head();
  review(r, 'spec', SPEC, 1);
  r.write('other.txt', 'two\n');
  r.commit('note', 'other.txt');
  const s = askSpec(r, { commit });
  assert.deepEqual(s.problems, []);
  assert.equal(s.turn, 'author');
});

test('not stale, plan commit after spec approval', () => {
  const r = project();
  answer(r, 'spec', SPEC, 1);
  r.write(PLAN, PLAN_TEXT);
  r.commit('plan');
  const s = askPlan(r);
  assert.equal(s.phases.spec.approved, true);
  assert.deepEqual(s.problems, []);
});

test('a source or an unrelated file changes during a wait', () => {
  for (const [file, expected] of [[BRIEF, ['review-stale']], ['other.txt', []]]) {
    const r = project();
    const commit = r.head();
    review(r, 'spec', SPEC, 1);
    const before = askSpec(r, { commit });
    assert.equal(before.turn, 'author');
    assert.deepEqual(before.problems, []);
    r.write(file, 'changed\n');
    r.commit('change', file);
    const after = askSpec(r, { commit });
    assert.deepEqual(codes(after), expected);
    assert.equal(after.round, 1);
    if (expected.length > 0) assert.ok(after.problems[0].message.includes(file));
  }
});

test('a source with a title in single quotes, or with parentheses, changes during a wait', () => {
  for (const [link, file] of [["../brief.md 'Notes'", BRIEF], ['../brief(v2).md', 'docs/superpowers/brief(v2).md']]) {
    const r = project();
    r.write(file, 'one\n');
    r.write(SPEC, `# Foo\n\n**Sources:** [brief](${link})\n`);
    const commit = r.commit('link');
    review(r, 'spec', SPEC, 1);
    const before = askSpec(r, { commit });
    assert.deepEqual(before.documents.sources, [file]);
    assert.deepEqual(before.problems, []);
    r.write(file, 'two\n');
    r.commit('change', file);
    const after = askSpec(r, { commit });
    assert.deepEqual(codes(after), ['review-stale']);
    assert.ok(after.problems[0].message.includes(file));
  }
});

test('a source in a nested or a reference link changes during a wait', () => {
  const pending = (sources) => {
    const r = project();
    r.write(SPEC, `# Foo\n\n**Sources:** ${sources}\n\n[req]: ../brief.md\n`);
    const commit = r.commit('link');
    review(r, 'spec', SPEC, 1);
    r.write(BRIEF, 'Uploads up to 20 MiB.\n');
    r.commit('change', BRIEF);
    return { r, commit };
  };
  const nested = pending('[brief [part [1]]](../brief.md)');
  for (const s of [askSpec(nested.r, { commit: nested.commit }), ask(nested.r, 'spec', SPEC)]) {
    assert.deepEqual(s.documents.sources, [BRIEF]);
    assert.deepEqual(codes(s), ['review-stale']);
  }

  const { r, commit } = pending('[brief][req]');
  const named = askSpec(r, { commit });
  assert.deepEqual(codes(named), ['inputs-missing', 'review-invalid']);
  const unnamed = ask(r, 'spec', SPEC);
  assert.deepEqual(codes(unnamed), ['review-invalid']);
  for (const s of [named, unnamed]) {
    assert.ok(s.problems[0].message.includes('[brief][req]'));
    assert.equal(s.review.valid, false);
    assert.equal(s.turn, 'reviewer');
  }
  assert.deepEqual(codes(askSpec(r, { role: 'reviewer', skill: ownSkill })), ['inputs-missing']);
});

test('a link that cannot be read stops both sides', () => {
  const link = "[brief](../brief.md 'Notes)";
  const r = project({ plans: [PLAN] });
  r.write(SPEC, `# Foo\n\n**Sources:** ${link}\n`);
  r.commit('link');
  for (const role of ROLES) {
    const s = askSpec(r, as(role));
    assert.deepEqual(codes(s), ['inputs-missing']);
    assert.ok(s.problems[0].message.includes(link));
  }
  r.write(PLAN, `# Plan\n\n**Spec:** ${link}\n`);
  r.commit('plan');
  const s = ask(r, 'plan', PLAN);
  assert.deepEqual(codes(s), ['artifact-missing']);
  assert.ok(s.problems[0].message.includes(link));
});

test('commits only', () => {
  const r = project();
  const commit = r.head();
  const file = review(r, 'spec', SPEC, 1, { verdict: 'changes-required' });
  r.write(SPEC, specText('10 MiB'));
  assert.deepEqual(codes(askSpec(r, { commit })), ['uncommitted-inputs']);
  assert.deepEqual(askSpec(r, { commit, commitsOnly: true }).problems, []);

  r.write(BRIEF, 'Uploads up to 20 MiB.\n');
  r.commit('brief', BRIEF);
  assert.deepEqual(codes(askSpec(r, { commit, commitsOnly: true })), ['review-stale']);
  assert.equal(read(r, SPEC), specText('10 MiB'));
  assert.doesNotMatch(read(r, file), /author-response/);
});

// --- Records and the approved state ---

test('recorded keeps', () => {
  const r = project({ plans: [PLAN] });
  answer(r, 'spec', SPEC, 1);
  review(r, 'plan', PLAN, 1, {
    findings: [{ severity: 'P3', title: 'typo' }],
    response: { rows: [{ finding: 1, decision: 'fixed' }], records: ['keeps: spec (wording only)'] },
  });
  r.write(SPEC, `${specText()}Reworded.\n`);
  r.commit('plan review 1');
  const s = askPlan(r);
  assert.equal(s.phases.spec.approved, true);
  assert.equal(s.phases.plan.approved, true);
  assert.equal(messageOf(s, 'unrecorded-change'), undefined);
  assert.deepEqual(askSpec(r).phases.spec.approved, true);
});

test('unrecorded change to an approved spec', () => {
  const r = project();
  answer(r, 'spec', SPEC, 1);
  r.write(SPEC, specText('10 MiB'));
  r.commit('limit');
  for (const role of ROLES) {
    const s = askSpec(r, as(role));
    assert.deepEqual(codes(s), ['unrecorded-change']);
    assert.match(s.problems[0].message, /\bspec\b/);
    assert.ok(s.problems[0].message.includes(SPEC));
    assert.equal(s.phases.spec.approved, false);
  }
});

test('a record that mixes feature and document phases records nothing', () => {
  for (const line of ['keeps: spec, document (wording only)', 'reopens: spec, document']) {
    const r = project();
    const file = answer(r, 'spec', SPEC, 1);
    r.write(SPEC, specText('10 MiB'));
    append(r, file, line);
    r.commit('limit');
    const s = askSpec(r);
    assert.deepEqual(codes(s), ['unrecorded-change'], line);
    assert.equal(s.phases.spec.approved, false, line);
    assert.equal(s.phases.spec.reopened, false, line);
  }
});

test('a change after a recorded one needs its own record', () => {
  const r = project();
  const file = answer(r, 'spec', SPEC, 1);
  r.write(SPEC, specText('6 MiB'));
  append(r, file, 'keeps: spec (Alex: no new round)');
  r.commit('recorded');
  assert.equal(askSpec(r).phases.spec.approved, true);
  r.write(SPEC, specText('7 MiB'));
  r.commit('unrecorded');
  assert.deepEqual(codes(askSpec(r)), ['unrecorded-change']);
});

test('a committed approval answered later: unrecorded-change, and a keeps record restores the approval', () => {
  const r = project({ config: { maxCycles: { spec: 1 } } });
  r.write(SPEC, `${specText()}A tpyo.\n`);
  r.commit('spec with a typo');
  const file = review(r, 'spec', SPEC, 1, { findings: [{ severity: 'P3', title: 'typo' }] });
  r.commit('carry the review', file);

  r.write(SPEC, `${specText()}A typo.\n`);
  append(r, file, '<!-- author-response -->\n## Author response\n\n'
    + '| Finding | Decision | Where or why |\n|---|---|---|\n| 1 | fixed | Last line. |');
  r.commit('answer', file, SPEC);
  let s = askSpec(r);
  assert.deepEqual(codes(s).sort(), ['cap-reached', 'unrecorded-change']);
  assert.equal(s.phases.spec.approved, false);

  record(r, file, 'keeps: spec (wording only)');
  s = askSpec(r);
  assert.equal(s.phases.spec.approved, true);
  assert.deepEqual(codes(s), ['wrong-phase']);
});

test('keeps: implementation covers the documents and never the code', () => {
  const approved = () => {
    const f = feature();
    return { ...f, file: answer(f.r, 'implementation', PLAN, 1, { base: f.base }) };
  };
  const documents = approved();
  documents.r.write(SPEC, `${specText()}Reworded.\n`);
  append(documents.r, documents.file, 'keeps: implementation (wording only)');
  documents.r.commit('spec wording');
  assert.equal(askCode(documents.r, documents.base).phases.implementation.approved, true);

  const code = approved();
  code.r.write('upload.js', 'const limit = 10;\n');
  append(code.r, code.file, 'keeps: implementation (small)');
  code.r.commit('limit');
  const s = askCode(code.r, code.base);
  assert.deepEqual(codes(s), ['unrecorded-change']);
  assert.equal(s.phases.implementation.approved, false);
});

test('keeps without a reason', () => {
  for (const line of ['keeps: spec', 'keeps: spec ()']) {
    const r = project();
    const file = answer(r, 'spec', SPEC, 1);
    r.write(SPEC, specText('10 MiB'));
    append(r, file, line);
    r.commit('limit');
    const s = askSpec(r);
    assert.deepEqual(codes(s), ['unrecorded-change']);
    assert.equal(s.phases.spec.approved, false);
  }
});

test('keeps without a reason in a later response', () => {
  const { r, base } = addCode(approvedDocuments());
  review(r, 'implementation', PLAN, 1,
    { base, verdict: 'changes-required', response: { records: ['keeps: spec'] } });
  r.write(SPEC, specText('10 MiB'));
  r.commit('implementation review 1');
  const s = askSpec(r);
  assert.deepEqual(codes(s), ['unrecorded-change']);
  assert.match(s.problems[0].message, /\bspec\b/);
  assert.equal(s.phases.spec.approved, false);
});

// --- Reopening ---

function reopenedDocuments() {
  const { r, base } = addCode(approvedDocuments());
  review(r, 'implementation', PLAN, 1,
    { base, verdict: 'changes-required', response: { records: ['reopens: spec, plan'] } });
  r.write(SPEC, specText('10 MiB'));
  r.write(PLAN, `${PLAN_TEXT}\nThe limit is 10 MiB.\n`);
  r.commit('implementation review 1');
  return { r, base };
}

test('one response reopens spec and plan, reviewed in order', () => {
  const { r, base } = reopenedDocuments();
  const s = askCode(r, base);
  assert.equal(s.phases.spec.reopened, true);
  assert.equal(s.phases.spec.approved, false);
  assert.equal(s.phases.plan.reopened, true);
  assert.equal(s.phase, 'spec');
  assert.equal(s.round, 2);
  assert.deepEqual(s.problems, []);

  answer(r, 'spec', SPEC, 2, { recheck: [] });
  const second = askPlan(r);
  assert.equal(second.phases.spec.approved, true);
  assert.equal(second.phases.spec.reopened, false);
  assert.equal(second.phase, 'plan');
  assert.equal(second.round, 2);
  assert.deepEqual(second.problems, []);

  answer(r, 'plan', PLAN, 2, { recheck: [] });
  const third = askCode(r, base);
  assert.equal(third.phase, 'implementation');
  assert.equal(third.round, 2);
  assert.deepEqual(third.problems, []);
});

test('reopening found from the spec alone', () => {
  const { r } = reopenedDocuments();
  for (const role of ROLES) {
    const s = freshSpec(r, role);
    assert.deepEqual(s.problems, []);
    assert.equal(s.phases.spec.reopened, true);
    assert.equal(s.phase, 'spec');
    assert.equal(s.turn, 'reviewer');
  }
});

test('reopened phase with no rounds left', () => {
  const r = project({ config: { maxCycles: { spec: 1 } } });
  record(r, answer(r, 'spec', SPEC, 1), 'reopens: spec');
  const s = askSpec(r);
  assert.equal(s.phase, 'spec');
  assert.equal(s.round, 2);
  assert.deepEqual(codes(s), ['cap-reached']);
});

// The scripts only read, and a session may call them outside a sandbox. Git starts a monitor
// whenever it reads the index, and a hook when git diff rewrites the index for a file whose
// time has changed, as the reviewer's call of the state script does.
// A folder outside the project for programs that Git may start. It goes when the test ends,
// however it ends.
function outsideFolder(t) {
  const folder = fs.realpathSync(fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'outside-')));
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  return folder;
}

test('the state script starts neither a monitor nor a hook that the Git config names', (t) => {
  const r = project();
  const folder = outsideFolder(t);
  const marker = path.join(folder, 'ran');
  const hooks = path.join(folder, 'hooks');
  fs.mkdirSync(hooks);
  for (const program of [path.join(folder, 'monitor.sh'), path.join(hooks, 'post-index-change')]) {
    fs.writeFileSync(program, '#!/bin/sh\necho "$0" >> "$TRACE_MARKER"\n', { mode: 0o755 });
  }
  // Git compares whole seconds, so every call gives a time of its own.
  let touches = 0;
  const touch = () => {
    touches += 1;
    const time = new Date(Date.now() + 3_600_000 + touches * 10_000);
    fs.utimesSync(path.join(r.dir, SPEC), time, time);
  };
  const env = { ...process.env, TRACE_MARKER: marker };
  const ran = () => (fs.existsSync(marker) ? fs.readFileSync(marker, 'utf8') : '');

  r.git('config', 'core.hooksPath', hooks);
  touch();
  spawnSync('git', ['diff'], { cwd: r.dir, env });
  assert.match(ran(), /post-index-change/, 'the fixture is wrong: git diff did not start the hook');
  r.git('config', 'core.fsmonitor', forShell(path.join(folder, 'monitor.sh')));
  spawnSync('git', ['status'], { cwd: r.dir, env });
  assert.match(ran(), /monitor\.sh/, 'the fixture is wrong: git status did not start the monitor');
  fs.rmSync(marker);

  touch();
  const { status, stdout, stderr } = spawnSync(process.execPath,
    [path.join(scripts, 'state.cjs'), '--role', 'reviewer', '--phase', 'spec', '--document', SPEC, '--commit', r.head(),
      `--skill=${ownSkill}`],
    { cwd: r.dir, env, encoding: 'utf8' });
  assert.equal(status, 0, stderr);
  assert.equal(JSON.parse(stdout).turn, 'reviewer');
  assert.equal(ran(), '');
});

// git blame shows a file as its text converter gives it, and the Git config names that program.
test('a text converter in the Git config is not started when a record is looked up', (t) => {
  const r = project({ plans: [PLAN] });
  const folder = outsideFolder(t);
  const marker = path.join(folder, 'ran');
  const program = path.join(folder, 'convert.sh');
  fs.writeFileSync(program, '#!/bin/sh\necho ran >> "$TRACE_MARKER"\ncat "$1"\n', { mode: 0o755 });
  r.write('.gitattributes', '*.md diff=trace\n');
  r.git('config', 'diff.trace.textconv', forShell(program));
  record(r, answer(r, 'spec', SPEC, 1), 'reopens: spec');
  spawnSync('git', ['blame', 'HEAD', '--', SPEC], { cwd: r.dir, env: { ...process.env, TRACE_MARKER: marker } });
  assert.ok(fs.existsSync(marker), 'the fixture is wrong: git blame did not start the converter');
  fs.rmSync(marker);
  process.env.TRACE_MARKER = marker;
  t.after(() => { delete process.env.TRACE_MARKER; });
  const state = computeState(r.dir, { role: 'author', phase: 'spec', document: SPEC, commit: r.head() });
  assert.equal(state.phases.spec.reopened, true);
  assert.equal(fs.existsSync(marker), false, 'the state script started the converter');
});

test('reopens in the approving file itself', () => {
  const r = project();
  const file = answer(r, 'spec', SPEC, 1);
  assert.equal(askSpec(r).phases.spec.approved, true);
  record(r, file, 'reopens: spec');
  assert.equal(askSpec(r).phases.spec.reopened, true);
  assert.equal(askSpec(r).phases.spec.approved, false);
  answer(r, 'spec', SPEC, 2, { recheck: [] });
  const s = askSpec(r);
  assert.equal(s.phases.spec.reopened, false);
  assert.equal(s.phases.spec.approved, true);
});

test('an old keeps does not move the approved state back', () => {
  const r = project();
  const file = answer(r, 'spec', SPEC, 1);
  record(r, file, 'keeps: spec (checked by Alex)');
  r.write(SPEC, specText('10 MiB'));
  record(r, file, 'reopens: spec');
  r.commit('limit');
  answer(r, 'spec', SPEC, 2, { recheck: [] });
  const s = ask(r, 'spec', SPEC);
  assert.equal(s.phases.spec.approved, true);
  assert.deepEqual(codes(s), ['wrong-phase']);
});

test('an approved phase with a further review file is not approved', () => {
  const r = project();
  answer(r, 'spec', SPEC, 1);
  review(r, 'spec', SPEC, 2, { verdict: 'changes-required', recheck: [] });
  const s = askSpec(r);
  assert.equal(s.phases.spec.approved, false);
  assert.equal(s.turn, 'author');
});

test('a review does not settle the reopening recorded in its own commit', () => {
  const r = project();
  answer(r, 'spec', SPEC, 1, { response: { records: ['reopens: spec'] } });
  assert.equal(askSpec(r).phases.spec.reopened, true);
  assert.equal(askSpec(r).phases.spec.approved, false);
});

test('reopening not yet committed', () => {
  const { r, base } = addCode(approvedDocuments());
  review(r, 'implementation', PLAN, 1,
    { base, verdict: 'changes-required', response: { records: ['reopens: spec'] } });
  const s = askCode(r, base);
  assert.equal(s.phase, 'implementation');
  assert.equal(s.turn, 'author');
  assert.equal(s.phases.spec.reopened, false);
});

test("records in another plan's reviews count for the spec only", () => {
  const r = approvedDocuments({ plans: [PLAN, PLAN_B] });
  record(r, answer(r, 'plan', PLAN_B, 1), 'reopens: spec, plan');
  const s = askPlan(r);
  assert.equal(s.phases.spec.reopened, true);
  assert.equal(s.phases.plan.reopened, false);
  assert.equal(s.phases.plan.approved, true);
});

// --- Approvals that do not hold ---

test('invalid approval, committed', () => {
  const r = project();
  const file = answer(r, 'spec', SPEC, 1, { findings: [P2] });
  for (const role of ROLES) {
    const s = freshSpec(r, role);
    assert.deepEqual(codes(s), ['approval-invalid']);
    assert.ok(s.problems[0].message.includes(file));
    assert.equal(s.phases.spec.approved, false);
    assert.equal(s.phase, 'spec');
  }
});

test('approval of a reopened phase with a malformed recheck', () => {
  const r = project();
  const file = answer(r, 'spec', SPEC, 1);
  record(r, file, 'reopens: spec');
  const second = answer(r, 'spec', SPEC, 2, { recheck: [] });
  assert.equal(askSpec(r).phases.spec.approved, true);
  r.write(second, read(r, second).replace(/(<!-- recheck -->\n)(?:\|.*\n)+/, '$1| 1.99 | open: 7 | unresolved |\n'));
  r.commit('malformed');
  const s = askSpec(r);
  assert.equal(s.phases.spec.approved, false);
  assert.deepEqual(codes(s), ['approval-invalid']);
  assert.match(s.problems[0].message, /heading row and a separator row/);
});

test('committed review with an unreadable header', () => {
  const r = project();
  const file = review(r, 'spec', SPEC, 1, { response: true });
  r.write(file, read(r, file).replace('round: 1', 'round: one'));
  r.commit('review');
  const s = askSpec(r);
  assert.deepEqual(codes(s), ['approval-invalid']);
  assert.equal(s.phases.spec.approved, false);
});

test('approval that names a branch instead of a commit', () => {
  const r = project();
  r.git('branch', 'cafe');
  answer(r, 'spec', SPEC, 1, { commit: 'cafe' });
  const s = askSpec(r);
  assert.deepEqual(codes(s), ['approval-unverifiable']);
  assert.equal(s.phases.spec.approved, false);
});

test('approval of a document that the reviewed commit does not have under this name', () => {
  const r = project();
  const file = answer(r, 'spec', SPEC, 1);
  const renamed = 'docs/superpowers/specs/2026-12-22-renamed-design.md';
  const renamedReview = reviewPath('spec', renamed, 1);
  r.git('mv', SPEC, renamed);
  fs.mkdirSync(path.join(r.dir, path.dirname(renamedReview)));
  r.git('mv', file, renamedReview);
  r.write(renamed, specText('500 MiB'));
  r.commit('renamed');
  for (const role of ROLES) {
    const s = ask(r, 'spec', renamed, { ...as(role), commit: r.head() });
    assert.deepEqual(codes(s), ['approval-invalid']);
    assert.ok(s.problems[0].message.includes(renamedReview));
    assert.ok(s.problems[0].message.includes(renamed));
    assert.equal(s.phases.spec.approved, false);
  }

  record(r, renamedReview, 'reopens: spec');
  assert.deepEqual(ask(r, 'spec', renamed, { role: 'reviewer', skill: ownSkill, commit: r.head() }).problems, []);
  answer(r, 'spec', renamed, 2, { recheck: [] });
  assert.equal(ask(r, 'spec', renamed).phases.spec.approved, true);
});

test('approval committed together with the document it claims to have reviewed', () => {
  const r = makeRepo();
  r.write(CONFIG, '{}');
  r.write(BRIEF, 'Uploads up to 5 MiB.\n');
  r.commit('brief');
  r.write(SPEC, specText());
  answer(r, 'spec', SPEC, 1);
  for (const role of ROLES) {
    const s = askSpec(r, as(role));
    assert.deepEqual(codes(s), ['approval-invalid']);
    assert.ok(s.problems[0].message.includes(SPEC));
    assert.equal(s.phases.spec.approved, false);
  }
});

test('a phase that is off reports no failed approval', () => {
  const r = project({ config: { mode: { spec: 'off' } }, plans: [PLAN] });
  answer(r, 'spec', SPEC, 1, { findings: [P2] });
  assert.deepEqual(askPlan(r).problems, []);
});

// A spec approved on a branch, which is then rebased onto a change in main.
function rebasedApproval(changed, config = {}) {
  const r = makeRepo();
  r.write(CONFIG, JSON.stringify(config));
  r.write(BRIEF, 'Uploads up to 5 MiB.\n');
  r.write('other.txt', 'one\n');
  r.commit('brief');
  r.git('checkout', '-q', '-b', 'topic');
  r.write(SPEC, specText());
  r.commit('spec');
  const file = answer(r, 'spec', SPEC, 1);
  r.git('checkout', '-q', 'main');
  r.write(changed, 'Uploads up to 10 MiB.\n');
  r.commit('changed on main');
  r.git('checkout', '-q', 'topic');
  r.git('rebase', '-q', 'main');
  return { r, file };
}

test('approval after a rebase onto a changed source', () => {
  const s = askSpec(rebasedApproval(BRIEF).r);
  assert.deepEqual(codes(s), ['approval-invalid']);
  assert.ok(s.problems[0].message.includes(BRIEF));
  assert.equal(s.phases.spec.approved, false);
});

test('approval after a rebase onto an unrelated edit', () => {
  const { r } = rebasedApproval('other.txt');
  r.write(PLAN, PLAN_TEXT);
  r.commit('plan');
  const s = askPlan(r);
  assert.equal(s.phases.spec.approved, true);
  assert.deepEqual(s.problems, []);
});

test('approval in a fresh clone after a rebase', () => {
  const copy = clone(rebasedApproval('other.txt').r);
  for (const role of ROLES) {
    const s = freshSpec(copy, role);
    assert.deepEqual(codes(s), ['approval-unverifiable']);
    assert.equal(s.phases.spec.approved, false);
  }
});

test('new round after a failed approval', () => {
  const unverifiable = rebasedApproval('other.txt');
  const invalid = rebasedApproval(BRIEF);
  for (const [r, file] of [[clone(unverifiable.r), unverifiable.file], [invalid.r, invalid.file]]) {
    record(r, file, 'reopens: spec');
    const s = freshSpec(r, 'reviewer');
    assert.deepEqual(s.problems, []);
    assert.equal(s.phases.spec.reopened, true);
    assert.equal(s.round, 2);
    assert.equal(s.turn, 'reviewer');
    answer(r, 'spec', SPEC, 2, { recheck: [] });
    assert.equal(freshSpec(r, 'author').phases.spec.approved, true);
  }
});

test('new round, cap still holds', () => {
  const { r, file } = rebasedApproval(BRIEF, { maxCycles: { spec: 1 } });
  record(r, file, 'reopens: spec');
  assert.deepEqual(codes(askSpec(r)), ['cap-reached']);
});

test('earlier response edited locally', () => {
  const edits = {
    unstaged: (r, file, text) => r.write(file, text),
    staged: (r, file, text) => {
      r.write(file, text);
      r.git('add', file);
    },
    'staged, working copy restored': (r, file, text) => {
      const committed = read(r, file);
      r.write(file, text);
      r.git('add', file);
      r.write(file, committed);
    },
  };
  for (const [name, edit] of Object.entries(edits)) {
    const r = project();
    const file = answer(r, 'spec', SPEC, 1, {
      verdict: 'changes-required', response: { rows: [{ finding: 1, decision: 'rejected' }] },
    });
    edit(r, file, read(r, file).replace('| rejected |', '| fixed |'));
    const status = r.git('status', '--short');
    const diff = () => r.git('diff') + r.git('diff', '--cached');
    const before = diff();
    assert.notEqual(before, '');
    for (const role of ROLES) {
      const s = askSpec(r, as(role));
      assert.deepEqual(codes(s), ['earlier-review-dirty'], name);
      assert.ok(s.problems[0].message.includes(file));
    }
    assert.equal(r.git('status', '--short'), status);
    assert.equal(diff(), before);
  }
});

// --- The implementation range ---

test('wrong base', () => {
  const { r, base } = feature();
  review(r, 'implementation', PLAN, 1, { base: r.git('rev-parse', `${base}~1`) });
  assert.deepEqual(codes(askCode(r, base)), ['review-invalid']);
});

test('range: empty, unrelated, later base with a matching header', () => {
  const { r, base, head } = feature();
  for (const role of ROLES) assert.deepEqual(codes(askCode(r, head, as(role))), ['range-empty']);
  assert.deepEqual(codes(ask(r, 'implementation', PLAN, { base: head, head: base })), ['range-empty']);
  assert.deepEqual(codes(askCode(r, '0123abc')), ['base-unrelated']);

  r.git('checkout', '-q', '-b', 'side', base);
  r.write('side.js', '1\n');
  const side = r.commit('side');
  r.git('checkout', '-q', 'main');
  for (const role of ROLES) assert.deepEqual(codes(askCode(r, side, as(role))), ['base-unrelated']);

  r.write('upload.js', 'const limit = 6;\n');
  answer(r, 'implementation', PLAN, 1, { base, commit: head, verdict: 'changes-required' });
  review(r, 'implementation', PLAN, 2, { base: head, recheck: RESOLVED });
  const s = askCode(r, head);
  assert.deepEqual(codes(s), ['base-changed']);
  assert.ok(s.problems[0].message.includes(base));
});

test('pending review of a shortened range, with and without the range in the request', () => {
  const { r, base, head } = feature();
  review(r, 'implementation', PLAN, 1, { base, verdict: 'changes-required', response: true });
  r.write('upload.js', 'const limit = 6;\n');
  r.commit('implementation review 1');
  const file = review(r, 'implementation', PLAN, 2, { base: head, recheck: RESOLVED });
  const both = () => [askCode(r, base), ask(r, 'implementation', PLAN)];
  for (const s of both()) {
    assert.deepEqual(codes(s), ['review-invalid']);
    assert.match(s.review.errors.join(), new RegExp(`base ${head} is not the expected base ${base}`));
    assert.equal(s.review.replaceable, true);
    assert.equal(s.turn, 'reviewer');
    assert.equal(s.round, 2);
  }
  r.write(file, read(r, file).replace(`base: ${head}`, `base: ${base}`));
  for (const s of both()) {
    assert.deepEqual(s.problems, []);
    assert.equal(s.turn, 'author');
  }
});

// A feature whose first review names a range that covers nothing of it.
function uselessRange(kind) {
  const { r, base, head } = feature();
  if (kind === 'empty') return { r, base, named: head, why: /range \w+\.\.\w+ is empty/ };
  r.git('checkout', '-q', '-b', 'side', base);
  r.write('side.js', '1\n');
  const named = r.commit('side');
  r.git('checkout', '-q', 'main');
  return { r, base, named, why: /base \w+ is not an ancestor of its commit/ };
}

for (const kind of ['empty', 'unrelated']) {
  test(`first review with an ${kind} range, pending, request without the range`, () => {
    const { r, base, named, why } = uselessRange(kind);
    const file = review(r, 'implementation', PLAN, 1, { base: named });
    const s = ask(r, 'implementation', PLAN);
    assert.deepEqual(codes(s), ['review-invalid']);
    assert.match(s.problems[0].message, why);
    assert.equal(s.turn, 'reviewer');
    assert.equal(s.round, 1);
    assert.equal(s.review.replaceable, true);
    assert.equal(s.phases.implementation.used, 0);
    r.write(file, read(r, file).replace(`base: ${named}`, `base: ${base}`));
    const corrected = ask(r, 'implementation', PLAN);
    assert.deepEqual(corrected.problems, []);
    assert.equal(corrected.turn, 'author');
  });

  test(`first review with an ${kind} range, approved and committed`, () => {
    const { r, named, why } = uselessRange(kind);
    answer(r, 'implementation', PLAN, 1, { base: named });
    const s = ask(r, 'implementation', PLAN);
    assert.equal(s.phases.implementation.approved, false);
    assert.deepEqual(codes(s), ['approval-invalid', 'base-changed']);
    for (const { message } of s.problems) assert.match(message, why);
  });

  test(`first review with an ${kind} range, committed: no base until a record names one`, () => {
    for (const verdict of ['approved', 'changes-required']) {
      const { r, base, named, why } = uselessRange(kind);
      const recheck = verdict === 'approved' ? [] : RESOLVED;
      const first = answer(r, 'implementation', PLAN, 1, { base: named, verdict });
      const stopped = (s) => {
        const problem = messageOf(s, 'base-changed');
        assert.ok(problem?.includes(first), codes(s).join());
        assert.match(problem, why);
        assert.match(problem, /reopens: implementation \(new base <id>\)/);
        assert.equal(s.phases.implementation.approved, false);
      };
      const stopsBoth = () => {
        stopped(ask(r, 'implementation', PLAN));
        for (const role of ROLES) for (const asked of [base, named]) stopped(askCode(r, asked, as(role)));
      };
      stopsBoth();

      r.write('more.js', '1\n');
      r.commit('more');
      const second = review(r, 'implementation', PLAN, 2, { base: r.git('rev-parse', 'HEAD~2'), recheck });
      for (const wrong of [named, base]) {
        r.write(second, read(r, second).replace(/^base: .*$/m, `base: ${wrong}`));
        stopsBoth();
        const pending = ask(r, 'implementation', PLAN);
        assert.equal(pending.review.valid, false);
        assert.equal(pending.turn, 'reviewer');
      }

      record(r, first, `reopens: implementation (new base ${base})`);
      const settled = ask(r, 'implementation', PLAN);
      assert.deepEqual(settled.problems, []);
      assert.equal(settled.turn, 'author');
      assert.deepEqual(codes(askCode(r, named, { role: 'reviewer', skill: ownSkill })), ['base-changed']);
    }
  });
}

test('a later review does not approve what an empty first range left out', () => {
  const { r, base, named: head } = uselessRange('empty');
  const first = answer(r, 'implementation', PLAN, 1, { base: head });
  r.write('more.js', '1\n');
  r.commit('more');
  answer(r, 'implementation', PLAN, 2, { base: head, recheck: [] });
  for (const s of [ask(r, 'implementation', PLAN), askCode(r, head), askCode(r, base)]) {
    assert.equal(s.phases.implementation.approved, false);
    assert.deepEqual(codes(s), ['approval-invalid', 'base-changed']);
    for (const { message } of s.problems) assert.ok(message.includes(first));
  }

  record(r, first, `reopens: implementation (new base ${base})`);
  assert.deepEqual(askCode(r, base).problems, []);
  answer(r, 'implementation', PLAN, 3, { base, recheck: [] });
  assert.equal(ask(r, 'implementation', PLAN).phases.implementation.approved, true);
});

function shortenedApproval() {
  const { r, base, head } = feature();
  review(r, 'implementation', PLAN, 1, { base, verdict: 'changes-required', response: true });
  r.write('upload.js', 'const limit = 6;\n');
  const fix = r.commit('implementation review 1');
  const file = answer(r, 'implementation', PLAN, 2, { base: head, recheck: RESOLVED });
  return { r, base, fix, file };
}

test('shortened approval, committed', () => {
  const { r, base } = shortenedApproval();
  const s = freshCode(r, 'author', base);
  assert.deepEqual(codes(s), ['approval-invalid']);
  assert.equal(s.phases.implementation.approved, false);
});

test('ordinary reopening keeps the base', () => {
  const { r, base, fix, file } = shortenedApproval();
  record(r, file, 'reopens: implementation');
  for (const role of ROLES) {
    assert.deepEqual(codes(askCode(r, base, as(role))), []);
    assert.deepEqual(codes(askCode(r, fix, as(role))), ['base-changed']);
  }
});

test('a new base recorded while the old one still holds is not taken', () => {
  const { r, base, fix, file } = shortenedApproval();
  record(r, file, `reopens: implementation (new base ${fix})`);
  for (const role of ROLES) {
    assert.deepEqual(codes(askCode(r, base, as(role))), []);
    assert.deepEqual(codes(askCode(r, fix, as(role))), ['base-changed']);
  }
  r.write('upload.js', 'const limit = 7;\n');
  r.commit('more');
  answer(r, 'implementation', PLAN, 3, { base: fix, recheck: [] });
  const s = askCode(r, base);
  assert.deepEqual(codes(s), ['approval-invalid']);
  assert.equal(s.phases.implementation.approved, false);
});

// The documents and the feature branch are moved onto an edited main. `old` is
// the base of round 1, `base` the new merge base, `later` a commit after it.
function rewrittenBranch() {
  const r = makeRepo();
  r.write('other.txt', 'one\n');
  r.write(CONFIG, JSON.stringify(ONLY_IMPLEMENTATION));
  r.commit('start');
  r.git('checkout', '-q', '-b', 'docs');
  r.write(BRIEF, 'Uploads up to 5 MiB.\n');
  r.write(SPEC, specText());
  r.write(PLAN, PLAN_TEXT);
  const old = r.commit('documents');
  r.git('checkout', '-q', '-b', 'feature');
  addCode(r);
  const file = review(r, 'implementation', PLAN, 1,
    { base: old, verdict: 'changes-required', response: true });
  r.write('upload.js', 'const limit = 6;\n');
  r.commit('implementation review 1');
  r.git('checkout', '-q', 'main');
  r.write('other.txt', 'two\n');
  r.commit('edited');
  r.git('checkout', '-q', 'docs');
  r.git('rebase', '-q', 'main');
  r.git('rebase', '-q', '--onto', 'docs', old, 'feature');
  const base = r.git('merge-base', 'docs', 'feature');
  return { r, file, old, base, later: r.git('rev-parse', 'HEAD~1') };
}

test('rewritten branch, old base still readable', () => {
  const { r, old, base } = rewrittenBranch();
  for (const role of ROLES) {
    for (const asked of [old, base]) {
      const s = askCode(r, asked, as(role));
      assert.deepEqual(codes(s), ['base-changed']);
      assert.match(s.problems[0].message, /branch was rewritten/);
    }
  }
});

test('rewritten branch, after the record', () => {
  const { r, file, old, base, later } = rewrittenBranch();
  record(r, file, `reopens: implementation (new base ${base.slice(0, 10)})`);
  for (const [repo, forOld] of [[r, 'base-changed'], [clone(r), 'commit-missing']]) {
    const s = freshCode(repo, 'reviewer', base);
    assert.deepEqual(s.problems, []);
    assert.equal(s.round, 2);
    assert.equal(s.turn, 'reviewer');
    assert.deepEqual(codes(freshCode(repo, 'reviewer', later)), ['base-changed']);
    assert.deepEqual(codes(freshCode(repo, 'reviewer', old)), [forOld]);
  }
});

test('pending review after the record, request without the range', () => {
  const { r, file, old, base, later } = rewrittenBranch();
  record(r, file, `reopens: implementation (new base ${base.slice(0, 10)})`);
  for (const [named, expected] of [[base, []], [later, ['review-invalid']], [old, ['review-invalid']]]) {
    review(r, 'implementation', PLAN, 2, { base: named, recheck: RESOLVED });
    assert.deepEqual(codes(ask(r, 'implementation', PLAN)), expected);
  }
});

test('new base recorded in a fresh clone', () => {
  const { r, file, base, later } = rewrittenBranch();
  const copy = clone(r);
  for (const role of ROLES) assert.deepEqual(codes(askCode(copy, base, as(role))), ['base-changed']);
  record(copy, file, `reopens: implementation (new base ${base})`);
  assert.deepEqual(codes(freshCode(copy, 'reviewer', base)), []);
  assert.deepEqual(codes(freshCode(copy, 'reviewer', later)), ['base-changed']);
  answer(copy, 'implementation', PLAN, 2, { base, verdict: 'changes-required', recheck: RESOLVED });
  assert.deepEqual(codes(freshCode(copy, 'reviewer', base)), []);
  assert.deepEqual(codes(freshCode(copy, 'reviewer', later)), ['base-changed']);
});

test('the newest record names the base, wherever it stands in the file', () => {
  const { r, file } = rewrittenBranch();
  r.git('branch', 'side', 'main');
  r.git('checkout', '-q', 'side');
  r.write('side.js', '1\n');
  const mistaken = r.commit('side');
  r.git('checkout', '-q', 'feature');
  const line = (base) => `reopens: implementation (new base ${base})`;
  record(r, file, line(mistaken));
  assert.deepEqual(codes(askCode(r, mistaken)), ['base-changed']);
  r.write('upload.js', 'const limit = 7;\n');
  const base = r.commit('more');
  r.write(file, read(r, file).replace(line(mistaken), `${line(base)}\n${line(mistaken)}`));
  r.write('upload.js', 'const limit = 8;\n');
  r.commit('corrected');
  assert.deepEqual(askCode(r, base).problems, []);
  assert.deepEqual(codes(askCode(r, mistaken)), ['base-changed']);
});

test('only the exact form of the record names a new base', () => {
  for (const line of ['reopens: implementation (the new base BASE)', 'reopens: implementation (new base BASE) as Alex said',
    'reopens: plan, implementation (new base BASE)']) {
    const { r, file, base } = rewrittenBranch();
    record(r, file, line.replace('BASE', base));
    assert.deepEqual(codes(askCode(r, base)), ['base-changed'], line);
  }
});

test('approval with a base other than the recorded one', () => {
  const { r, file, base, later } = rewrittenBranch();
  record(r, file, `reopens: implementation (new base ${base})`);
  answer(r, 'implementation', PLAN, 2, { base: later, recheck: RESOLVED });
  const s = askCode(r, base);
  assert.deepEqual(codes(s), ['approval-invalid']);
  assert.equal(s.phases.implementation.approved, false);
});

// Two commits after the documents: `first` adds a.js, `second` b.js. The base of
// a review of first..second leaves a.js out.
function twoCommits() {
  const r = project({ config: ONLY_IMPLEMENTATION, plans: [PLAN] });
  const documents = r.head();
  r.write('a.js', '1\n');
  const first = r.commit('a');
  r.write('b.js', '1\n');
  return { r, documents, first, second: r.commit('b') };
}

// One commit in place of all that follow `onto`, with the same files. What is
// not committed stays as it is.
function squash(r, onto) {
  r.git('reset', '-q', '--soft', onto);
  r.git('commit', '-q', '-m', 'squashed');
}

const REWRITTEN = /the branch was rewritten: the base \w+, given in \S+, is no longer an ancestor of HEAD/;

function assertRewritten(s, expected) {
  assert.deepEqual(codes(s), expected);
  assert.match(messageOf(s, 'base-changed'), REWRITTEN);
  assert.equal(s.phases.implementation.approved, false);
  assert.equal(s.turn, 'reviewer');
}

test('squash that takes the base of a pending first review out of the branch', () => {
  const { r, documents, first, second } = twoCommits();
  const file = review(r, 'implementation', PLAN, 1, { base: first });
  const requests = [{ base: first, head: second }, {}];
  for (const range of requests) assert.deepEqual(ask(r, 'implementation', PLAN, range).problems, []);

  squash(r, documents);
  for (const range of requests) {
    const s = ask(r, 'implementation', PLAN, range);
    assertRewritten(s, ['base-changed', 'review-invalid']);
    assert.ok(messageOf(s, 'base-changed').includes(file));
    assert.equal(s.review.valid, false);
    assert.equal(s.review.replaceable, true);
    assert.equal(s.phases.implementation.used, 0);
  }
  for (const role of ROLES) assert.match(messageOf(askCode(r, first, as(role)), 'base-changed'), REWRITTEN);

  // No review has fixed a base, so the round is asked for again without a record.
  const again = askCode(r, documents, { role: 'reviewer', skill: ownSkill });
  assert.deepEqual(again.problems, []);
  assert.equal(again.round, 1);
  assert.equal(again.turn, 'reviewer');
  assert.deepEqual(codes(askCode(r, documents)), ['review-invalid']);
  review(r, 'implementation', PLAN, 1, { base: documents });
  assert.deepEqual(ask(r, 'implementation', PLAN).problems, []);
});

test('squash that takes the base of a committed approval out of the branch', () => {
  // The review is committed after the squash, or before it.
  for (const late of [true, false]) {
    const { r, documents, first, second } = twoCommits();
    const file = review(r, 'implementation', PLAN, 1, { base: first, response: true });
    if (late) squash(r, documents);
    r.commit('implementation review 1');
    if (!late) {
      assert.equal(ask(r, 'implementation', PLAN).phases.implementation.approved, true);
      r.git('reset', '-q', '--soft', documents);
      r.git('reset', '-q', '--', file);
      r.git('commit', '-q', '-m', 'squashed');
      r.commit('implementation review 1');
    }
    const requests = [{ base: first, head: second }, {}, { base: documents, head: r.head() }];
    for (const range of requests) {
      assertRewritten(ask(r, 'implementation', PLAN, range), ['approval-invalid', 'base-changed']);
    }
    for (const base of [first, documents]) {
      assertRewritten(askCode(r, base, { role: 'reviewer', skill: ownSkill }), ['approval-invalid', 'base-changed']);
    }

    record(r, file, `reopens: implementation (new base ${documents})`);
    for (const role of ROLES) assert.deepEqual(askCode(r, documents, as(role)).problems, []);
    answer(r, 'implementation', PLAN, 2, { base: documents, recheck: [] });
    assert.equal(ask(r, 'implementation', PLAN).phases.implementation.approved, true);
  }
});

test('squash that takes the fixed base out while a later review is pending', () => {
  const { r, documents, first } = twoCommits();
  const file = answer(r, 'implementation', PLAN, 1, { base: first, verdict: 'changes-required' });
  const head = r.head();
  const second = review(r, 'implementation', PLAN, 2, { base: first, recheck: RESOLVED });
  assert.deepEqual(ask(r, 'implementation', PLAN).problems, []);
  squash(r, documents);
  for (const range of [{ base: first, head }, {}]) {
    const s = ask(r, 'implementation', PLAN, range);
    assertRewritten(s, ['base-changed', 'review-invalid']);
    assert.equal(s.review.valid, false);
  }

  // The right base in the review does not settle it, only the record does.
  r.write(second, read(r, second).replace(/^base: .*$/m, `base: ${documents}`));
  for (const range of [{ base: documents, head }, {}]) {
    const s = ask(r, 'implementation', PLAN, range);
    assertRewritten(s, ['base-changed', 'review-invalid']);
    assert.equal(s.review.valid, false);
  }
  record(r, file, `reopens: implementation (new base ${documents})`);
  assert.deepEqual(ask(r, 'implementation', PLAN).problems, []);
});

test('the base stays in the branch: later review files, and a rewrite after the base', () => {
  const changes = {
    'only review files change': (r) => {
      r.write(reviewPath('spec', SPEC, 1), reviewText({ phase: 'spec', round: 1, commit: r.head(), verdict: 'approved', response: true }));
      r.commit('spec review', reviewPath('spec', SPEC, 1));
    },
    'the reviewed commit is rewritten, its files are not': (r, base) => squash(r, base),
  };
  for (const [name, change] of Object.entries(changes)) {
    const { r, documents, second } = twoCommits();
    const file = review(r, 'implementation', PLAN, 1, { base: documents });
    change(r, documents);
    for (const range of [{ base: documents, head: second }, {}]) {
      const s = ask(r, 'implementation', PLAN, range);
      assert.deepEqual(s.problems, [], name);
      assert.equal(s.review.valid, true);
      assert.equal(s.turn, 'author');
    }
    append(r, file, '<!-- author-response -->\nNothing to answer.');
    r.commit('implementation review 1');
    const s = ask(r, 'implementation', PLAN);
    assert.equal(s.phases.implementation.approved, true, name);
    assert.deepEqual(codes(s), ['wrong-phase']);
  }
});

// --- The request ---

test('reviewer: not HEAD, unknown commit, no commit', () => {
  const r = project();
  const reviewer = (commit) => codes(askSpec(r, { role: 'reviewer', skill: ownSkill, commit }));
  assert.deepEqual(reviewer('HEAD~1'), ['not-head']);
  assert.deepEqual(reviewer('0123abc'), ['commit-missing']);
  assert.deepEqual(reviewer(undefined), ['commit-missing']);
  assert.deepEqual(reviewer('HEAD'), []);
  r.write(SPEC, specText('10 MiB'));
  assert.deepEqual(reviewer('HEAD~1'), ['not-head'], 'only the first failure');
});

test('reviewer on a branch that touches neither document', () => {
  const r = project({ config: ONLY_IMPLEMENTATION, plans: [PLAN] });
  r.git('checkout', '-q', '-b', 'feature');
  const { base } = addCode(r);
  const s = askCode(r, base, { role: 'reviewer', skill: ownSkill });
  assert.deepEqual(s.problems, []);
  assert.equal(s.documents.spec, SPEC);
});

test('head lacks the plan or the spec', () => {
  for (const file of [PLAN, SPEC]) {
    for (const options of [['--cached'], []]) {
      const { r, base } = feature();
      r.git('rm', '-q', ...options, file);
      r.git('commit', '-q', '-m', 'removed');
      for (const role of ROLES) {
        const s = askCode(r, base, as(role));
        assert.deepEqual(codes(s), ['inputs-missing']);
        assert.ok(s.problems[0].message.includes(file));
      }
    }
  }
});

test('author, inputs missing before a round is asked for', () => {
  const r = project();
  r.git('rm', '-q', '--cached', BRIEF);
  r.git('commit', '-q', '-m', 'no brief');
  assert.deepEqual(codes(askSpec(r)), ['inputs-missing']);
  review(r, 'spec', SPEC, 1, { findings: [P2] });
  assert.deepEqual(codes(askSpec(r)).sort(), ['inputs-missing', 'review-invalid']);
  assert.deepEqual(codes(askSpec(project(), { commit: '0123abc' })), ['inputs-missing']);
});

test('plan off, implementation manual, from a linked worktree', () => {
  const r = project({ config: ONLY_IMPLEMENTATION, plans: [PLAN] });
  const { r: other, base } = addCode(r.addWorktree('feature'));
  const s = askCode(other, base);
  assert.equal(s.documents.inHead.plan, true);
  assert.equal(s.phases.plan.used, 0);
  assert.equal(s.phase, 'implementation');
  assert.deepEqual(s.problems, []);
});

test('reviewer, uncommitted artifact', () => {
  for (const file of [SPEC, BRIEF]) {
    const r = project();
    r.write(file, `${read(r, file)}More.\n`);
    const s = askSpec(r, { role: 'reviewer', skill: ownSkill });
    assert.deepEqual(codes(s), ['uncommitted-artifact']);
    assert.ok(s.problems[0].message.includes(file));
    const committed = askSpec(r, { role: 'reviewer', skill: ownSkill, commitsOnly: true });
    assert.deepEqual(codes(committed), ['uncommitted-artifact']);
  }
});

test('wrong phase', () => {
  const r = project({ plans: [PLAN] });
  answer(r, 'spec', SPEC, 1);
  for (const role of ROLES) {
    const s = askSpec(r, as(role));
    assert.deepEqual(codes(s), ['wrong-phase']);
    assert.match(s.problems[0].message, /\bplan\b/);
  }
  answer(r, 'plan', PLAN, 1);
  const { base } = addCode(r);
  answer(r, 'implementation', PLAN, 1, { base });
  for (const role of ROLES) {
    const s = askCode(r, base, as(role));
    assert.deepEqual(codes(s), ['wrong-phase']);
    assert.match(s.problems[0].message, /no phase is due/);
  }
});

test('wrong phase: off, and not yet due', () => {
  const off = project({ config: { mode: { spec: 'off' } }, plans: [PLAN] });
  for (const role of ROLES) assert.deepEqual(codes(askSpec(off, as(role))), ['wrong-phase']);
  const early = project({ plans: [PLAN] });
  assert.deepEqual(codes(askPlan(early, { role: 'reviewer', skill: ownSkill })), ['wrong-phase']);
  assert.deepEqual(codes(askPlan(early)), []);
});

// --- Retrying a review ---

const BROKEN = {
  'malformed file': (r) => r.write(reviewPath('spec', SPEC, 1), 'Looks good.\n'),
  'well-formed file for an older commit': (r) =>
    review(r, 'spec', SPEC, 1, { commit: r.git('rev-parse', '--short=7', 'HEAD~1') }),
  'unclosed fence': (r) => append(r, review(r, 'spec', SPEC, 1), '```js\nconst open = 1;'),
};

test('retry: an invalid file may be replaced', () => {
  for (const [name, breakIt] of Object.entries(BROKEN)) {
    const r = project();
    breakIt(r);
    const reviewer = askSpec(r, { role: 'reviewer', skill: ownSkill });
    assert.equal(reviewer.review.replaceable, true, name);
    assert.equal(reviewer.turn, 'reviewer');
    assert.equal(reviewer.round, 1);
    assert.deepEqual(reviewer.problems, []);
    assert.notDeepEqual(reviewer.review.errors, []);

    const author = askSpec(r);
    assert.deepEqual(codes(author), ['review-invalid']);
    if (name === 'unclosed fence') assert.match(author.problems[0].message, /opened in line \d+/);

    review(r, 'spec', SPEC, 1);
    const after = askSpec(r);
    assert.equal(after.turn, 'author');
    assert.equal(after.review.valid, true);
    assert.equal(after.phases.spec.used, 1);
    assert.deepEqual(after.problems, []);
  }
});

test('retry refused: valid, committed, or answered', () => {
  const refused = {
    valid: (r) => review(r, 'spec', SPEC, 1),
    committed: (r) => {
      review(r, 'spec', SPEC, 1, { findings: [P2] });
      r.commit('invalid review');
    },
    'answered, not committed': (r) => review(r, 'spec', SPEC, 1, { findings: [P2], response: true }),
    'answered below an unclosed fence': (r) =>
      append(r, review(r, 'spec', SPEC, 1), '```js\nopen\n\n<!-- author-response -->\nNothing to answer.'),
    'answered below an unclosed fence, with a code block in the response': (r) =>
      append(r, review(r, 'spec', SPEC, 1),
        '```js\nopen\n\n<!-- author-response -->\nFixed:\n\n```\nlimit = 6\n```\n\nDone.'),
    'answered below two unclosed fences': (r) =>
      append(r, review(r, 'spec', SPEC, 1),
        '```js\nopen\n\n~~~\nopen too\n\n<!-- author-response -->\nFixed:\n\n```\nlimit = 6\n'),
  };
  for (const [name, make] of Object.entries(refused)) {
    const r = project();
    make(r);
    const s = askSpec(r, { role: 'reviewer', skill: ownSkill });
    assert.deepEqual(codes(s), ['author-turn'], name);
    assert.equal(s.review.replaceable, false);
    assert.equal(s.turn, 'author');
  }
});

// --- Config edits at the handoff ---

test('handoff: the switch is edited, then committed or reverted', () => {
  for (const enabled of [false, true]) {
    const config = (value) => JSON.stringify({ enabled: value, ...ONLY_IMPLEMENTATION });
    const clean = { tracked: true, staged: false, unstaged: false };
    const edited = () => {
      const r = project({ config: JSON.parse(config(enabled)), plans: [PLAN] });
      r.write(CONFIG, config(!enabled));
      assert.deepEqual(askPlan(r).config.edits, { ...clean, unstaged: true });
      return r;
    };
    const committed = edited();
    committed.commit('switch', CONFIG);
    assert.deepEqual(askPlan(committed).config.edits, clean);
    assert.equal(askPlan(committed).documents.commitBeforeExecution, !enabled);

    const reverted = edited();
    reverted.git('checkout', '-q', '--', CONFIG);
    assert.deepEqual(askPlan(reverted).config.edits, clean);
    assert.equal(askPlan(reverted).documents.commitBeforeExecution, enabled);
  }
});

test('handoff: staged deletion, untracked config', () => {
  const deleted = project({ plans: [PLAN] });
  deleted.git('rm', '-q', '--cached', CONFIG);
  const { edits } = askPlan(deleted).config;
  assert.equal(edits.tracked, true);
  assert.equal(edits.staged, true);

  const r = makeRepo();
  r.write(SPEC, '# Foo\n');
  r.commit('spec');
  r.write(CONFIG, '{}');
  assert.deepEqual(askSpec(r).config.edits, { tracked: false, staged: false, unstaged: false });
});
