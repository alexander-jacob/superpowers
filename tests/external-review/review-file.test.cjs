'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const { makeRepo, reviewText } = require('./helpers/repo.cjs');

const root = path.resolve(__dirname, '../..');
const scripts = path.join(root, 'skills/external-review/scripts');
const {
  outsideFences, parseReview, isAnswered, validateReview,
} = require(path.join(scripts, 'lib/review-file.cjs'));
const { DOCUMENT_PHASE } = require(path.join(scripts, 'lib/request.cjs'));

const COMMIT = 'a'.repeat(40);
const BASE = 'b'.repeat(40);
const same = (a, b) => a === b;

const f = (severity, title = 'A finding') => ({ severity, title });
const row = (id, status) => ({ id, status });
const text = (opts = {}) => reviewText({
  phase: 'spec', round: 1, commit: COMMIT, verdict: 'approved', ...opts,
});
const expected = (opts = {}) => ({ phase: 'spec', round: 1, commit: COMMIT, ...opts });
const validate = (input, { want = expected(), previous = null, sameCommit = same } = {}) =>
  validateReview(parseReview(input), want, previous, sameCommit);

// A round 1 review and the response to it; decisions are by finding number.
function previousReview(findings, decisions = {}) {
  const rows = Object.entries(decisions)
    .map(([finding, decision]) => ({ finding: Number(finding), decision }));
  return parseReview(text({ verdict: 'changes-required', findings, response: { rows } }));
}

const second = (opts) => text({ round: 2, ...opts });
const validateSecond = (input, previous) =>
  validate(input, { want: expected({ round: 2 }), previous });

function oneError(errors, pattern) {
  assert.equal(errors.length, 1, errors.join('\n'));
  assert.match(errors[0], pattern);
}

const lineOf = (input, wanted) => input.split('\n').indexOf(wanted) + 1;

// Inserts a block before the second finding.
const between = (input, block) => input.replace('\n### 2.', () => `\n${block}\n\n### 2.`);

const EXAMPLE = [
  '<!-- author-response -->',
  '## Antwort des Autors',
  '',
  '| Finding | Decision | Where or why |',
  '|---|---|---|',
  '| 1 | fixed | Abschnitt 6 |',
  '',
  'reopens: spec, plan',
].join('\n');

test('reviewText writes the header, the recheck, the findings and the response in that order', () => {
  const lines = text({
    phase: 'implementation', round: 2, base: BASE, verdict: 'changes-required',
    findings: [f('P2', 'Title')], recheck: [row('1.1', 'open: 1')], upheld: ['1.1'], response: true,
  }).split('\n');
  assert.deepEqual(lines.slice(0, 9), [
    '---',
    'phase: implementation',
    'round: 2',
    `commit: ${COMMIT}`,
    `base: ${BASE}`,
    'verdict: changes-required',
    'open: { P0: 0, P1: 0, P2: 1, P3: 0 }',
    'upheld: ["1.1"]',
    '---',
  ]);
  const at = ['<!-- recheck -->', '| 1.1 | open: 1 | Checked. |', '### 1. P2 · Title', '<!-- author-response -->']
    .map((line) => lines.indexOf(line));
  assert.ok(at[0] > 8);
  assert.deepEqual(at, [...at].sort((a, b) => a - b));
});

test('parses the header, the findings and the recheck', () => {
  const input = second({
    verdict: 'changes-required', findings: [f('P2', 'Title')], recheck: [row('1.1', 'open: 1')],
  });
  const parsed = parseReview(input);
  assert.deepEqual(parsed.errors, []);
  assert.deepEqual(parsed.header, {
    phase: 'spec', round: 2, commit: COMMIT, verdict: 'changes-required',
    open: { P0: 0, P1: 0, P2: 1, P3: 0 }, upheld: [],
  });
  assert.deepEqual(parsed.findings,
    [{ number: 1, severity: 'P2', title: 'Title', line: lineOf(input, '### 1. P2 · Title') }]);
  assert.deepEqual(parsed.recheck, [{ id: '1.1', status: 'open', carriedBy: 1 }]);
  assert.equal(parsed.response, null);
});

test('comments in header lines are ignored', () => {
  const input = text().replace(`commit: ${COMMIT}`, `commit: ${COMMIT}   # reviewed head`);
  assert.deepEqual(validate(input), []);
});

test('a header that is missing, unterminated or malformed is invalid', () => {
  oneError(validate('# Review\n'), /header/);
  oneError(validate('---\nphase: spec\n'), /header/);
  const broken = [
    [/^phase: spec$/m, 'phase: design', /phase/],
    [/^round: 1$/m, 'round: one', /round/],
    [/^commit: .*$/m, 'commit: HEAD', /commit/],
    [/^verdict: approved$/m, 'verdict: ok', /verdict/],
    [/^open: .*$/m, 'open: { P0: 0, P1: 0, P2: 0 }', /open/],
    [/^upheld: .*$/m, 'upheld: [1.1]', /upheld/],
    [/^upheld: .*$/m, '', /upheld/],
    [/^round: 1$/m, 'round: 1\nround: 1', /twice/],
  ];
  for (const [pattern, replacement, message] of broken) {
    oneError(validate(text().replace(pattern, replacement)), message);
  }
});

