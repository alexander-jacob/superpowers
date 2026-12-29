'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const {
  readWhole, readResultLines,
} = require('../../skills/external-review/scripts/lib/last-message.cjs');

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'last-message-test-'));
process.on('exit', () => fs.rmSync(folder, { recursive: true, force: true }));

let logs = 0;

function log(...lines) {
  const file = path.join(folder, `log-${logs += 1}.jsonl`);
  fs.writeFileSync(file, lines.join('\n'));
  return file;
}

const result = (fields = {}) => JSON.stringify({ type: 'result', subtype: 'success', is_error: false, ...fields });
const INIT = JSON.stringify({ type: 'system', subtype: 'init' });

test('the last result line gives the last message', () => {
  assert.deepEqual(readResultLines(log(INIT, result({ result: 'first' }), INIT, result({ result: 'second' }), '')),
    { text: 'second', error: null });
  assert.deepEqual(readResultLines(log(result({ result: 'a' }), result())), { text: null, error: null });
  assert.deepEqual(readResultLines(log(result({ result: '' }))), { text: '', error: null });
  assert.deepEqual(readResultLines(log(result({ result: 7 }))), { text: null, error: null });
});

test('no file and no result line give no last message', () => {
  assert.deepEqual(readResultLines(path.join(os.tmpdir(), 'no-such-file.jsonl')), { text: null, error: null });
  assert.deepEqual(readResultLines(log(INIT, '')), { text: null, error: null });
  assert.deepEqual(readResultLines(log('')), { text: null, error: null });
});

test('an error in any result line is kept, also when a later one succeeds', () => {
  const failed = result({ is_error: true, subtype: 'error_during_execution' });
  assert.deepEqual(readResultLines(log(failed, result({ result: 'ok' }))),
    { text: 'ok', error: 'result line 1 of 2 reports an error (error_during_execution)' });
  assert.deepEqual(readResultLines(log(result({ result: 'ok' }), result({ is_error: true, result: 'API Error' }))),
    { text: 'API Error', error: 'result line 2 of 2 reports an error (success): API Error' });
  assert.equal(readResultLines(log(failed, failed)).error, 'result line 1 of 2 reports an error (error_during_execution)');
  assert.equal(readResultLines(log(JSON.stringify({ type: 'result', is_error: true }))).error,
    'result line 1 of 1 reports an error (no subtype)');
  assert.equal(readResultLines(log(result({ is_error: 'true' }))).error, null);
  // Every line is parsed: a type written with an escape is still the type.
  assert.deepEqual(readResultLines(log('{"type":"res\\u0075lt","is_error":true}', result({ result: 'ok' }))),
    { text: 'ok', error: 'result line 1 of 2 reports an error (no subtype)' });
});

test('the reason for an error has the text of its own line', () => {
  const reasonOf = (fields) => readResultLines(log(result({ is_error: true, ...fields }), result({ result: 'later' }))).error;
  const start = 'result line 1 of 2 reports an error';
  // A failed request: the text is the line's result. A failed run: its list of errors.
  assert.equal(reasonOf({ result: 'There is an issue with the selected model.' }),
    `${start} (success): There is an issue with the selected model.`);
  assert.equal(reasonOf({ subtype: 'error_during_execution', errors: ['first', 'second'] }),
    `${start} (error_during_execution): first; second`);
  assert.equal(reasonOf({ subtype: 'error_max_turns', errors: [] }), `${start} (error_max_turns)`);
  // What is no text is left out, and the text stays on one line.
  assert.equal(reasonOf({ result: '  ' }), `${start} (success)`);
  assert.equal(reasonOf({ result: 7, errors: 'no list' }), `${start} (success)`);
  assert.equal(reasonOf({ subtype: 'error_during_execution', errors: [7, 'only this', null] }),
    `${start} (error_during_execution): only this`);
  assert.equal(reasonOf({ result: ' two\nlines \r\n here ' }), `${start} (success): two lines here`);
  assert.equal(reasonOf({ subtype: 'error_during_execution', result: '', errors: ['', 'the second'] }),
    `${start} (error_during_execution): the second`);
  // A long text is cut after 500 characters.
  assert.equal(reasonOf({ result: 'x'.repeat(501) }), `${start} (success): ${'x'.repeat(500)}…`);
  assert.equal(reasonOf({ result: 'x'.repeat(500) }), `${start} (success): ${'x'.repeat(500)}`);
  // The cut leaves no half of a character that takes two places.
  assert.equal(reasonOf({ result: `${'x'.repeat(499)}\u{1F600}y` }), `${start} (success): ${'x'.repeat(499)}…`);
});

test('only a line of its own is a result line', () => {
  const nested = JSON.stringify({ type: 'user', note: { type: 'result', is_error: true, result: 'x' } });
  const quoted = JSON.stringify({ type: 'assistant', text: result({ is_error: true, result: 'x' }) });
  assert.deepEqual(readResultLines(log(nested, quoted, '[1]', 'null', '"result"')), { text: null, error: null });
});

test('a last line that was cut off is ignored', () => {
  assert.deepEqual(readResultLines(log(result({ result: 'done' }), '{"type":"result","is_err')), { text: 'done', error: null });
});

test('a line of many megabytes, CRLF, and a character across the edge of a chunk', () => {
  const big = JSON.stringify({ type: 'user', content: 'x'.repeat(8 * 2 ** 20) });
  assert.equal(readResultLines(log(big, result({ result: 'after' }))).text, 'after');
  assert.equal(readResultLines(log(`${result({ result: 'crlf' })}\r`, '')).text, 'crlf');
  // The first euro sign, 3 bytes, starts at the last byte of the first chunk of 64 KiB.
  const text = `${'a'.repeat(65471)}${'€'.repeat(40)}`;
  assert.equal(Buffer.from(result({ result: text })).indexOf('€'), 65535);
  assert.equal(readResultLines(log(result({ result: text }))).text, text);
});

test('readWhole gives the text, or null without a file', () => {
  assert.equal(readWhole(log('one', 'two')), 'one\ntwo');
  assert.equal(readWhole(path.join(os.tmpdir(), 'no-such-file.txt')), null);
  assert.throws(() => readWhole(os.tmpdir()), { code: 'EISDIR' });
});

test('a line that cannot be made a string is an error of the reader, and no line to skip', (t) => {
  // Node cannot hold a line of 512 MiB as a string. The same failure, without such a file.
  const tooLong = Buffer.prototype.toString;
  t.mock.method(Buffer.prototype, 'toString', function toString(...args) {
    if (this.includes('"too long to decode"')) {
      throw Object.assign(new Error('Cannot create a string longer than 0x1fffffe8 characters'), { code: 'ERR_STRING_TOO_LONG' });
    }
    return tooLong.apply(this, args);
  });
  const failed = result({ is_error: true, subtype: 'error_during_execution', note: 'too long to decode' });
  const file = log(result({ result: 'Review 1 of the spec: approved. P0: 0, P1: 0, P2: 0, P3: 0.' }), failed, '');
  assert.throws(() => readResultLines(file),
    new RegExp(`^Error: a line of ${Buffer.byteLength(failed)} bytes in the reviewer's events cannot be read: Cannot create a string longer`));
});

test('a line that is no JSON is still skipped', () => {
  assert.deepEqual(readResultLines(log(result({ result: 'a' }), '{"type":"result","is_error":true', '')), { text: 'a', error: null });
});

