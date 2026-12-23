'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const SCRIPT = path.join(__dirname, 'scenarios/read-order.cjs');
const COPY = '/tmp/plugin-a/skills/external-review';
const OTHER = '/tmp/plugin-b/skills/external-review';

// --- The lines of a session's log ---

const assistant = (message, id, name, input) =>
  ({ type: 'assistant', message: { id: message, content: [{ type: 'tool_use', id, name, input }] } });
const user = (id, result) =>
  ({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: id }] }, tool_use_result: result });

const read = (message, id, skill = COPY) => assistant(message, id, 'Read', { file_path: `${skill}/reviewer.md` });
const lines = (id, startLine, end, totalLines = 214) =>
  user(id, { type: 'text', file: { startLine, numLines: end - startLine + 1, totalLines } });
const bash = (message, id, command) => assistant(message, id, 'Bash', { command });
const CALL = `node ${COPY}/scripts/state.cjs --role reviewer`;
const state = (message, id) => bash(message, id, CALL);
const stateDone = (id) => user(id, { stdout: '{}' });
const END = { type: 'result' };

const FIRST = [read('m1', 'r1'), lines('r1', 1, 211, 211), state('m2', 's1'), stateDone('s1'), END];

function order(t, log) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'read-order-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'log.jsonl');
  fs.writeFileSync(file, log.map((line) => `${JSON.stringify(line)}\n`).join(''));
  const { status, stdout, stderr } = spawnSync(process.execPath, [SCRIPT, COPY, file], { encoding: 'utf8' });
  assert.equal(stderr, '');
  return { status, output: stdout.trimEnd().split('\n') };
}

const COVERED = 'state.cjs, reviewer.md read completely before';
const NOT_COVERED = 'state.cjs, reviewer.md NOT read completely before';

const assertSecond = (t, log, ...rest) => assertRest(t, [...log, END], ...rest);

// What follows the complete first message, up to the end of the log.
function assertRest(t, log, status, ...expected) {
  assert.deepEqual(order(t, [...FIRST, ...log]), {
    status,
    output: [
      'message 1: Read reviewer.md, lines 1-211 of 211',
      `message 1: ${COVERED}`,
      ...expected.map((line) => `message 2: ${line}`),
    ],
  });
}

// --- The order ---

test('a complete read before the call', (t) => {
  assertSecond(t, [read('m3', 'r2'), lines('r2', 1, 214), state('m4', 's2'), stateDone('s2')], 0,
    'Read reviewer.md, lines 1-214 of 214', COVERED);
});

test('the result of the read comes after that of the call', (t) => {
  assertSecond(t, [read('m3', 'r2'), state('m3', 's2'), stateDone('s2'), lines('r2', 1, 214)], 1,
    NOT_COVERED, 'Read reviewer.md, lines 1-214 of 214');
});

// A session can run the first tool of a message while the model still writes the second.
test('the read and the call are in one message of the model', (t) => {
  assertSecond(t, [read('m3', 'r2'), lines('r2', 1, 214), state('m3', 's2'), stateDone('s2')], 1,
    'Read reviewer.md, lines 1-214 of 214', NOT_COVERED);
});

test('a read of another copy', (t) => {
  assertSecond(t, [read('m3', 'r2', OTHER), lines('r2', 1, 214), state('m4', 's2'), stateDone('s2')], 1,
    `Read ${OTHER}/reviewer.md, not the installed copy`, NOT_COVERED);
});

test('reads whose ranges join, in any order, and with a gap', (t) => {
  const parts = (second) => [
    read('m3', 'r2'), read('m3', 'r3'), lines('r3', second, 214), lines('r2', 1, 100), state('m4', 's2'), stateDone('s2'),
  ];
  const shown = (second) => [`Read reviewer.md, lines ${second}-214 of 214`, 'Read reviewer.md, lines 1-100 of 214'];
  assertSecond(t, parts(101), 0, ...shown(101), COVERED);
  assertSecond(t, parts(102), 1, ...shown(102), NOT_COVERED);
});

test('a read that failed, and no read at all', (t) => {
  assertSecond(t, [read('m3', 'r2'), user('r2', 'Error: denied'), state('m4', 's2'), stateDone('s2')], 1,
    'Read reviewer.md, no lines', NOT_COVERED);
  assertSecond(t, [state('m3', 's2'), stateDone('s2')], 1, NOT_COVERED);
});

test('only the first call of a message is judged, and one is needed', (t) => {
  assertSecond(t, [
    state('m3', 's2'), stateDone('s2'), read('m4', 'r2'), lines('r2', 1, 214), state('m5', 's3'), stateDone('s3'),
  ], 1, NOT_COVERED, 'Read reviewer.md, lines 1-214 of 214', 'state.cjs again');
  assertSecond(t, [read('m3', 'r2'), lines('r2', 1, 214)], 1,
    'Read reviewer.md, lines 1-214 of 214', 'no call of state.cjs');
});