test('round 1, valid', () => {
  const input = text({ verdict: 'changes-required', findings: [f('P2'), f('P2'), f('P3')] });
  assert.deepEqual(validate(input), []);
});

test('approved with one P3', () => {
  assert.deepEqual(validate(text({ findings: [f('P3')] })), []);
});

test('P3 only but changes-required', () => {
  oneError(validate(text({ verdict: 'changes-required', findings: [f('P3')] })), /verdict/);
});

test('P2 but approved', () => {
  oneError(validate(text({ findings: [f('P2')] })), /verdict/);
});

test('open does not match headings', () => {
  const input = text({
    verdict: 'changes-required', findings: [f('P2'), f('P2')], open: { P0: 0, P1: 0, P2: 1, P3: 0 },
  });
  oneError(validate(input), /open.*P2/);
});

test('wrong phase, wrong round', () => {
  oneError(validate(text({ phase: 'plan' })), /phase/);
  oneError(validate(text({ round: 3 })), /round/);
});

test('commit differs', () => {
  const [error, ...rest] = validate(text(), { want: expected({ commit: BASE }), sameCommit: () => false });
  assert.deepEqual(rest, []);
  assert.ok(error.includes(COMMIT) && error.includes(BASE), error);
  assert.doesNotMatch(error, /names no commit/);
});

test('commit unknown', () => {
  oneError(validate(text(), { sameCommit: () => null }), /names no commit/);
});

test('base missing on implementation, base present on spec', () => {
  const want = expected({ phase: 'implementation', base: BASE });
  oneError(validate(text({ phase: 'implementation' }), { want }), /base/);
  oneError(validate(text({ base: BASE })), /base/);
});

test('wrong base', () => {
  const want = expected({ phase: 'implementation', base: BASE });
  oneError(validate(text({ phase: 'implementation', base: COMMIT }), { want }), /base/);
});

test('unknown header key', () => {
  oneError(validate(text().replace('---\n', '---\nreviewer: x\n')), /reviewer/);
});

test('recheck missing in round 2', () => {
  oneError(validateSecond(second(), previousReview([])), /recheck.*missing/i);
});

test('round 2 without the previous review is invalid', () => {
  const errors = validateSecond(second({ recheck: [] }), null);
  oneError(errors, /previous review/);
});

test('recheck lacks a row', () => {
  const previous = previousReview([f('P2'), f('P2'), f('P3')]);
  const input = second({ recheck: [row('1.1', 'resolved'), row('1.3', 'resolved')] });
  oneError(validateSecond(input, previous), /1\.2/);
});

test('recheck with an extra or repeated row', () => {
  const previous = previousReview([f('P2')]);
  const extra = second({ recheck: [row('1.1', 'resolved'), row('1.2', 'resolved')] });
  oneError(validateSecond(extra, previous), /1\.2/);
  const twice = second({ recheck: [row('1.1', 'resolved'), row('1.1', 'resolved')] });
  oneError(validateSecond(twice, previous), /1\.1/);
});

// A second round whose recheck table is exactly these lines.
const withTable = (...lines) =>
  second({ recheck: [] }).replace(/(<!-- recheck -->\n)(?:\|.*\n)+/, (all, marker) => `${marker}${lines.join('\n')}\n`);
const TITLES = '| Finding | Status | Result |';

test('recheck table without rows, for a previous round without findings', () => {
  for (const separator of ['|---|---|---|', '| :-- | :-: | --: |', '|-|-|-']) {
    assert.deepEqual(validateSecond(withTable(TITLES, separator), previousReview([])), [], separator);
  }
});

test('recheck table without a heading row and a separator row', () => {
  const line = '| 1.99 | open: 7 | unresolved |';
  for (const lines of [
    [line],
    [line, line],
    [line, '|---|---|---|'],
    [TITLES],
    [TITLES, line],
    [TITLES, '|---|---|'],
    [TITLES, '|---|---|--x|'],
    [TITLES, '', '|---|---|---|'],
    ['|---|---|---|', '|---|---|---|'],
    ['| Finding |', '|---|'],
  ]) {
    oneError(validateSecond(withTable(...lines), previousReview([])), /^recheck line \d+: .*heading row and a separator row/);
  }
});

test('recheck table without a heading does not lose its rows in silence', () => {
  const errors = validateSecond(withTable('| 1.1 | resolved | x |', '| 1.2 | resolved | x |'), previousReview([f('P2'), f('P2')]));
  assert.match(errors[0], /heading row and a separator row/);
});

test('recheck with an unknown status', () => {
  const errors = validateSecond(second({ recheck: [row('1.1', 'done')] }), previousReview([f('P2')]));
  assert.match(errors[0], /done/);
});

test('recheck open: 2 without finding 2', () => {
  const input = second({
    verdict: 'changes-required', findings: [f('P2')], recheck: [row('1.1', 'open: 2')],
  });
  oneError(validateSecond(input, previousReview([f('P2')])), /open: 2/);
});

