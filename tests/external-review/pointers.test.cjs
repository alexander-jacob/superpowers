'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const { makeRepo } = require('./helpers/repo.cjs');

const ROOT = path.join(__dirname, '../..');
const SCRIPT = path.join(ROOT, 'review/scripts/check-pointers.cjs');
const BRAINSTORMING = 'skills/brainstorming/SKILL.md';
const PLANS = 'skills/writing-plans/SKILL.md';
const FINISHING = 'skills/finishing-a-development-branch/SKILL.md';
const FILES = [BRAINSTORMING, PLANS, FINISHING];

const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' });
const hasMain = spawnSync('git', ['rev-parse', '-q', '--verify', 'refs/heads/main'], { cwd: ROOT }).status === 0;
const UPSTREAM = hasMain ? 'main' : 'origin/main';

const isPointer = (line) => line.includes('.superpowers.review.json') && line.includes('superpowers:external-review');

function fixture() {
  const repo = makeRepo();
  for (const file of FILES) repo.write(file, git('show', `${UPSTREAM}:${file}`));
  repo.commit('upstream');
  repo.git('checkout', '-q', '-b', 'review');
  for (const file of FILES) repo.write(file, fs.readFileSync(path.join(ROOT, file), 'utf8'));
  const edit = (file, change) => {
    const old = fs.readFileSync(path.join(repo.dir, file), 'utf8').split('\n');
    const lines = change([...old]);
    assert.notDeepEqual(lines, old, 'the edit changes nothing');
    repo.write(file, lines.join('\n'));
  };
  return { ...repo, edit };
}

function check(dir, ...args) {
  const { status, stdout, stderr } = spawnSync(process.execPath, [SCRIPT, '-C', dir, ...args], { encoding: 'utf8' });
  return { status, output: stdout + stderr, failures: stderr.split('\n').filter(Boolean) };
}

test('all pointers present', () => {
  const repo = fixture();
  const { status, output } = check(repo.dir);
  assert.equal(status, 0, output);
  repo.cleanup();
});

test('a removed pointer fails and names the file', () => {
  const repo = fixture();
  repo.edit(PLANS, (lines) => lines.filter((line) => !isPointer(line)));
  const { status, failures } = check(repo.dir);
  assert.equal(status, 1);
  assert.equal(failures.length, 1);
  assert.ok(failures[0].includes(PLANS), failures[0]);
  repo.cleanup();
});

test('a second pointer that is not in the table fails', () => {
  const repo = fixture();
  repo.edit(PLANS, (lines) => [...lines, lines.find(isPointer)]);
  const { status, failures } = check(repo.dir);
  assert.equal(status, 1);
  assert.ok(failures[0].includes(PLANS), failures[0]);
  repo.cleanup();
});

test('a reworded upstream line fails and names the file, committed or not', () => {
  const repo = fixture();
  repo.edit(BRAINSTORMING, (lines) => lines.map((line) => (line === '## The Conversation' ? '## The Talk' : line)));
  const verify = () => {
    const { status, failures } = check(repo.dir);
    assert.equal(status, 1);
    assert.equal(failures.length, 1);
    assert.ok(failures[0].includes(BRAINSTORMING), failures[0]);
    assert.ok(failures[0].includes('## The Conversation'), failures[0]);
  };
  verify();
  repo.commit('reworded');
  verify();
  repo.cleanup();
});

test('a removed upstream line that consists of dashes is noticed', () => {
  const repo = fixture();
  repo.edit(PLANS, (lines) => lines.filter((line, index) => index !== lines.lastIndexOf('---')));
  const { status, output } = check(repo.dir);
  assert.equal(status, 1);
  assert.ok(output.includes(PLANS), output);
  repo.cleanup();
});

test('a line with only one of the two strings is not a pointer', () => {
  const repo = fixture();
  repo.edit(PLANS, (lines) => [...lines, 'See `.superpowers.review.json`.', 'See `superpowers:external-review`.']);
  assert.equal(check(repo.dir).status, 0);
  repo.edit(PLANS, (lines) => lines.map((line) => (isPointer(line) ? line.replace('superpowers:external-review', 'a review') : line)));
  assert.equal(check(repo.dir).status, 1);
  repo.cleanup();
});

test('a pointer moved below its step fails and names the line it must stand above', () => {
  const repo = fixture();
  repo.edit(FINISHING, (lines) => {
    const pointer = lines.find(isPointer);
    const rest = lines.filter((line) => line !== pointer);
    rest.splice(rest.indexOf('## Step 2: Detect Environment'), 0, pointer);
    return rest;
  });
  const { status, failures } = check(repo.dir);
  assert.equal(status, 1);
  assert.equal(failures.length, 1);
  assert.ok(failures[0].includes(FINISHING), failures[0]);
  assert.ok(failures[0].includes('## Step 1: Verify Tests'), failures[0]);
  repo.cleanup();
});

