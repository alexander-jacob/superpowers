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
const state = (message, id) => assistant(message, id, 'Bash', { command: `node ${COPY}/scripts/state.cjs --role reviewer` });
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

function assertSecond(t, log, status, ...expected) {
  assert.deepEqual(order(t, [...FIRST, ...log, END]), {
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