test('all fixes worked, nothing new', () => {
  const input = second({ recheck: [row('1.1', 'resolved'), row('1.2', 'resolved')] });
  assert.deepEqual(validateSecond(input, previousReview([f('P2'), f('P2')])), []);
});

test('approved but recheck says open', () => {
  const input = second({ findings: [f('P2')], recheck: [row('1.1', 'open: 1')] });
  oneError(validateSecond(input, previousReview([f('P2')], { 1: 'fixed' })), /verdict/);
});

test('upheld "1.1" and "1.10"', () => {
  const tenFindings = Array.from({ length: 10 }, () => f('P2'));
  const previous = previousReview(tenFindings, { 1: 'rejected', 10: 'rejected' });
  const recheck = tenFindings.map((_, i) => {
    const status = { 0: 'open: 1', 9: 'open: 2' }[i] ?? 'resolved';
    return row(`1.${i + 1}`, status);
  });
  const review = (upheld) => second({
    verdict: 'changes-required', findings: [f('P2'), f('P2')], recheck, upheld,
  });
  assert.deepEqual(validateSecond(review(['1.1', '1.10']), previous), []);
  const errors = validateSecond(review(['1.2', '1.10']), previous);
  assert.ok(errors.some((e) => e.includes('1.1 ')), errors.join('\n'));
  assert.ok(errors.some((e) => e.includes('1.2')), errors.join('\n'));
});

function disputed(decision, { status = 'open: 1', upheld = [], verdict = 'changes-required', findings = [f('P2')], number = 3 } = {}) {
  const previous = previousReview([f('P2'), f('P2'), f('P2')], { [number]: decision });
  const recheck = [1, 2, 3].map((n) => row(`1.${n}`, n === number ? status : 'resolved'));
  return validateSecond(second({ verdict, findings, recheck, upheld }), previous);
}

test('upheld missing', () => {
  oneError(disputed('rejected'), /upheld.*1\.3/);
});

test('upheld listed but only a failed fix', () => {
  oneError(disputed('fixed', { upheld: ['1.3'] }), /upheld.*1\.3/);
});

test('a rejected finding carried on as P3 is not upheld', () => {
  assert.deepEqual(disputed('rejected', { findings: [f('P3')], verdict: 'approved' }), []);
});

test('ruling accepted', () => {
  assert.deepEqual(
    disputed('rejected', { number: 2, status: 'ruled', findings: [], verdict: 'approved' }), []);
});

test('required fix failed', () => {
  assert.deepEqual(disputed('fixed', { number: 2 }), []);
  oneError(disputed('fixed', { number: 2, verdict: 'approved' }), /verdict/);
});

test('CRLF and trailing spaces', () => {
  const input = second({
    verdict: 'changes-required', findings: [f('P2')], recheck: [row('1.1', 'open: 1')],
    response: { rows: [{ finding: 1, decision: 'fixed' }] },
  }).split('\n').map((line) => `${line}  `).join('\r\n');
  assert.deepEqual(validateSecond(input, previousReview([f('P2')], { 1: 'fixed' })), []);
  assert.equal(isAnswered(input), true);
  assert.equal(parseReview(input).response.rows.length, 1);
});

test('almost a finding', () => {
  const input = text({ findings: [f('P2', 'title')], verdict: 'changes-required' })
    .replace('P2 · title', 'P2 - title');
  const errors = validate(input);
  assert.ok(errors.some((e) => e.includes('### 1. P2 - title') && e.includes('### N. P<0-3> · <title>')),
    errors.join('\n'));
});

test('numbering gap', () => {
  const input = text({ verdict: 'changes-required', findings: [f('P2'), f('P2')] })
    .replace('### 2.', '### 3.');
  oneError(validate(input), /number/);
});

test('response parsed', () => {
  const parsed = parseReview(text({
    findings: [f('P2'), f('P2'), f('P3')],
    response: {
      rows: [
        { finding: 1, decision: 'fixed' },
        { finding: 2, decision: 'rejected' },
        { finding: 3, decision: 'declined' },
      ],
      records: ['reopens: spec, plan', 'keeps: spec (wording only)'],
    },
  }));
  assert.deepEqual(parsed.response.rows, [
    { finding: 1, decision: 'fixed' },
    { finding: 2, decision: 'rejected' },
    { finding: 3, decision: 'declined' },
  ]);
  const records = parsed.response.records.map(({ line, ...record }) => record);
  assert.deepEqual(records, [
    { kind: 'reopens', phases: ['spec', 'plan'], reason: '' },
    { kind: 'keeps', phases: ['spec'], reason: 'wording only' },
  ]);
  assert.deepEqual(parsed.responseErrors, []);
});

test('unknown decisions and phases are response errors', () => {
  const input = text({
    findings: [f('P3')],
    response: { rows: [{ finding: 1, decision: 'done' }], records: ['reopens: design'] },
  });
  const parsed = parseReview(input);
  assert.deepEqual(parsed.response, { rows: [], records: [] });
  assert.equal(parsed.responseErrors.length, 2);
  assert.deepEqual(validate(input), []);
});

