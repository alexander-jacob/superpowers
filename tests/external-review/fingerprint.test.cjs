'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { makeRepo, reviewText, ownSkill, SKILL_DIR } = require('./helpers/repo.cjs');
const { fingerprint } = require('../../skills/external-review/scripts/lib/fingerprint.cjs');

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
    assert.match(stderr, /^state\.cjs: [^\n]+\n$/);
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

// --- A copy with links ---

function linkTo(target, file) {
  fs.rmSync(file, { recursive: true, force: true });
  fs.symlinkSync(target, file);
}

for (const linked of ['scripts/lib/fingerprint.cjs', 'scripts']) {
  test(`two installed copies: ${linked} of one leads to the other`, (t) => {
    const r = project();
    const [a, b] = [installedCopy(t), installedCopy(t)];
    fs.appendFileSync(path.join(b, 'reviewer.md'), '\nDifferent local rule.\n');
    linkTo(path.join(a, linked), path.join(b, linked));
    const changed = fingerprint(b);
    assert.notEqual(changed, ownSkill);
    assert.equal(stateOf(a, r, 'author').skill.fingerprint, ownSkill);
    assert.equal(stateOf(b, r, 'author').skill.fingerprint, changed);
    assertRefused(stateOf(b, r, 'reviewer', `--skill=${ownSkill}`),
      `this CLI runs external-review ${changed}, the command expects ${ownSkill}.`);
  });
}

// Node loads what a linked script requires from beside the script's target. The hash
// reads the called folder, so the two have to be the same code.
const notTheOneThatRuns = (file, runs) =>
  `state.cjs: the skill folder cannot be used: ${file} is not the file that runs (${runs})\n`;
const DOCUMENTS = 'scripts/lib/documents.cjs';

for (const linked of ['scripts/state.cjs', 'scripts/lib/state.cjs']) {
  test(`${linked} leads to a copy with another module beside it`, (t) => {
    const r = project();
    const [b, c] = [installedCopy(t), installedCopy(t)];
    linkTo(path.join(c, linked), path.join(b, linked));
    for (const args of [['author'], ['reviewer', `--skill=${ownSkill}`]]) {
      const state = stateOf(b, r, ...args);
      assert.deepEqual(state, stateOf(c, r, ...args));
      assert.equal(state.turn, 'reviewer');
      assert.deepEqual(state.problems, []);
    }

    const text = fs.readFileSync(path.join(c, DOCUMENTS), 'utf8');
    const other = text.replace("spec: 'review'", "spec: 'spec-review'");
    assert.notEqual(other, text);
    fs.writeFileSync(path.join(c, DOCUMENTS), other);
    assert.equal(fingerprint(b), ownSkill);
    const message = notTheOneThatRuns(path.join(b, DOCUMENTS), path.join(c, DOCUMENTS));
    assertFails(() => runCopy(b, r, 'reviewer', `--skill=${ownSkill}`), message);
    assertFails(() => runCopy(b, r, 'author'), message);

    // The refusal is made before the other module is loaded.
    assertRefused(stateOf(b, r, 'reviewer', '--skill=0123456789ab'),
      `this CLI runs external-review ${ownSkill}, the command expects 0123456789ab.`);
  });
}

test('scripts/state.cjs leads to a copy whose hash or request check is another one', (t) => {
  const r = project();
  for (const name of ['fingerprint', 'request', 'git']) {
    const [b, c] = [installedCopy(t), installedCopy(t)];
    const module = `scripts/lib/${name}.cjs`;
    linkTo(path.join(c, 'scripts/state.cjs'), path.join(b, 'scripts/state.cjs'));
    fs.appendFileSync(path.join(c, module), '\n// Another version.\n');
    const message = notTheOneThatRuns(path.join(b, module), path.join(c, module));
    for (const value of [ownSkill, '0123456789ab']) {
      assertFails(() => runCopy(b, r, 'reviewer', `--skill=${value}`), message);
    }
  }
});

test('scripts/state.cjs is called through a link outside of any skill', (t) => {
  const r = project();
  const [copy, folder] = [installedCopy(t), tempFolder(t)];
  fs.mkdirSync(path.join(folder, 'scripts'));
  linkTo(path.join(copy, 'scripts/state.cjs'), path.join(folder, 'scripts/state.cjs'));
  const module = 'scripts/lib/fingerprint.cjs';
  assertFails(() => runCopy(folder, r, 'author'), notTheOneThatRuns(path.join(folder, module), path.join(copy, module)));
});

test('a module that is a link to a file with another name', (t) => {
  const r = project();
  const copy = installedCopy(t);
  const store = path.join(tempFolder(t), 'git-1a2b.cjs');
  fs.copyFileSync(path.join(copy, 'scripts/lib/git.cjs'), store);
  linkTo(store, path.join(copy, 'scripts/lib/git.cjs'));
  assert.equal(stateOf(copy, r, 'reviewer', `--skill=${ownSkill}`).turn, 'reviewer');
});

test('computeState in a copy with links', (t) => {
  const r = project();
  const asked = (role, extra) => ({ role, phase: 'spec', document: SPEC, commit: r.head(), ...extra });
  for (const [linked, folder] of [['fingerprint', () => []], ['state', (b) => [b]]]) {
    const [a, b] = [installedCopy(t), installedCopy(t)];
    fs.appendFileSync(path.join(b, 'reviewer.md'), '\nDifferent local rule.\n');
    const module = `scripts/lib/${linked}.cjs`;
    linkTo(path.join(a, module), path.join(b, module));
    const { computeState } = require(path.join(b, 'scripts/lib/state.cjs'));
    const changed = fingerprint(b);
    assert.equal(computeState(r.dir, asked('author'), ...folder(b)).skill.fingerprint, changed, linked);
    assertRefused(computeState(r.dir, asked('reviewer', { skill: ownSkill }), ...folder(b)),
      `this CLI runs external-review ${changed}, the command expects ${ownSkill}.`);
  }
});

// --- A copy whose own modules are damaged ---

const MODULES = ['config', 'fingerprint', 'git', 'request', 'state'].map((name) => `scripts/lib/${name}.cjs`);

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

test('a missing module in a copy with links', (t) => {
  const r = project();
  const [a, b, c] = [installedCopy(t), installedCopy(t), installedCopy(t)];
  const git = 'scripts/lib/git.cjs';
  fs.rmSync(path.join(a, git));
  linkTo(path.join(a, 'scripts'), path.join(b, 'scripts'));
  assertFails(() => runCopy(b, r, 'author'), missing(path.join(b, git)));
  // This copy has the file. The one that is missing is beside the module the link leads to.
  linkTo(path.join(a, 'scripts/lib/request.cjs'), path.join(c, 'scripts/lib/request.cjs'));
  assertFails(() => runCopy(c, r, 'author'), missing(path.join(a, git)));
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
  const filled = {
    skill: copy, phase: 'spec', document: SPEC, commit, value: value.replaceAll("'", QUOTED_APOSTROPHE),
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
