'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { checkForPath, makeRepo, reviewText, ownSkill, runTool, SKILL_DIR } = require('./helpers/repo.cjs');
const { fingerprint, scriptsInPlace } = require('../../skills/external-review/scripts/lib/fingerprint.cjs');
const { reviewPath } = require('../../skills/external-review/scripts/lib/documents.cjs');

const UNREADABLE = 'the skill folder cannot be read: ';
const FILES = { 'SKILL.md': '# Skill\n', 'author.md': 'one\ntwo\n', 'scripts/lib/state.cjs': 'code\n' };

function tempFolder(t) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'skill-fingerprint-')));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function folder(t, files) {
  const dir = tempFolder(t);
  for (const [name, text] of Object.entries(files)) {
    const file = path.join(dir, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
  }
  return dir;
}

const valueOf = (t, files) => fingerprint(folder(t, files));

// --- The hash ---

test('same content twice', (t) => {
  const value = valueOf(t, FILES);
  assert.match(value, /^[0-9a-f]{12}$/);
  assert.equal(valueOf(t, FILES), value);
});

test('any difference in a file gives another value', (t) => {
  const { 'author.md': author, ...others } = FILES;
  const variants = {
    'a changed byte': { ...FILES, 'author.md': 'one\ntwO\n' },
    'a renamed file': { ...others, 'writer.md': author },
    'an added file': { ...FILES, 'notes.md': '' },
    'a file moved into a subfolder': { ...others, 'scripts/author.md': author },
    'other line endings': Object.fromEntries(
      Object.entries(FILES).map(([name, text]) => [name, text.replaceAll('\n', '\r\n')])),
  };
  const value = valueOf(t, FILES);
  for (const [name, files] of Object.entries(variants)) assert.notEqual(valueOf(t, files), value, name);
});

test('the order of listing does not count', (t) => {
  const dir = folder(t, FILES);
  const value = fingerprint(dir);
  const { readdirSync } = fs;
  const mock = t.mock.method(fs, 'readdirSync', (...args) => readdirSync(...args).reverse());
  assert.equal(fingerprint(dir), value);
  assert.ok(mock.mock.callCount() > 0);
});

test('path and content cannot be confused', (t) => {
  assert.notEqual(valueOf(t, { a: 'bc' }), valueOf(t, { ab: 'c' }));
});

test('files of the operating system do not count', (t) => {
  const added = { '.DS_Store': 'x', 'scripts/Thumbs.db': 'x', 'desktop.ini': 'x' };
  assert.equal(valueOf(t, { ...FILES, ...added }), valueOf(t, FILES));
});

test('a link that leads nowhere', (t) => {
  const dir = folder(t, FILES);
  const link = path.join(dir, 'scripts/lost.md');
  fs.symlinkSync('nowhere', link);
  assert.throws(() => fingerprint(dir), (error) => {
    assert.ok(error.message.startsWith(UNREADABLE), error.message);
    assert.ok(error.message.includes(link), error.message);
    assert.ok(error.message.includes('ENOENT'), error.message);
    return true;
  });
});

const isRoot = process.getuid?.() === 0;

test('a file that may not be read', { skip: isRoot && 'root can read every file' }, (t) => {
  const dir = folder(t, FILES);
  const file = path.join(dir, 'author.md');
  fs.chmodSync(file, 0o000);
  assert.throws(() => fingerprint(dir), (error) => {
    assert.ok(error.message.startsWith(UNREADABLE), error.message);
    assert.ok(error.message.includes(file), error.message);
    return true;
  });
});

// --- Two installed copies ---

const SPEC = 'docs/superpowers/specs/2026-12-23-foo-design.md';
const PLAN = 'docs/superpowers/plans/2026-12-23-foo.md';

function installedCopy(t) {
  const dir = path.join(tempFolder(t), 'external-review');
  fs.cpSync(SKILL_DIR, dir, { recursive: true });
  return dir;
}

function project() {
  const r = makeRepo();
  r.write('.superpowers.review.json', '{}');
  r.write(SPEC, '# Foo\n');
  r.commit('documents');
  return r;
}

const runCopy = (copy, r, role, ...options) => execFileSync(process.execPath, [
  path.join(copy, 'scripts/state.cjs'), '--role', role, '--phase', 'spec', '--document', SPEC,
  '--commit', r.head(), ...options, '-C', r.dir,
], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

const stateOf = (...args) => JSON.parse(runCopy(...args));

function assertFails(call, ...parts) {
  assert.throws(call, ({ status, stdout, stderr }) => {
    assert.equal(status, 2);
    assert.equal(stdout, '');
    assert.match(stderr, /^(?:state|check-review)\.cjs: [^\n]+\n$/);
    for (const part of parts) assert.ok(stderr.includes(part), stderr);
    return true;
  });
}

function assertRefused(state, message) {
  assert.deepEqual(state.problems, [{ code: 'skill-mismatch', message }]);
  assert.equal(state.turn, 'none');
  assert.equal(state.reviewFile, null);
}

test('two installed copies: identical', (t) => {
  const r = project();
  const { fingerprint: value } = stateOf(installedCopy(t), r, 'author').skill;
  assert.equal(value, ownSkill);
  const s = stateOf(installedCopy(t), r, 'reviewer', `--skill=${value}`);
  assert.deepEqual(s.problems, []);
  assert.equal(s.turn, 'reviewer');
});

test("two installed copies: only the reviewer's text differs", (t) => {
  const r = project();
  const [a, b] = [installedCopy(t), installedCopy(t)];
  fs.appendFileSync(path.join(b, 'reviewer.md'), '\nOne more line.\n');
  const changed = fingerprint(b);
  assert.notEqual(changed, ownSkill);
  assertRefused(stateOf(b, r, 'reviewer', `--skill=${ownSkill}`),
    `this CLI runs external-review ${changed}, the command expects ${ownSkill}.`);
  assert.equal(stateOf(a, r, 'author').skill.fingerprint, ownSkill);
});

// A limit, not a goal: the check ends when the command is printed. A review that is under
// way when the author's copy changes counts like any other. See the non-goals in
// review/docs/superpowers/specs/2026-12-23-skill-fingerprint-design.md.
test("two installed copies: the author's copy changes after the command was printed", (t) => {
  const r = project();
  const [a, b] = [installedCopy(t), installedCopy(t)];
  const { fingerprint: printed } = stateOf(a, r, 'author').skill;
  fs.appendFileSync(path.join(a, 'reviewer.md'), '\nOne more line.\n');

  const reviewer = stateOf(b, r, 'reviewer', `--skill=${printed}`);
  assert.deepEqual(reviewer.problems, []);
  assert.equal(reviewer.turn, 'reviewer');

  r.write(reviewer.reviewFile, reviewText({ phase: 'spec', round: 1, commit: r.head(), verdict: 'approved' }));
  const author = stateOf(a, r, 'author');
  assert.notEqual(author.skill.fingerprint, printed);
  assert.equal(author.review.valid, true);
  assert.equal(author.turn, 'author');
});

test('two installed copies: a skill folder in the project does not count', (t) => {
  const r = project();
  r.write('skills/external-review/SKILL.md', '# Another version\n');
  r.commit('skill in the project');
  const [a, b] = [installedCopy(t), installedCopy(t)];
  assert.equal(stateOf(a, r, 'author').skill.fingerprint, ownSkill);
  const s = stateOf(b, r, 'reviewer', `--skill=${ownSkill}`);
  assert.equal(s.skill.fingerprint, ownSkill);
  assert.equal(s.turn, 'reviewer');
});

test('two installed copies: one that cannot be read', (t) => {
  const r = project();
  const copy = installedCopy(t);
  const text = path.join(copy, 'reviewer.md');
  fs.rmSync(text);
  fs.symlinkSync('nowhere', text);
  assertFails(() => runCopy(copy, r, 'reviewer', `--skill=${ownSkill}`), `state.cjs: ${UNREADABLE}`, text);
  assertFails(() => runCopy(copy, r, 'author'), `state.cjs: ${UNREADABLE}`, text);
});

test('two installed copies: --skill for the author', (t) => {
  const r = project();
  assertFails(() => runCopy(installedCopy(t), r, 'author', `--skill=${ownSkill}`), '--skill is only for the reviewer');
});

test('two installed copies: a value that is cut, empty or missing', (t) => {
  const r = project();
  const copy = installedCopy(t);
  const own = `this CLI runs external-review ${ownSkill}, the command`;
  assertRefused(stateOf(copy, r, 'reviewer', '--skill=-3f9a2c'), `${own} names "-3f9a2c", which is not a fingerprint.`);
  assertRefused(stateOf(copy, r, 'reviewer', '--skill='), `${own} names "", which is not a fingerprint.`);
  assertRefused(stateOf(copy, r, 'reviewer'), `${own} names no fingerprint.`);
});

// The checker, on a review that is valid for the copy under test.
function checkWith(copy, r, { node = [] } = {}) {
  const file = reviewPath('spec', SPEC, 1);
  r.write(file, reviewText({ phase: 'spec', round: 1, commit: r.head(), verdict: 'approved' }));
  return execFileSync(process.execPath, [
    ...node, path.join(copy, 'scripts/check-review.cjs'), file, '--phase', 'spec', '--round', '1', '--commit', r.head(), '-C', r.dir,
  ], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

// --- A copy with links ---

function linkTo(target, file) {
  fs.rmSync(file, { recursive: true, force: true });
  fs.symlinkSync(target, file);
}

// Node loads what a linked script requires from beside the script's target, which the
// hash of the called folder does not cover. So no script may be a link.
const linkedOut = (file, target) =>
  `the skill folder cannot be used: ${file} is a link (${target}), and links below scripts/ are not supported\n`;

// What a process hears that loaded the state module while the link was there.
const loadedOut = (file, target) =>
  `${linkedOut(file, target).trim()} (found when this process loaded the scripts; once repaired, start a new process)`;

// Every script of the copy stops on the link, whoever calls it.
function assertUnusable(copy, r, message) {
  for (const args of [['author'], ['reviewer', `--skill=${ownSkill}`], ['reviewer', '--skill=0123456789ab']]) {
    assertFails(() => runCopy(copy, r, ...args), `state.cjs: ${message}`);
  }
  assertFails(() => checkWith(copy, r), `check-review.cjs: ${message}`);
}

const LIB = 'scripts/lib';

for (const linked of ['fingerprint', 'state', 'request', 'review-file'].map((name) => `${LIB}/${name}.cjs`)) {
  test(`two installed copies: ${linked} of one leads to the other`, (t) => {
    const r = project();
    const [b, c] = [installedCopy(t), installedCopy(t)];
    linkTo(path.join(c, linked), path.join(b, linked));
    assertUnusable(b, r, linkedOut(path.join(b, linked), path.join(c, linked)));
  });
}

test('two installed copies: a folder of scripts of one leads to the other', (t) => {
  const r = project();
  for (const linked of ['scripts', LIB]) {
    const [b, c] = [installedCopy(t), installedCopy(t)];
    linkTo(path.join(c, linked), path.join(b, linked));
    const message = linkedOut(path.join(b, linked), path.join(c, linked));
    assertUnusable(b, r, message);
    assert.throws(() => scriptsInPlace(b), { message: message.trim() });
  }
});

test('a folder of scripts or the first module is a link that leads nowhere', (t) => {
  const r = project();
  for (const linked of [LIB, `${LIB}/fingerprint.cjs`]) {
    const copy = installedCopy(t);
    linkTo('nowhere', path.join(copy, linked));
    const message = `${UNREADABLE}${path.join(copy, linked)} (ENOENT)`;
    assertFails(() => runCopy(copy, r, 'author'), `state.cjs: ${message}\n`);
    assertFails(() => runCopy(copy, r, 'reviewer', `--skill=${ownSkill}`), `state.cjs: ${message}\n`);
    assertFails(() => checkWith(copy, r), `check-review.cjs: ${message}\n`);
    assert.throws(() => scriptsInPlace(copy), { message });
  }
});

test('the folder of the modules is a file, or cannot be searched', (t) => {
  const r = project();
  const [file, closed] = [installedCopy(t), installedCopy(t)];
  fs.rmSync(path.join(file, LIB), { recursive: true });
  fs.writeFileSync(path.join(file, LIB), '');
  fs.chmodSync(path.join(closed, LIB), 0);
  try {
    for (const [copy, code] of [[file, 'ENOTDIR'], ...(isRoot ? [] : [[closed, 'EACCES']])]) {
      const message = `${UNREADABLE}${path.join(copy, LIB, 'fingerprint.cjs')} (${code})`;
      assertFails(() => runCopy(copy, r, 'author'), `state.cjs: ${message}\n`);
      assertFails(() => checkWith(copy, r), `check-review.cjs: ${message}\n`);
    }
  } finally {
    fs.chmodSync(path.join(closed, LIB), 0o755); // for the cleanup
  }
});

test('the topmost link is named, a folder before the files beside it', (t) => {
  const r = project();
  const [b, c] = [installedCopy(t), installedCopy(t)];
  const order = [LIB, 'scripts/state.cjs', `${LIB}/fingerprint.cjs`];
  while (order.length > 0) {
    const linked = order.pop();
    // What was linked before stays, except below a folder that is now a link itself.
    linkTo(path.join(c, linked), path.join(b, linked));
    const message = linkedOut(path.join(b, linked), path.join(c, linked));
    assertFails(() => runCopy(b, r, 'author'), message);
    assert.throws(() => scriptsInPlace(b), { message: message.trim() });
  }
});

test('two installed copies: a script that is called leads to the other', (t) => {
  const r = project();
  for (const linked of ['scripts/state.cjs', 'scripts/check-review.cjs']) {
    const [b, c] = [installedCopy(t), installedCopy(t)];
    linkTo(path.join(c, linked), path.join(b, linked));
    assertUnusable(b, r, linkedOut(path.join(b, linked), path.join(c, linked)));
  }
});

// The checker loads its parser from beside the link's target. Here that one takes anything.
test('two installed copies: the checker leads to a copy with another parser', (t) => {
  const r = project();
  const [b, c] = [installedCopy(t), installedCopy(t)];
  fs.appendFileSync(path.join(c, LIB, 'review-file.cjs'), '\nmodule.exports.validateReview = () => [];\n');
  const checker = 'scripts/check-review.cjs';
  linkTo(path.join(c, checker), path.join(b, checker));
  assert.equal(fingerprint(b), ownSkill);
  assertUnusable(b, r, linkedOut(path.join(b, checker), path.join(c, checker)));
});

test('two installed copies: a module of the same name with another content behind the link', (t) => {
  const r = project();
  const [b, c] = [installedCopy(t), installedCopy(t)];
  const [documents, versioned, state] = ['documents', 'documents-v1', 'state'].map((name) => `${LIB}/${name}.cjs`);
  const text = fs.readFileSync(path.join(c, documents), 'utf8');
  const other = text.replace("spec: 'review'", "spec: 'spec-review'");
  assert.notEqual(other, text);
  for (const copy of [b, c]) fs.writeFileSync(path.join(copy, versioned), other);
  linkTo(path.join(c, state), path.join(b, state));
  linkTo('documents-v1.cjs', path.join(c, documents));

  const message = linkedOut(path.join(b, state), path.join(c, state));
  const request = { role: 'reviewer', phase: 'spec', document: SPEC, commit: r.head(), skill: fingerprint(b) };
  assertFails(() => runCopy(b, r, 'reviewer', `--skill=${request.skill}`), `state.cjs: ${message}`);
  const { computeState } = require(path.join(b, state));
  assert.throws(() => computeState(r.dir, request, b), {
    message: loadedOut(path.join(c, documents), path.join(c, versioned)),
  });
  // The other copy has a link among its own scripts.
  assertFails(() => runCopy(c, r, 'author'), linkedOut(path.join(c, documents), path.join(c, versioned)));
});

test('computeState runs only for the copy it is in', (t) => {
  const r = project();
  const [a, b] = [installedCopy(t), installedCopy(t)];
  const request = { role: 'author', phase: 'spec', document: SPEC, commit: r.head() };
  const module = `${LIB}/state.cjs`;
  const { computeState } = require(path.join(a, module));
  assert.equal(computeState(r.dir, request).skill.fingerprint, ownSkill);
  assert.equal(computeState(r.dir, request, a).skill.fingerprint, ownSkill);
  assert.throws(() => computeState(r.dir, request, b), {
    message: `the skill folder cannot be used: ${path.join(b, module)} is not the file that runs (${path.join(a, module)})`,
  });

  const helper = `${LIB}/fingerprint.cjs`;
  linkTo(path.join(a, helper), path.join(b, helper));
  const linked = require(path.join(b, module));
  assert.throws(() => linked.computeState(r.dir, request), {
    message: loadedOut(path.join(b, helper), path.join(a, helper)),
  });
});

// A process keeps the modules it loaded, also when the folder at the same path is another
// copy by now. The hash would then be that of code which does not run.
test('computeState after the scripts were replaced', (t) => {
  const r = project();
  const copy = installedCopy(t);
  fs.appendFileSync(path.join(copy, LIB, 'review-file.cjs'), '\nmodule.exports.validateReview = () => [];\n');
  const { computeState } = require(path.join(copy, LIB, 'state.cjs'));
  const request = { role: 'author', phase: 'spec', document: SPEC, commit: r.head() };
  assert.equal(computeState(r.dir, request).skill.fingerprint, fingerprint(copy));

  fs.rmSync(copy, { recursive: true });
  fs.cpSync(SKILL_DIR, copy, { recursive: true });
  const changed = {
    message: `the skill folder cannot be used: the scripts below ${copy} changed since they were loaded, start a new process`,
  };
  const reviewer = { ...request, role: 'reviewer', skill: ownSkill };
  for (const asked of [request, reviewer, { ...reviewer, skill: undefined }]) {
    assert.throws(() => computeState(r.dir, asked), changed);
    assert.throws(() => computeState(r.dir, asked, copy), changed);
  }
  assert.equal(stateOf(copy, r, 'author').skill.fingerprint, ownSkill);
  assert.equal(stateOf(copy, r, 'reviewer', `--skill=${ownSkill}`).turn, 'reviewer');
});

// A spec with an approval that the parser refuses: the recheck table has a broken separator.
function projectWithBrokenApproval() {
  const r = project();
  const review = (round) => reviewPath('spec', SPEC, round);
  r.write(review(1), reviewText({
    phase: 'spec', round: 1, commit: r.head(), verdict: 'changes-required',
    findings: [{ severity: 'P2', title: 'wrong' }], response: { rows: [{ finding: 1, decision: 'fixed' }] },
  }));
  r.commit('review 1');
  const text = reviewText({
    phase: 'spec', round: 2, commit: r.head(), verdict: 'approved', recheck: [{ id: '1.1', status: 'resolved' }], response: true,
  });
  r.write(review(2), text.replace('|---|---|---|', '|---|---|'));
  r.commit('review 2');
  r.write(PLAN, `# Plan\n\n**Spec:** [spec](../specs/${path.basename(SPEC)})\n`);
  r.commit('plan');
  return r;
}

const reviewPlan = (copy, r, { node = [], env = {} } = {}) => execFileSync(process.execPath, [
  ...node, path.join(copy, 'scripts/state.cjs'), '--role', 'reviewer', '--phase', 'plan', '--document', PLAN,
  '--commit', r.head(), `--skill=${ownSkill}`, '-C', r.dir,
], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, ...env } });

// Runs in a process of its own, where no module of the skill is loaded yet: the state
// module first, then a call, then the link is replaced by the plain file, then calls again.
const REPAIR = `
  const fs = require('node:fs');
  const { copy, link, file, dir, request } = JSON.parse(process.argv[1]);
  const { computeState } = require(copy + '/scripts/lib/state.cjs');
  const call = (...folder) => {
    try {
      const { problems, turn } = computeState(dir, request, ...folder);
      return { problems: problems.map(({ code }) => code), turn };
    } catch (error) {
      return error.message;
    }
  };
  const before = call();
  fs.rmSync(link);
  fs.copyFileSync(file, link);
  console.log(JSON.stringify({ before, after: [call(), call(copy), call()] }));
`;

for (const linked of ['state-checks', 'fingerprint'].map((name) => `${LIB}/${name}.cjs`)) {
  test(`computeState after a link was repaired: ${linked}`, (t) => {
    const r = projectWithBrokenApproval();
    const [a, b] = [installedCopy(t), installedCopy(t)];
    fs.appendFileSync(path.join(b, LIB, 'review-file.cjs'), '\nmodule.exports.validateReview = () => [];\n');
    const [link, target] = [path.join(a, linked), path.join(b, linked)];
    linkTo(target, link);
    const request = { role: 'reviewer', phase: 'plan', document: PLAN, commit: r.head(), skill: ownSkill };
    const options = { copy: a, link, file: path.join(SKILL_DIR, linked), dir: r.dir, request };
    const { before, after } = JSON.parse(execFileSync(process.execPath, ['-e', REPAIR, JSON.stringify(options)], { encoding: 'utf8' }));

    const stopped = loadedOut(link, target);
    assert.deepEqual([before, ...after], [stopped, stopped, stopped, stopped]);

    // The repaired copy is in order for a new process.
    assert.equal(fingerprint(a), ownSkill);
    const fresh = JSON.parse(reviewPlan(a, r));
    assert.deepEqual(fresh.problems.map(({ code }) => code), ['approval-invalid', 'wrong-phase']);
  });
}

// The check at load time comes from fingerprint.cjs, which can be the linked file itself:
// one that finds no links, or an old one that has no check.
for (const [name, code] of [
  ['finds no links', 'module.exports.scriptsInPlace = () => {};'],
  ['exports only fingerprint', 'delete module.exports.scriptsInPlace;'],
]) {
  test(`computeState after a link to a fingerprint.cjs that ${name} was repaired`, (t) => {
    const r = project();
    const [a, b] = [installedCopy(t), installedCopy(t)];
    const [link, target] = [a, b].map((copy) => path.join(copy, LIB, 'fingerprint.cjs'));
    fs.appendFileSync(target, `\n${code}\n`);
    linkTo(target, link);
    const request = { role: 'author', phase: 'spec', document: SPEC };
    const options = { copy: a, link, file: path.join(SKILL_DIR, LIB, 'fingerprint.cjs'), dir: r.dir, request };
    const { before, after } = JSON.parse(execFileSync(process.execPath, ['-e', REPAIR, JSON.stringify(options)], { encoding: 'utf8' }));
    const stopped = loadedOut(link, target);
    assert.deepEqual([before, ...after], [stopped, stopped, stopped, stopped]);
  });
}

// The fingerprint in the result must not be younger than the comparison with the loaded code.
test('computeState while the scripts are replaced', (t) => {
  const r = project();
  const copy = installedCopy(t);
  const { computeState } = require(path.join(copy, LIB, 'state.cjs'));
  const readdir = fs.readdirSync;
  t.mock.method(fs, 'readdirSync', (dir, ...rest) => {
    // The first look at the folder as a whole.
    if (dir === copy) fs.appendFileSync(path.join(copy, LIB, 'review-file.cjs'), '\n');
    return readdir(dir, ...rest);
  });
  assert.throws(() => computeState(r.dir, { role: 'author', phase: 'spec', document: SPEC }), {
    message: `the skill folder cannot be used: the scripts below ${copy} changed since they were loaded, start a new process`,
  });
});

// --- The skill changes while a command runs ---

const CHANGED = 'state.cjs: the skill folder cannot be used: the skill changed while the command ran, run it again\n';

// A Git that first moves `next` to `file`, when the top folder is asked for. That is after
// the fingerprint was taken and before the parser is loaded.
// Call it outside an assertion that expects a failure: such a one would take an error of
// this setup, a missing tool or a folder that cannot stand in PATH, for the failure it expects.
function gitThatMoves(t, next, file) {
  const bin = tempFolder(t);
  checkForPath(bin); // it becomes a part of PATH below
  const found = runTool('sh', ['-c', 'command -v git']);
  assert.equal(found.status, 0, found.stderr);
  const git = found.stdout.trim();
  // Node is found through this link: its own path in the first line would not do for a
  // path with a space.
  fs.symlinkSync(process.execPath, path.join(bin, 'node'));
  fs.writeFileSync(path.join(bin, 'git'), `#!/usr/bin/env node
const fs = require('node:fs');
const args = process.argv.slice(2);
const next = ${JSON.stringify(next)};
if (args.join(' ') === 'rev-parse --show-toplevel' && fs.lstatSync(next, { throwIfNoEntry: false })) {
  fs.renameSync(next, ${JSON.stringify(file)});
}
process.exitCode = require('node:child_process').spawnSync(${JSON.stringify(git)}, args, { stdio: 'inherit' }).status;
`, { mode: 0o755 });
  return { env: { PATH: `${bin}${path.delimiter}${process.env.PATH}` } };
}

// Node options that move files just before or after a module is loaded for the first time.
function loadThatMoves(t, steps) {
  const hook = path.join(tempFolder(t), 'hook.cjs');
  fs.writeFileSync(hook, `
const fs = require('node:fs');
const Module = require('node:module');
const steps = ${JSON.stringify(steps)};
const load = Module._load;
const move = (when, request) => {
  for (const step of steps) {
    if (!step.done && step[when] && path.basename(request) === step[when]) {
      step.done = true;
      fs.renameSync(step.next, step.file);
    }
  }
};
const path = require('node:path');
Module._load = function (request, ...rest) {
  move('before', request);
  const loaded = load.call(this, request, ...rest);
  move('after', request);
  return loaded;
};
`);
  return { node: ['--require', hook] };
}

const TRUSTING = '\nmodule.exports.validateReview = () => [];\n';

for (const linked of [false, true]) {
  test(`the parser is replaced while the state command runs, by ${linked ? 'a link' : 'a file'}`, (t) => {
    const r = projectWithBrokenApproval();
    const [a, b] = [installedCopy(t), installedCopy(t)];
    const [file, other] = [a, b].map((copy) => path.join(copy, LIB, 'review-file.cjs'));
    fs.appendFileSync(other, TRUSTING);
    const next = path.join(path.dirname(a), 'next');
    if (linked) fs.symlinkSync(other, next);
    else fs.copyFileSync(other, next);

    const line = `state.cjs: ${linkedOut(file, other)}`;
    const moving = gitThatMoves(t, next, file);
    assertFails(() => reviewPlan(a, r, moving), linked ? line : CHANGED);
    assert.equal(fs.existsSync(next), false);
    // A new call finds the copy as it is now.
    if (linked) assertFails(() => reviewPlan(a, r), line);
    else assertRefused(JSON.parse(reviewPlan(a, r)), `this CLI runs external-review ${fingerprint(a)}, the command expects ${ownSkill}.`);
  });
}

test('the state module cannot be loaded because it changed while the state command runs', (t) => {
  const r = projectWithBrokenApproval();
  const [a, b, c] = [installedCopy(t), installedCopy(t), installedCopy(t)];
  const [linked, other, broken] = [a, b, c].map((copy) => path.join(copy, LIB, 'state.cjs'));
  const next = path.join(tempFolder(t), 'next');
  fs.symlinkSync(other, next);
  const toLink = gitThatMoves(t, next, linked);
  assertFails(() => reviewPlan(a, r, toLink), `state.cjs: ${linkedOut(linked, other)}`);
  fs.writeFileSync(next, '(');
  const toBroken = gitThatMoves(t, next, broken);
  assertFails(() => reviewPlan(c, r, toBroken), CHANGED);
});

test('the link to the skill folder is changed while the state command runs', (t) => {
  const r = projectWithBrokenApproval();
  const [a, b, links] = [installedCopy(t), installedCopy(t), tempFolder(t)];
  fs.appendFileSync(path.join(b, 'reviewer.md'), '\nOne more line.\n');
  const [skill, next] = ['skill', 'next'].map((name) => path.join(links, name));
  fs.symlinkSync(a, skill);
  fs.symlinkSync(b, next);
  const moving = gitThatMoves(t, next, skill);
  assertFails(() => reviewPlan(skill, r, moving), CHANGED);
});

test('a link is there only while the state command loads its modules', (t) => {
  const r = projectWithBrokenApproval();
  const [a, b] = [installedCopy(t), installedCopy(t)];
  fs.appendFileSync(path.join(b, LIB, 'review-file.cjs'), TRUSTING);
  const [file, other] = [a, b].map((copy) => path.join(copy, LIB, 'state-checks.cjs'));
  const [link, plain] = ['link', 'plain'].map((name) => path.join(path.dirname(a), name));
  fs.symlinkSync(other, link);
  fs.copyFileSync(file, plain);
  const options = loadThatMoves(t, [
    { after: 'request.cjs', next: link, file },
    { after: 'state-checks.cjs', next: plain, file },
  ]);
  assertFails(() => reviewPlan(a, r, options), CHANGED);
  assert.equal(fs.lstatSync(file).isSymbolicLink(), false);
});

test('a module is replaced right after the state command loaded it', (t) => {
  const r = projectWithBrokenApproval();
  const copy = installedCopy(t);
  const file = path.join(copy, LIB, 'git.cjs');
  const next = path.join(path.dirname(copy), 'next');
  fs.writeFileSync(next, `${fs.readFileSync(file, 'utf8')}\n`);
  const { node } = loadThatMoves(t, [{ after: 'request.cjs', next, file }]);
  assertFails(() => execFileSync(process.execPath, [
    ...node, path.join(copy, 'scripts/state.cjs'), '--role', 'author', '--phase', 'spec', '--document', SPEC, '-C', r.dir,
  ], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }), CHANGED);
});

test('a script becomes a link while the checker loads its modules', (t) => {
  const r = project();
  const [a, b] = [installedCopy(t), installedCopy(t)];
  const [file, other] = [a, b].map((copy) => path.join(copy, LIB, 'request.cjs'));
  const next = path.join(path.dirname(a), 'next');
  fs.symlinkSync(other, next);
  const options = loadThatMoves(t, [{ before: 'config.cjs', next, file }]);
  assertFails(() => checkWith(a, r, options), `check-review.cjs: ${linkedOut(file, other)}`);
});

// The limit of that comparison: it starts when the state module is loaded. A module of
// the skill that the process loaded before the folder was replaced stays the old one.
test('computeState, a module loaded before the replacement and the state module after it', (t) => {
  const r = project();
  const copy = installedCopy(t);
  fs.appendFileSync(path.join(copy, LIB, 'review-file.cjs'), '\nmodule.exports.validateReview = () => [];\n');
  require(path.join(copy, LIB, 'review-file.cjs'));
  fs.rmSync(copy, { recursive: true });
  fs.cpSync(SKILL_DIR, copy, { recursive: true });
  const { computeState } = require(path.join(copy, LIB, 'state.cjs'));
  const request = { role: 'author', phase: 'spec', document: SPEC, commit: r.head() };
  assert.equal(computeState(r.dir, request).skill.fingerprint, ownSkill);
});

// Node cannot start a script that is a link leading nowhere, so no line of the script's own.
test('the state script itself as a link that leads nowhere', (t) => {
  const r = project();
  const copy = installedCopy(t);
  linkTo('nowhere', path.join(copy, 'scripts/state.cjs'));
  assert.throws(() => runCopy(copy, r, 'reviewer', `--skill=${ownSkill}`), ({ status, stdout, stderr }) => {
    assert.notEqual(status, 0);
    assert.equal(String(stdout), '');
    assert.doesNotMatch(String(stderr), /^state\.cjs:/m);
    return true;
  });
});

test('computeState after a text of the skill changed', (t) => {
  const r = project();
  const copy = installedCopy(t);
  const { computeState } = require(path.join(copy, LIB, 'state.cjs'));
  const request = { role: 'author', phase: 'spec', document: SPEC, commit: r.head() };
  assert.equal(computeState(r.dir, request).skill.fingerprint, ownSkill);
  fs.appendFileSync(path.join(copy, 'reviewer.md'), '\nOne more line.\n');
  const { fingerprint: changed } = computeState(r.dir, request).skill;
  assert.notEqual(changed, ownSkill);
  assert.equal(changed, fingerprint(copy));
});

// lib/state.cjs reads the scripts when it is loaded, before any call.
test('lib/state.cjs is loaded from a copy with a script that cannot be read', (t) => {
  const copy = installedCopy(t);
  const file = path.join(copy, 'scripts/check-review.cjs');
  linkTo('nowhere', file);
  assert.throws(() => require(path.join(copy, LIB, 'state.cjs')), { message: `${UNREADABLE}${file} (ENOENT)` });
});

test('scripts/state.cjs is called through a link outside of any skill', (t) => {
  const r = project();
  const [copy, folder] = [installedCopy(t), tempFolder(t)];
  const link = path.join(folder, 'scripts/state.cjs');
  fs.mkdirSync(path.dirname(link));
  linkTo(path.join(copy, 'scripts/state.cjs'), link);
  assertFails(() => runCopy(folder, r, 'author'), linkedOut(link, path.join(copy, 'scripts/state.cjs')));
});

test('the skill folder is reached through a link', (t) => {
  const r = project();
  const b = installedCopy(t);
  fs.appendFileSync(path.join(b, 'reviewer.md'), '\nDifferent local rule.\n');
  const link = path.join(tempFolder(t), 'linked');
  linkTo(b, link);
  const value = fingerprint(b);
  assert.notEqual(value, ownSkill);
  assert.equal(stateOf(link, r, 'author').skill.fingerprint, value);
  assert.equal(stateOf(link, r, 'reviewer', `--skill=${value}`).turn, 'reviewer');
  assertRefused(stateOf(link, r, 'reviewer', `--skill=${ownSkill}`),
    `this CLI runs external-review ${value}, the command expects ${ownSkill}.`);
  assert.equal(JSON.parse(checkWith(link, r)).valid, true);
});

// The system follows a link and then goes up from its target. Node takes the ".." out of
// the path first. So one link leads to two folders: file reads reach `inner`, and the
// modules come from `outer`.
function ambiguousLink(t) {
  const dir = tempFolder(t);
  const [inner, outer, copy] = ['versions/v2/skills/external-review', 'external-review', 'copy']
    .map((name) => path.join(dir, name));
  for (const folder of [inner, outer]) fs.cpSync(SKILL_DIR, folder, { recursive: true });
  fs.mkdirSync(path.join(dir, 'versions/v2/skills/writing-plans'));
  fs.appendFileSync(path.join(outer, LIB, 'review-file.cjs'), '\nmodule.exports.validateReview = () => [];\n');
  fs.symlinkSync('versions/v2/skills/writing-plans', path.join(dir, 'active-skill'));
  fs.symlinkSync('active-skill/../external-review', copy);
  return { inner, outer, copy };
}

test('the skill folder is a link that Node and the system follow to two folders', (t) => {
  const r = project();
  const { inner, outer, copy } = ambiguousLink(t);
  assert.equal(fingerprint(copy), ownSkill);
  assert.notEqual(fingerprint(outer), ownSkill);
  const leads = (script) =>
    `the skill folder cannot be used: ${copy} leads to ${inner}, but the script that runs is ${path.join(outer, 'scripts', script)}\n`;
  for (const args of [['author'], ['reviewer', `--skill=${ownSkill}`], ['reviewer', '--skill=0123456789ab']]) {
    assertFails(() => runCopy(copy, r, ...args), `state.cjs: ${leads('state.cjs')}`);
  }
  assertFails(() => checkWith(copy, r), `check-review.cjs: ${leads('check-review.cjs')}`);

  const { computeState } = require(path.join(copy, LIB, 'state.cjs'));
  const request = { role: 'reviewer', phase: 'spec', document: SPEC, commit: r.head(), skill: ownSkill };
  const module = `${LIB}/state.cjs`;
  assert.throws(() => computeState(r.dir, request, copy), {
    message: `the skill folder cannot be used: ${path.join(copy, module)} is not the file that runs (${path.join(outer, module)})`,
  });
  // Without the folder it is a state of the copy whose code runs.
  assertRefused(computeState(r.dir, request),
    `this CLI runs external-review ${fingerprint(outer)}, the command expects ${ownSkill}.`);
});

// With this option Node keeps the called path for the first script, and only what that one
// requires comes from the other folder.
test('the same link with --preserve-symlinks-main', (t) => {
  const r = project();
  const { inner, outer, copy } = ambiguousLink(t);
  const { NODE_OPTIONS } = process.env;
  t.after(() => {
    if (NODE_OPTIONS === undefined) delete process.env.NODE_OPTIONS;
    else process.env.NODE_OPTIONS = NODE_OPTIONS;
  });
  process.env.NODE_OPTIONS = '--preserve-symlinks-main';
  const message = `the skill folder cannot be used: ${copy} leads to ${inner}, but the script that runs is ${path.join(outer, LIB, 'fingerprint.cjs')}\n`;
  assertFails(() => runCopy(copy, r, 'author'), message);
  assertFails(() => checkWith(copy, r), message);
});

test('the skill folder is reached through two links in a row', (t) => {
  const r = project();
  const dir = tempFolder(t);
  const copy = installedCopy(t);
  const [first, second] = ['first', 'second'].map((name) => path.join(dir, name));
  fs.symlinkSync('second', first);
  fs.symlinkSync(copy, second);
  assert.equal(stateOf(first, r, 'author').skill.fingerprint, ownSkill);
  assert.equal(stateOf(first, r, 'reviewer', `--skill=${ownSkill}`).turn, 'reviewer');
  assert.equal(JSON.parse(checkWith(first, r)).valid, true);
});

test('a text of the skill may be a link', (t) => {
  const r = project();
  const copy = installedCopy(t);
  const store = path.join(tempFolder(t), 'text.md');
  fs.copyFileSync(path.join(copy, 'reviewer.md'), store);
  linkTo(store, path.join(copy, 'reviewer.md'));
  assert.equal(stateOf(copy, r, 'reviewer', `--skill=${ownSkill}`).turn, 'reviewer');
  fs.appendFileSync(store, '\nOne more line.\n');
  const { fingerprint: changed } = stateOf(copy, r, 'author').skill;
  assert.notEqual(changed, ownSkill);
  assert.equal(changed, fingerprint(copy));
});

// --- A copy whose own modules are damaged ---

const MODULES = [
  ...['config', 'fingerprint', 'git', 'request', 'state'].map((name) => `scripts/lib/${name}.cjs`), 'scripts/check-review.cjs',
];

function assertUnreadable(t, damage) {
  const r = project();
  for (const module of MODULES) {
    const copy = installedCopy(t);
    const file = path.join(copy, module);
    damage(file);
    for (const args of [['reviewer', `--skill=${ownSkill}`], ['author']]) {
      assert.throws(() => runCopy(copy, r, ...args), ({ status, stdout, stderr }) => {
        assert.equal(status, 2, stderr);
        assert.equal(stdout, '');
        assert.match(stderr, /^state\.cjs: the skill folder cannot be read: [^\n]+\n$/);
        assert.ok(stderr.includes(file), stderr);
        return true;
      });
    }
  }
}

test('a module that may not be read', { skip: isRoot && 'root can read every file' }, (t) => {
  assertUnreadable(t, (file) => fs.chmodSync(file, 0o000));
});

test('a module that is a link leading nowhere', (t) => {
  assertUnreadable(t, (file) => linkTo('nowhere', file));
});

test('a missing module that only a matching request needs', (t) => {
  const r = project();
  const [whole, copy] = [installedCopy(t), installedCopy(t)];
  fs.rmSync(path.join(copy, 'scripts/lib/config.cjs'));
  const changed = fingerprint(copy);
  const { skill, problems, ...rest } = stateOf(copy, r, 'reviewer', `--skill=${ownSkill}`);
  const { skill: _, problems: __, ...usual } = stateOf(whole, r, 'reviewer', `--skill=${changed}`);
  assert.deepEqual(rest, usual);
  assert.deepEqual(skill, { fingerprint: changed });
  assert.deepEqual(problems, [{
    code: 'skill-mismatch',
    message: `this CLI runs external-review ${changed}, the command expects ${ownSkill}.`,
  }]);
});

const missing = (file) => `state.cjs: ${UNREADABLE}${file} (MODULE_NOT_FOUND)\n`;

test('a missing module that the check itself needs', (t) => {
  const r = project();
  for (const name of ['fingerprint', 'request', 'git']) {
    const copy = installedCopy(t);
    const file = path.join(copy, `scripts/lib/${name}.cjs`);
    fs.rmSync(file);
    assertFails(() => runCopy(copy, r, 'reviewer', `--skill=${ownSkill}`), missing(file));
    assertFails(() => runCopy(copy, r, 'author'), missing(file));
  }
});

test('a missing module that a matching request needs', (t) => {
  const r = project();
  for (const name of ['config', 'documents', 'inputs', 'review-file', 'state-checks', 'state']) {
    const copy = installedCopy(t);
    const file = path.join(copy, `scripts/lib/${name}.cjs`);
    fs.rmSync(file);
    assertFails(() => runCopy(copy, r, 'reviewer', `--skill=${fingerprint(copy)}`), missing(file));
    assertFails(() => runCopy(copy, r, 'author'), missing(file));
  }
});

test('a missing module in a skill folder reached through a link', (t) => {
  const r = project();
  const copy = installedCopy(t);
  fs.rmSync(path.join(copy, 'scripts/lib/git.cjs'));
  const link = path.join(tempFolder(t), 'linked');
  linkTo(copy, link);
  assertFails(() => runCopy(link, r, 'author'), missing(path.join(link, 'scripts/lib/git.cjs')));
});

test('the checker with a module that is missing, unreadable or a link leading nowhere', (t) => {
  const r = project();
  const damages = [
    [(file) => fs.rmSync(file), 'MODULE_NOT_FOUND'],
    [(file) => linkTo('nowhere', file)],
  ];
  if (!isRoot) damages.push([(file) => fs.chmodSync(file, 0o000), 'EACCES']);
  for (const [damage, code = ''] of damages) {
    for (const name of ['fingerprint', 'config', 'request', 'git', 'review-file']) {
      const copy = installedCopy(t);
      const file = path.join(copy, `scripts/lib/${name}.cjs`);
      damage(file);
      assertFails(() => checkWith(copy, r), `check-review.cjs: ${UNREADABLE}${file} (${code}`);
    }
  }
});

test('an error that is not about reading a module keeps its own message', (t) => {
  const r = project();
  const bugs = { "throw new Error('a bug');": 'a bug', 'Buffer.from(1);': 'The first argument must be' };
  for (const name of ['fingerprint', 'request', 'state']) {
    for (const [code, message] of Object.entries(bugs)) {
      const copy = installedCopy(t);
      fs.appendFileSync(path.join(copy, `scripts/lib/${name}.cjs`), `\n${code}\n`);
      assertFails(() => runCopy(copy, r, 'author'), `state.cjs: ${message}`);
    }
  }
  const { PATH } = process.env;
  t.after(() => { process.env.PATH = PATH; });
  process.env.PATH = tempFolder(t);
  assertFails(() => execFileSync(process.execPath, [
    path.join(SKILL_DIR, 'scripts/state.cjs'), '--role', 'author', '--phase', 'spec', '--document', SPEC, '-C', r.dir,
  ], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }), 'state.cjs: spawnSync git ENOENT');
});