test('response with no findings', () => {
  assert.deepEqual(parseReview(text({ response: true })).response, { rows: [], records: [] });
});

test('a finding heading below the marker', () => {
  const input = `${text({ response: true })}\n### 1. P2 · late\n`;
  assert.deepEqual(parseReview(input).findings, []);
  assert.deepEqual(validate(input), []);
});

function assertQuoted(block) {
  const input = between(text({ verdict: 'changes-required', findings: [f('P2'), f('P2')] }), block);
  const parsed = parseReview(input);
  assert.deepEqual(validate(input), []);
  assert.equal(parsed.findings.length, 2);
  assert.equal(parsed.response, null);
  assert.equal(isAnswered(input), false);
}

test('a quoted response example between two findings', () => {
  assertQuoted(`\`\`\`\n${EXAMPLE}\n\`\`\``);
});

test('the same example in a longer fence', () => {
  assertQuoted(`\`\`\`\`markdown\n\`\`\`\n${EXAMPLE}\n\`\`\`\n\`\`\`\``);
});

test('a quoted finding heading', () => {
  const input = `${text()}\n\`\`\`\n### 1. P2 · x\n\`\`\`\n`;
  assert.deepEqual(parseReview(input).findings, []);
  assert.deepEqual(validate(input), []);
});

const OPEN_EXAMPLE = `\`\`\`\`\n${EXAMPLE}\n\`\`\``;
const unclosed = () => `${text()}\n${OPEN_EXAMPLE}\n`;
const corrected = () => `${text()}\n${OPEN_EXAMPLE}\`\n`;
const answered = () => `${corrected()}\n<!-- author-response -->\nNothing to answer.\n`;

test('unclosed fence', () => {
  const line = lineOf(unclosed(), '````');
  assert.deepEqual(validate(unclosed()), [`the code block opened in line ${line} is never closed`]);
  assert.deepEqual(validate(corrected()), []);
});

test('response after a corrected fence', () => {
  assert.equal(isAnswered(answered()), true);
  assert.deepEqual(parseReview(answered()).response, { rows: [], records: [] });
});

test('unclosed fence in the response', () => {
  const input = `${answered()}\n~~~\nA line.\n`;
  const parsed = parseReview(input);
  assert.deepEqual(parsed.errors, []);
  assert.deepEqual(validate(input), []);
  assert.equal(isAnswered(input), true);
  assert.equal(parsed.header.verdict, 'approved');
  assert.deepEqual(parsed.responseErrors,
    [`the code block opened in line ${lineOf(input, '~~~')} is never closed`]);
});

test('fence closed only by a matching run', () => {
  const blocks = [
    ['~~~', '```', '### 1. P2 · inside', '~~~'],
    ['````', '```js', '### 1. P2 · inside', '````'],
    ['```', '``', '``` not a close', '### 1. P2 · inside', '```'],
  ];
  for (const block of blocks) {
    const input = [...block, '### 1. P2 · after', ''].join('\n');
    assert.deepEqual(parseReview(input).findings.map((x) => x.title), ['after'], block.join(' / '));
  }
});

test('triple-backticked inline code at the start of a line opens no block', () => {
  const input = ['```x``` is inline code.', '### 1. P2 · after', ''].join('\n');
  const parsed = parseReview(`${text({ verdict: 'changes-required' })}\n${input}`);
  assert.deepEqual(parsed.findings.map((x) => x.title), ['after']);
  assert.ok(!parsed.errors.some((e) => e.includes('never closed')), parsed.errors.join('\n'));
  assert.equal(outsideFences('~~~ a `b`\nc').unclosedAt, 1);
});

test('outsideFences gives the lines outside fences and the unclosed opening line', () => {
  assert.deepEqual(outsideFences('a  \r\n   ```sh\r\nb\r\n```\r\n    ```\r\nc'), {
    lines: [{ text: 'a', line: 1 }, { text: '    ```', line: 5 }, { text: 'c', line: 6 }],
    unclosedAt: null,
  });
  assert.deepEqual(outsideFences('a\n~~~\nb'), { lines: [{ text: 'a', line: 1 }], unclosedAt: 2 });
});

test('keeps with and without a reason', () => {
  const records = ['keeps: spec (wording only)', 'keeps: spec', 'keeps: spec ()'];
  const input = text({ response: { records } });
  const parsed = parseReview(input);
  assert.deepEqual(parsed.response.records.map((r) => r.reason), ['wording only', '', '']);
  assert.equal(parsed.responseErrors.length, 2);
  const [, bare, empty] = parsed.response.records;
  assert.ok(parsed.responseErrors[0].includes(`line ${bare.line}`), parsed.responseErrors[0]);
  assert.ok(parsed.responseErrors[1].includes(`line ${empty.line}`), parsed.responseErrors[1]);
  assert.deepEqual(parsed.errors, []);
  assert.deepEqual(validate(input), []);
});

// --- Faults in a response ---