test('a pointer moved above its section fails', () => {
  const repo = fixture();
  repo.edit(PLANS, (lines) => {
    const pointer = lines.find(isPointer);
    const rest = lines.filter((line) => line !== pointer);
    rest.splice(rest.indexOf('## Self-Review'), 0, pointer);
    return rest;
  });
  const { status, failures } = check(repo.dir);
  assert.equal(status, 1);
  assert.equal(failures.length, 1);
  assert.ok(failures[0].includes(PLANS), failures[0]);
  repo.cleanup();
});

// Takes the pointer with this index out of the file and puts it below `anchor`,
// or on the first line when there is no anchor.
function movePointer(repo, file, index, anchor) {
  repo.edit(file, (lines) => {
    const pointer = lines.filter(isPointer)[index];
    const rest = lines.filter((line) => line !== pointer);
    if (anchor !== undefined) assert.ok(rest.includes(anchor), `"${anchor}" is not in ${file}`);
    rest.splice(anchor === undefined ? 0 : rest.indexOf(anchor) + 1, 0, pointer);
    return rest;
  });
}

for (const { name, file, index, anchor, mustStandBelow } of [
  {
    name: 'the short-design pointer inside the sentence before it',
    file: BRAINSTORMING,
    index: 0,
    anchor: 'For a small change, the short design covers the same points in a line',
    mustStandBelow: 'builder check.',
  },
  {
    name: 'the full-design pointer above the end of the builder check',
    file: BRAINSTORMING,
    index: 1,
    anchor: '**Builder check** (for a project): dispatch a fresh subagent with',
    mustStandBelow: 'document as that builder yourself.',
  },
  {
    name: 'the finishing pointer at the top of the file',
    file: FINISHING,
    index: 0,
    mustStandBelow: 'end your turn with the file list and the question.',
  },
  {
    name: 'the finishing pointer inside the frontmatter',
    file: FINISHING,
    index: 0,
    anchor: 'name: finishing-a-development-branch',
    mustStandBelow: 'end your turn with the file list and the question.',
  },
]) {
  test(`${name} fails`, () => {
    const repo = fixture();
    movePointer(repo, file, index, anchor);
    const { status, failures } = check(repo.dir);
    assert.equal(status, 1);
    assert.equal(failures.length, 1);
    assert.ok(failures[0].includes(file), failures[0]);
    assert.ok(failures[0].includes(`below "${mustStandBelow}"`), failures[0]);
    repo.cleanup();
  });
}

test('without a local main the check uses origin/main', () => {
  const repo = fixture();
  repo.git('update-ref', 'refs/remotes/origin/main', 'main');
  repo.git('branch', '-q', '-D', 'main');
  const { status, output } = check(repo.dir);
  assert.equal(status, 0, output);
  assert.match(output, /origin\/main/);
  repo.cleanup();
});

test('--base names another ref, and one that does not exist fails', () => {
  const repo = fixture();
  repo.git('branch', 'upstream', 'main');
  repo.git('branch', '-q', '-D', 'main');
  assert.equal(check(repo.dir, '--base', 'upstream').status, 0);
  assert.equal(check(repo.dir, '--base', 'nowhere').status, 1);
  assert.equal(check(repo.dir).status, 1);
  repo.cleanup();
});

test('this repository has its pointers in place', () => {
  const { status, output } = check(ROOT);
  assert.equal(status, 0, output);
});

test('delegated approval appears in the three handoff pointers and their guide', () => {
  const guide = fs.readFileSync(path.join(ROOT, 'review/docs/pointers.md'), 'utf8');
  for (const file of FILES) {
    const lines = fs.readFileSync(path.join(ROOT, file), 'utf8').split('\n').filter(isPointer);
    for (const line of lines) {
      assert.ok(guide.includes(line));
      assert.equal(line.split('superpowers:external-review').length - 1, 1);
      assert.equal(line.includes('delegated approval'), file !== FINISHING);
      if (file === BRAINSTORMING) {
        assert.match(line, /auto-advance request.*superpowers:external-review now.*waits before drafting.*review is off/i);
      }
      if (file === PLANS) {
        assert.match(line, /execution method/);
        assert.match(line, /If no config exists, .*silent.*handoff below/);
      }
    }
  }
  const repo = fixture();
  repo.edit(PLANS, lines => lines.map(line => isPointer(line)
    ? line.replace('delegated approval', 'approval') : line));
  assert.equal(check(repo.dir).status, 1);
  repo.cleanup();
});
