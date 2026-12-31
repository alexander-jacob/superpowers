'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const root = path.resolve(__dirname, '../..');
const { closingLines } = require(path.join(root, 'skills/external-review/scripts/lib/closing-line.cjs'));

const LINE = 'Review 2 of the plan: changes-required. P0: 0, P1: 0, P2: 1, P3: 1.';
const PARSED = { round: 2, phase: 'plan', verdict: 'changes-required', open: { P0: 0, P1: 0, P2: 1, P3: 1 } };
test('plain, and with marks of emphasis', () => {
  for (const line of [LINE,
    'Review 2 of the plan: **changes-required**. P0: 0, P1: 0, P2: 1, P3: 1.',
    '**Review 2 of the plan: changes-required.** P0: 0, P1: 0, P2: 1, P3: 1.',
    'Review 2 of the plan: `changes-required`. P0: 0, P1: 0, P2: 1, P3: 1.',
    '_Review 2 of the plan: changes-required. P0: 0, P1: 0, P2: 1, P3: 1._',
    'Review 2 of the plan: ***changes-required***. P0: 0, P1: 0, P2: 1, P3: 1.',
    'Review 2 of the plan: **_changes-required_**. P0: 0, P1: 0, P2: 1, P3: 1.',
    '**Review 2 of the plan: _changes-required_**. P0: 0, P1: 0, P2: 1, P3: 1.',       // two spans end together
    '**_Review 2 of the plan: changes-required_. P0: 0, P1: 0, P2: 1, P3: 1.**']) {    // two spans start together
    assert.deepEqual(closingLines(line), [PARSED]);
  }
});
test('every phase, both verdicts, and numbers of two digits', () => {
  const cases = [
    ['Review 1 of the spec: approved. P0: 0, P1: 0, P2: 0, P3: 0.',
      { round: 1, phase: 'spec', verdict: 'approved', open: { P0: 0, P1: 0, P2: 0, P3: 0 } }],
    ['Review 10 of the plan: approved. P0: 0, P1: 0, P2: 0, P3: 12.',
      { round: 10, phase: 'plan', verdict: 'approved', open: { P0: 0, P1: 0, P2: 0, P3: 12 } }],
    ['Review 12 of the implementation: changes-required. P0: 10, P1: 0, P2: 11, P3: 25.',
      { round: 12, phase: 'implementation', verdict: 'changes-required', open: { P0: 10, P1: 0, P2: 11, P3: 25 } }],
  ];
  for (const [line, parsed] of cases) assert.deepEqual(closingLines(line), [parsed], line);
});
test('inside a longer message, with CRLF and trailing spaces', () => {
  assert.deepEqual(closingLines(`Done.\r\n\r\n${LINE}  \r\nWritten to docs/x.md.\r\nTell the author session that the review is done.\r\n`), [PARSED]);
});
test('twice is two', () => assert.equal(closingLines(`${LINE}\n${LINE}`).length, 2));
test('the plain line and a nested-emphasis one together are two', () => {
  for (const nested of ['Review 2 of the plan: ***changes-required***. P0: 0, P1: 0, P2: 1, P3: 1.',
    '**Review 2 of the plan: _changes-required_**. P0: 0, P1: 0, P2: 1, P3: 1.',
    '**_Review 2 of the plan: changes-required_. P0: 0, P1: 0, P2: 1, P3: 1.**']) {
    assert.equal(closingLines(`${LINE}\n${nested}`).length, 2, nested);
  }
});
test('a mark inside a word, or one without its partner, is no emphasis', () => {
  for (const text of ['Review 2 of the plan: changes-requi_red. P0: 0, P1: 0, P2: 1, P3: 1.',
    'Review 1 of the spec: appro_ved. P0: 0, P1: 0, P2: 0, P3: 0.',
    'Review 2 of the plan: **changes-required. P0: 0, P1: 0, P2: 1, P3: 1.',
    'Review 2 of the plan: changes-required*. P0: 0, P1: 0, P2: 1, P3: 1.',
    'Review 2 of the plan: changes-required. P0: 0, P1: 0, P2: 1*, P3: 1.',
    'Review 2 of the plan: changes-required. P0: 0, P1: 0, P2: *1, P3: 1.',
    'Review 2 of the plan: **changes-required__. P0: 0, P1: 0, P2: 1, P3: 1.',
    'Review 2 of the plan: **_changes-required**_. P0: 0, P1: 0, P2: 1, P3: 1.',
    'Re*view 2 of the plan: changes-required. P0: 0, P1: 0, P2: 1, P3: 1.']) {
    assert.deepEqual(closingLines(text), [], text);
  }
});
test('everything else has to fit', () => {
  for (const text of ['', 'skill-mismatch: this CLI runs external-review 81c2d07e55aa, the command expects 3f9a2c1b04de.',
    'Review 2 of the plan: changes-required.', 'Review two of the plan: approved. P0: 0, P1: 0, P2: 0, P3: 0.',
    'Review 2 of the code: approved. P0: 0, P1: 0, P2: 0, P3: 0.', 'Review 2 of the plan: fine. P0: 0, P1: 0, P2: 0, P3: 0.',
    `Summary: ${LINE}`, 'Review 2 of the plan: approved. P0: 0, P1: 0, P2: 0.']) {
    assert.deepEqual(closingLines(text), []);
  }
});

test('a review of a document', () => {
  assert.deepEqual(closingLines('Review 2 of the document: approved. P0: 0, P1: 0, P2: 0, P3: 1.'),
    [{ round: 2, phase: 'document', verdict: 'approved', open: { P0: 0, P1: 0, P2: 0, P3: 1 } }]);
});