const HEADING = ['| Finding | Decision | Where or why |', '|---|---|---|'];
const responding = (findings, lines, opts = {}) => `${text({
  verdict: findings.some((x) => x.severity !== 'P3') ? 'changes-required' : 'approved', findings, response: true, ...opts,
})}\n${lines.join('\n')}\n`;

// The response errors of these table rows, none of which touches the review.
function rowErrors(findings, rows) {
  const input = responding(findings, [...HEADING, ...rows]);
  assert.deepEqual(validate(input), []);
  return parseReview(input).responseErrors;
}

test('response, a finding without a row', () => {
  oneError(rowErrors([f('P2'), f('P3')], ['| 1 | fixed | x |']), /no row for finding 2/);
  const noTable = parseReview(text({ findings: [f('P3')], response: true }));
  oneError(noTable.responseErrors, /no row for finding 1/);
  const noPipes = responding([f('P3')], ['Finding | Decision | Why', '---|---|---', '1 | fixed | x']);
  oneError(parseReview(noPipes).responseErrors, /no row for finding 1/);
});

test('response, two rows for a finding', () => {
  oneError(rowErrors([f('P2')], ['| 1 | fixed | x |', '| 1 | rejected | y |']), /more than one row for finding 1/);
});

test('response, a row that names no finding of the review', () => {
  oneError(rowErrors([f('P2')], ['| 1 | fixed | x |', '| 2 | fixed | y |']), /finding 2/);
  oneError(rowErrors([f('P2')], ['| 1 | fixed | x |', '| | fixed | y |']), /bare number/);
  const errors = rowErrors([f('P2')], ['| 1.1 | fixed | x |']);
  assert.equal(errors.length, 2, errors.join('\n'));
  assert.match(errors[0], /"1\.1".*bare number/);
  assert.match(errors[1], /no row for finding 1/);
});

test('response, declined is for P3 only', () => {
  for (const severity of ['P0', 'P1', 'P2']) {
    oneError(rowErrors([f(severity)], ['| 1 | declined | x |']), new RegExp(`declined.*finding 1 is ${severity}`));
  }
  assert.deepEqual(rowErrors([f('P3')], ['| 1 | declined | x |']), []);
});

test('response, a row in the wrong form is reported and still read', () => {
  for (const [line, pattern] of [
    ['| **1** | rejected | x |', /"\*\*1\*\*".*bare number/],
    ['| #1 | rejected | x |', /"#1".*bare number/],
    ['| 1. | rejected | x |', /"1\.".*bare number/],
    ['| 1 | **rejected** | x |', /"\*\*rejected\*\*" must be/],
    ['| 1 | Rejected | x |', /"Rejected" must be/],
  ]) {
    oneError(rowErrors([f('P2')], [line]), pattern);
    const parsed = parseReview(responding([f('P2')], [...HEADING, line]));
    assert.deepEqual(parsed.response.rows, [{ finding: 1, decision: 'rejected' }], line);
  }
  assert.deepEqual(parseReview(responding([f('P2')], [...HEADING, '| 1 | not fixed | x |'])).response.rows, []);
});

test('response, a line that is almost a record', () => {
  for (const line of ['- reopens: spec', 'Reopens: spec', '**reopens:** spec', '  reopens: spec', '> keeps: spec (x)',
    '`keeps: spec (x)`', 'reopens:spec', 'reopens : spec', 'reopens:', 'reopen: spec', '1. keeps: spec (x)']) {
    const input = responding([], [line]);
    const parsed = parseReview(input);
    oneError(parsed.responseErrors, /reopens: <phase>/);
    assert.ok(parsed.responseErrors[0].includes(`"${line.trimEnd()}"`), line);
    assert.deepEqual(parsed.response.records, []);
    assert.deepEqual(validate(input), []);
  }
  for (const line of ['This change reopens: nothing.', '| 1 | reopens: spec |', 'The author keeps it.']) {
    assert.deepEqual(parseReview(responding([], [line])).responseErrors, [], line);
  }
  assert.deepEqual(parseReview(responding([], ['```', '- reopens: spec', '```'])).responseErrors, []);
});

// Round 2 after a faulty response to three findings; `carried` is the one
// that round 2 carries on as its finding 1.
function afterResponse(rows, carried, upheld, severities = ['P2', 'P2', 'P3']) {
  const previous = parseReview(responding(severities.map((s) => f(s)), [...HEADING, ...rows]));
  const recheck = [1, 2, 3].map((n) => row(`1.${n}`, n === carried ? 'open: 1' : 'resolved'));
  return validateSecond(second({ verdict: 'changes-required', findings: [f('P2')], recheck, upheld }), previous);
}

test('upheld after a malformed row that says rejected', () => {
  const rows = ['| **1** | rejected | x |', '| 2 | declined | y |'];
  assert.deepEqual(afterResponse(rows, 1, ['1.1']), []);
  oneError(afterResponse(rows, 1, []), /upheld must list 1\.1/);
});