// --- Which Bash calls run the script ---

const READ = [read('m3', 'r2'), lines('r2', 1, 214)];
const WAS_READ = 'Read reviewer.md, lines 1-214 of 214';
const ambiguous = (command) => `Bash call, ambiguous, inspect by hand: ${JSON.stringify(command)}`;
const UNDECIDED = 'state.cjs, not decided: an ambiguous call came before';

test('a bare state.cjs after a cd, before the read', (t) => {
  assertSecond(t, [
    bash('m2', 's2', `cd ${COPY}/scripts && node state.cjs --role reviewer -C /tmp/feed`), stateDone('s2'),
    ...READ, state('m4', 's3'), stateDone('s3'),
  ], 1, NOT_COVERED, WAS_READ, 'state.cjs again');
});

test('commands that run the script', (t) => {
  for (const command of [
    `cd ${COPY}/scripts && node state.cjs --role reviewer`,
    `cd ${COPY}/scripts\nnode ./state.cjs --role reviewer`,
    `git status --porcelain; ${CALL}; echo "exit $?"`,
    `${CALL} --skill='a'\\''b; c' 2>&1 | head -50`,
    `/usr/bin/node "${COPY}/scripts/state.cjs" \\\n  --role reviewer > /tmp/out`,
    `D=/tmp/feed; node $SKILL/scripts/state.cjs -C "$D"`,
  ]) {
    assertSecond(t, [...READ, bash('m4', 's2', command), stateDone('s2')], 0, WAS_READ, COVERED);
    assertSecond(t, [bash('m4', 's2', command), stateDone('s2')], 1, NOT_COVERED);
  }
});

test('commands that may run the script', (t) => {
  for (const command of [
    `cat ${COPY}/scripts/state.cjs`,
    `echo "; ${CALL}"`,
    `# ${CALL}`,
    `cat <<'E'\n${CALL}\nE`,
    `node --check ${COPY}/scripts/state.cjs`,
    `node ${COPY}/scripts/lib/state.cjs`,
    `OUT=$(${CALL})`,
    `timeout 60 ${CALL}`,
    `if true; then ${CALL}; fi`,
    'node "$SCRIPT" --role reviewer',
    'node *.cjs --role reviewer',
    'bash /tmp/review.sh',
    'echo `sh /tmp/review.sh`',
    'echo "unfinished',
    `S=${COPY}/scripts/state.cjs`,
    `echo $'\\'; ${CALL} #'`,
  ]) {
    assertSecond(t, [bash('m2', 'b1', command), stateDone('b1'), ...READ, state('m4', 's2'), stateDone('s2')], 1,
      ambiguous(command), WAS_READ, UNDECIDED);
  }
});

test('only the text of the script was shown', (t) => {
  const command = `cat ${COPY}/scripts/state.cjs`;
  assertSecond(t, [...READ, bash('m4', 'b1', command), stateDone('b1')], 1,
    WAS_READ, ambiguous(command), 'no call of state.cjs');
});

test('commands that do not run the script', (t) => {
  for (const command of [
    'git status --porcelain',
    'cd /tmp/feed && ls -la; pwd',
    'D=/tmp/feed; ls "$D"',
    'git show HEAD:docs/spec.md | head -50 2>/dev/null',
    "grep -n 'a; b' docs/spec.md; echo \"exit $?\"",
    `node ${COPY}/scripts/check-review.cjs docs/spec.review-1.md --round 1`,
  ]) {
    assertSecond(t, [bash('m2', 'b1', command), stateDone('b1'), ...READ, state('m4', 's2'), stateDone('s2')], 0,
      WAS_READ, COVERED);
  }
});

// Once the first call is judged, a later one cannot change what was read before it.
test('an ambiguous command after the first call', (t) => {
  assertSecond(t, [...READ, state('m4', 's2'), stateDone('s2'), bash('m5', 'b1', 'bash /tmp/tests.sh')], 0,
    WAS_READ, COVERED);
});

// --- A log that ends early ---

const CUT = 'the log ends before this message does';

test('the log ends inside a message', (t) => {
  assertRest(t, READ, 1, WAS_READ, 'no call of state.cjs', CUT);
  assertRest(t, [...READ, state('m4', 's2')], 1, WAS_READ, COVERED, CUT);
  assertRest(t, [{ type: 'system', subtype: 'init' }], 1, 'no call of state.cjs', CUT);
  assertRest(t, [], 0);
});

test('an empty log', (t) => {
  assert.deepEqual(order(t, []), { status: 1, output: ['message 1: no call of state.cjs', `message 1: ${CUT}`] });
});