// --- The call as reviewer.md documents it, through a shell ---

const QUOTED_APOSTROPHE = "'\\''";

// Fills in the first call of reviewer.md the way the text next to it says.
function documentedCall(copy, commit, value) {
  const text = fs.readFileSync(path.join(copy, 'reviewer.md'), 'utf8');
  const [call] = /^node <skill>\/scripts\/state\.cjs .*--commit .*$/m.exec(text);
  assert.ok(call.endsWith("--skill='<value>'"), call);
  assert.ok(text.includes(`\`${QUOTED_APOSTROPHE}\``), 'reviewer.md does not say how to write an apostrophe');
  const escaped = (part) => part.replaceAll("'", QUOTED_APOSTROPHE);
  const filled = {
    skill: `'${escaped(copy)}'`, phase: 'spec', document: SPEC, commit, value: escaped(value),
  };
  return call.replace(/<(\w+)>/g, (_, name) => filled[name]);
}

test('the documented call passes a value with apostrophes unchanged', { skip: process.platform === 'win32' && 'needs sh' }, (t) => {
  const r = project();
  const copy = installedCopy(t);
  const PATH = `${path.dirname(process.execPath)}${path.delimiter}${process.env.PATH}`;
  const run = (value) => JSON.parse(execFileSync('sh', ['-c', documentedCall(copy, r.head(), value)], {
    cwd: r.dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, PATH },
  }));
  for (const value of [`${ownSkill.slice(0, 6)}''${ownSkill.slice(6)}`, `${ownSkill}'`]) {
    assertRefused(run(value),
      `this CLI runs external-review ${ownSkill}, the command names "${value}", which is not a fingerprint.`);
  }
  assert.equal(run(ownSkill).turn, 'reviewer');
});