test('upheld after a response without one usable decision may list the finding or not', () => {
  const cases = {
    'no row': ['| 2 | fixed | x |', '| 3 | fixed | x |'],
    'two decisions': ['| 1 | fixed | x |', '| 1 | rejected | x |'],
    'unknown decision': ['| 1 | disputed | x |'],
    'declined P2': ['| 1 | declined | x |'],
  };
  for (const [name, rows] of Object.entries(cases)) {
    for (const upheld of [['1.1'], []]) assert.deepEqual(afterResponse(rows, 1, upheld), [], name);
  }
});

test('upheld stays strict where the decision is clear', () => {
  oneError(afterResponse(['| 1 | **fixed** | x |'], 1, ['1.1']), /upheld lists 1\.1/);
  oneError(afterResponse(['| 3 | declined | x |'], 3, ['1.3']), /upheld lists 1\.3/);
  oneError(afterResponse(['| 1 | rejected | x |', '| 1 | rejected | y |'], 1, []), /upheld must list 1\.1/);
  oneError(afterResponse([], 1, ['1.2', '1.1']), /upheld lists 1\.2/);
});

// The phase names that the records of a review file may use, by the file's name.
const phasesOf = (name) => (/^document-review-\d+\.md$/.test(path.basename(name)) ? [DOCUMENT_PHASE] : undefined);

test('phasesOf picks the names by the file', () => {
  const answered = (record) => text({ phase: 'spec', response: { records: [record] } });
  const errorsOf = (name, record) => parseReview(answered(record), phasesOf(name)).responseErrors;
  assert.deepEqual(errorsOf('shared/document-review-1.md', 'keeps: document (wording only)'), []);
  assert.equal(errorsOf('shared/document-review-1.md', 'keeps: spec, document (wording only)').length, 1);
  assert.deepEqual(errorsOf('shared/review-1.md', 'keeps: spec (wording only)'), []);
  assert.equal(errorsOf('shared/review-1.md', 'keeps: document (wording only)').length, 1);
});

test('real files have no response errors', () => {
  for (const folder of ['specs', 'plans']) {
    const dir = path.join(root, 'review/docs/superpowers', folder);
    const files = fs.readdirSync(dir, { recursive: true }).filter((name) => /review-\d+\.md$/.test(name));
    assert.ok(files.length > 0, folder);
    for (const name of files) {
      const read = parseReview(fs.readFileSync(path.join(dir, name), 'utf8'), phasesOf(name));
      assert.deepEqual(read.responseErrors, [], name);
    }
  }
});

const SPECS = path.join(root, 'review/docs/superpowers/specs');
const realReview = (n) => parseReview(
  fs.readFileSync(path.join(SPECS, '2026-12-22-external-review-design', `review-${n}.md`), 'utf8'));
const validateReal = (n) => {
  const parsed = realReview(n);
  const { commit } = parsed.header;
  return validateReview(parsed, { phase: 'spec', round: n, commit }, realReview(n - 1), () => true);
};

test('real files', () => {
  for (const n of [3, 4, 5, 6, 7]) assert.deepEqual(validateReal(n), [], `review ${n}`);
  const records = realReview(4).response.records.map(({ line, reason, ...record }) => record);
  assert.deepEqual(records, [{ kind: 'reopens', phases: ['spec'] }]);
});

test('real files: review 2 predates the recheck table', () => {
  oneError(validateReal(2), /recheck.*missing/i);
});

const FILE = 'docs/spec/review-1.md';

function check(args) {
  const result = spawnSync(process.execPath, [path.join(scripts, 'check-review.cjs'), ...args],
    { encoding: 'utf8' });
  if (result.status !== 2) assert.equal(result.stderr, '');
  return { status: result.status, out: JSON.parse(result.stdout) };
}

const checkArgs = (repo, commit, { file = FILE, round = 1 } = {}) =>
  [file, '--phase', 'spec', '--round', String(round), '--commit', commit, '-C', repo.dir];

test('command line', () => {
  const repo = makeRepo();
  const commit = repo.head();
  repo.write(FILE, text({ commit }));
  const good = check(checkArgs(repo, commit));
  assert.equal(good.status, 0);
  assert.deepEqual(good.out, {
    valid: true, errors: [], verdict: 'approved', open: { P0: 0, P1: 0, P2: 0, P3: 0 },
    upheld: [], answered: false, responseErrors: [],
  });

  repo.write(FILE, text({ commit, findings: [f('P2')] }));
  const bad = check(checkArgs(repo, commit));
  assert.equal(bad.status, 1);
  assert.equal(bad.out.valid, false);

  const usage = check([FILE, '--phase', 'spec', '--commit', commit, '-C', repo.dir]);
  assert.equal(usage.status, 2);
  assert.equal(usage.out.valid, false);
});

test('command line, usage errors', () => {
  const repo = makeRepo();
  const commit = repo.head();
  repo.write(FILE, text({ commit }));
  const cases = [
    [],
    [...checkArgs(repo, commit), '--bogus'],
    [...checkArgs(repo, commit), '--base', commit],
    checkArgs(repo, 'nothing'),
    checkArgs(repo, commit, { round: 0 }),
    checkArgs(repo, commit, { round: 2 }),
    [FILE, '--phase', 'implementation', '--round', '1', '--commit', commit, '-C', repo.dir],
    [FILE, '--phase', 'spec', '--round', '1', '--commit', commit, '-C', path.join(repo.dir, 'none')],
  ];
  for (const args of cases) assert.equal(check(args).status, 2, args.join(' '));
});

test('command line, a missing review file is invalid', () => {
  const repo = makeRepo();
  const result = check(checkArgs(repo, repo.head()));
  assert.equal(result.status, 1);
  assert.match(result.out.errors[0], /cannot read/);
});

test('command line, unclosed fence', () => {
  const repo = makeRepo();
  const commit = repo.head();
  const input = unclosed().replace(COMMIT, commit);
  repo.write(FILE, input);
  const result = check(checkArgs(repo, commit));
  assert.equal(result.status, 1);
  oneError(result.out.errors, new RegExp(`line ${lineOf(input, '````')} is never closed`));
});

test('command line, response errors do not change the exit code', () => {
  const repo = makeRepo();
  const commit = repo.head();
  repo.write(FILE, text({ commit, response: { records: ['keeps: spec'] } }));
  const result = check(checkArgs(repo, commit));
  assert.equal(result.status, 0);
  assert.equal(result.out.answered, true);
  assert.equal(result.out.responseErrors.length, 1);
});

test('command line, the reproduced response is reported', () => {
  const repo = makeRepo();
  const commit = repo.head();
  repo.write(FILE, responding([f('P2'), f('P2'), f('P3')],
    [...HEADING, '| **1** | rejected | x |', '| 2 | declined | y |'], { commit }));
  const { status, out } = check(checkArgs(repo, commit));
  assert.equal(status, 0);
  assert.equal(out.valid, true);
  assert.equal(out.responseErrors.length, 3, out.responseErrors.join('\n'));
});

test('command line, short and full id', () => {
  const repo = makeRepo();
  const short = repo.head();
  const full = repo.git('rev-parse', 'HEAD');
  for (const [header, argument] of [[short, full], [full, short]]) {
    repo.write(FILE, text({ commit: header }));
    assert.equal(check(checkArgs(repo, argument)).status, 0);
  }
});

test('command line, unknown id', () => {
  const repo = makeRepo();
  repo.write(FILE, text({ commit: '0123abc' }));
  const result = check(checkArgs(repo, repo.head()));
  assert.equal(result.status, 1);
  oneError(result.out.errors, /names no commit/);
});

test('command line, earlier response edited locally', () => {
  const repo = makeRepo();
  const commit = repo.head();
  const first = text({
    commit, verdict: 'changes-required', findings: [f('P2')],
    response: { rows: [{ finding: 1, decision: 'rejected' }] },
  });
  const edited = first.replace('| 1 | rejected |', '| 1 | fixed |');
  repo.write(FILE, first);
  repo.commit('round 1');

  const file = 'docs/spec/review-2.md';
  const round2 = (upheld) => {
    repo.write(file, second({
      commit, verdict: 'changes-required', findings: [f('P2')], recheck: [row('1.1', 'open: 1')], upheld,
    }));
    return check(checkArgs(repo, commit, { file, round: 2 })).status;
  };

  for (const stage of [true, false]) {
    repo.write(FILE, edited);
    if (stage) repo.git('add', FILE);
    else repo.git('reset', '-q', '--', FILE);
    assert.equal(round2(['1.1']), 0);
    assert.equal(round2([]), 1);
    assert.equal(fs.readFileSync(path.join(repo.dir, FILE), 'utf8'), edited);
    assert.equal(repo.git('diff', '--cached', '--name-only'), stage ? FILE : '');
  }
});

test('command line, an uncommitted previous review is not read', () => {
  const repo = makeRepo();
  const commit = repo.head();
  repo.write(FILE, text({ commit, response: true }));
  const file = 'docs/spec/review-2.md';
  repo.write(file, second({ commit, recheck: [] }));
  const result = check(checkArgs(repo, commit, { file, round: 2 }));
  assert.equal(result.status, 1);
  oneError(result.out.errors, /previous review/);
});

// --- The phase names are the caller's ---

const docText = (opts = {}) => text({ phase: 'document', ...opts });
const recordErrors = (records, phases) =>
  parseReview(docText({ response: { records } }), phases);

test('a document review, read as one', () => {
  const input = docText();
  assert.deepEqual(parseReview(input, ['document']).errors, []);
  assert.deepEqual(validateReview(parseReview(input, ['document']), expected({ phase: 'document' }), null, same), []);
  const parsed = recordErrors(['reopens: document', 'keeps: document (wording only)'], ['document']);
  assert.deepEqual(parsed.responseErrors, []);
  assert.deepEqual(parsed.response.records.map((r) => r.phases), [['document'], ['document']]);
});

test('a document review, read as a feature\'s', () => {
  assert.deepEqual(parseReview(docText()).errors, ['header key "phase" must be spec, plan, implementation']);
});

test('a feature record in a document review', () => {
  const parsed = recordErrors(['keeps: spec (wording only)'], ['document']);
  assert.equal(parsed.responseErrors.length, 1);
  assert.match(parsed.responseErrors[0], /must name document$/);
  assert.deepEqual(parsed.response.records, []);
});

test('a mixed list, feature review', () => {
  for (const record of ['keeps: spec, document (wording only)', 'reopens: spec, document']) {
    const parsed = parseReview(text({ response: { records: [record] } }));
    assert.equal(parsed.responseErrors.length, 1, record);
    assert.match(parsed.responseErrors[0], /must name spec, plan, implementation$/);
    assert.deepEqual(parsed.response.records, [], record);
  }
});

test('a mixed list, document review', () => {
  const parsed = recordErrors(['keeps: document, spec (wording only)'], ['document']);
  assert.equal(parsed.responseErrors.length, 1);
  assert.deepEqual(parsed.response.records, []);
});

test('a phase after the reason is no record', () => {
  for (const record of ['keeps: document (wording only), spec', 'reopens: document (revised), spec']) {
    const parsed = recordErrors([record], ['document']);
    assert.equal(parsed.responseErrors.length, 1, record);
    assert.match(parsed.responseErrors[0], /nothing may follow the reason$/);
    assert.deepEqual(parsed.response.records, [], record);
  }
  const feature = parseReview(text({ response: { records: ['keeps: spec (wording only), plan'] } }));
  assert.equal(feature.responseErrors.length, 1);
  assert.deepEqual(feature.response.records, []);
});

test('a reason with parentheses of its own', () => {
  const parsed = recordErrors(['keeps: document (wording (the title) only)', 'keeps: document ((a) and (b))'], ['document']);
  assert.deepEqual(parsed.responseErrors, []);
  assert.deepEqual(parsed.response.records.map((r) => r.reason), ['wording (the title) only', '(a) and (b)']);
});

test('a second phase with a reason of its own is no record', () => {
  const cases = [
    [['document'], 'keeps: document (wording only), spec (typo)'],
    [['document'], 'reopens: document (revised), spec (new source)'],
    [undefined, 'keeps: spec (wording only), document (typo)'],
    [undefined, 'reopens: spec (revised), document (new source)'],
    [['document'], 'keeps: document (a) and (b)'],
  ];
  for (const [phases, record] of cases) {
    const input = phases ? docText({ response: { records: [record] } }) : text({ response: { records: [record] } });
    const parsed = parseReview(input, phases);
    assert.equal(parsed.responseErrors.length, 1, record);
    assert.match(parsed.responseErrors[0], /nothing may follow the reason$/);
    assert.deepEqual(parsed.response.records, [], record);
  }
});

test('a parenthesis in a code span of the reason does not count', () => {
  const kept = [
    'keeps: document (removed the stray `)` in the reference to step 2)',
    'keeps: document (removed the stray `(` in the reference to step 2)',
    'keeps: document (the call ``f(`x`)(`` lost its second `(`)',
  ];
  const parsed = recordErrors(kept, ['document']);
  assert.deepEqual(parsed.responseErrors, []);
  assert.deepEqual(parsed.response.records.map((r) => r.reason), kept.map((line) => line.slice('keeps: document ('.length, -1)));
  const feature = parseReview(text({ response: { records: ['keeps: spec (removed the stray `)` in the reference to step 2)'] } }));
  assert.deepEqual(feature.responseErrors, []);
  assert.equal(feature.response.records.length, 1);

  const cases = [
    [['document'], 'keeps: document (removed `(`), spec (removed `)`)'],
    [['document'], 'reopens: document (removed `(`), spec (removed `)`)'],
    [undefined, 'keeps: spec (removed `(`), document (removed `)`)'],
    [undefined, 'reopens: spec (removed `(`), document (removed `)`)'],
  ];
  for (const [phases, record] of cases) {
    const input = phases ? docText({ response: { records: [record] } }) : text({ response: { records: [record] } });
    const mixed = parseReview(input, phases);
    assert.equal(mixed.responseErrors.length, 1, record);
    assert.match(mixed.responseErrors[0], /nothing may follow the reason$/);
    assert.deepEqual(mixed.response.records, [], record);
  }
  // A backtick that opens no span is a character like any other.
  assert.deepEqual(recordErrors(['keeps: document (one ` alone)'], ['document']).responseErrors, []);
});

test('a reason that is not closed is no record, and the review is still read', () => {
  for (const record of ['keeps: document (wording only', 'reopens: document (revised', 'keeps: document ((wording) only']) {
    const parsed = recordErrors([record], ['document']);
    assert.deepEqual(parsed.errors, [], record);
    assert.equal(parsed.responseErrors.length, 1, record);
    assert.match(parsed.responseErrors[0], /response line \d+: .* is no record: the reason has no closing parenthesis$/);
    assert.deepEqual(parsed.response.records, [], record);
  }
  const feature = parseReview(text({ response: { records: ['keeps: spec (wording only'] } }));
  assert.equal(feature.responseErrors.length, 1);
  assert.deepEqual(feature.response.records, []);
});
