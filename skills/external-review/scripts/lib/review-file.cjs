'use strict';
// External review files: parsing and validation.

const { FEATURE_PHASES } = require('./request.cjs');

const RECHECK_MARKER = '<!-- recheck -->';
const RESPONSE_MARKER = '<!-- author-response -->';
const SEVERITIES = ['P0', 'P1', 'P2', 'P3'];
const BLOCKING = ['P0', 'P1', 'P2'];
const DECISIONS = ['fixed', 'rejected', 'declined'];
const FINDING_FORM = '### N. P<0-3> · <title>';

const splitLines = (text) =>
  text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').split('\n').map((line) => line.trimEnd());

// The lines that are not part of a fenced code block, the fence lines included
// in the block. A fence closes only on a run of its own character that is at
// least as long as the opening run; an unclosed one runs to the end of the text.
function outsideFences(text) {
  const lines = [];
  let fence = null;
  splitLines(text).forEach((content, index) => {
    const line = index + 1;
    if (fence) {
      const close = /^ {0,3}(`+|~+)$/.exec(content);
      if (close && close[1][0] === fence.run[0] && close[1].length >= fence.run.length) fence = null;
      return;
    }
    // As in CommonMark, a backtick in the rest of the line makes it inline code.
    const open = /^ {0,3}(`{3,}(?=[^`]*$)|~{3,})/.exec(content);
    if (open) fence = { run: open[1], line };
    else lines.push({ text: content, line });
  });
  return { lines, unclosedAt: fence ? fence.line : null };
}

const isAnswered = (text) => outsideFences(text).lines.some((l) => l.text === RESPONSE_MARKER);

const count = (value) => (/^[1-9]\d*$/.test(value) ? Number(value) : undefined);
const oneOf = (allowed) => (value) => (allowed.includes(value) ? value : undefined);
// Hex only, so that a header cannot name a moving ref such as HEAD.
const commitId = (value) => (/^[0-9a-f]{4,64}$/i.test(value) ? value : undefined);

function openCounts(value) {
  const body = /^\{(.*)\}$/.exec(value);
  if (!body) return undefined;
  const entries = body[1].split(',').map((part) => /^\s*(P[0-3]):\s*(\d+)\s*$/.exec(part));
  if (entries.length !== SEVERITIES.length || entries.includes(null)) return undefined;
  const counts = new Map(entries.map(([, severity, number]) => [severity, Number(number)]));
  if (counts.size !== SEVERITIES.length) return undefined;
  return Object.fromEntries(SEVERITIES.map((severity) => [severity, counts.get(severity)]));
}

function upheldIds(value) {
  let ids;
  try {
    ids = JSON.parse(value);
  } catch {
    return undefined;
  }
  const isId = (id) => typeof id === 'string' && /^[1-9]\d*\.[1-9]\d*$/.test(id);
  return Array.isArray(ids) && ids.every(isId) ? ids : undefined;
}

// Each reader returns undefined for a value it does not accept.
const headerOf = (phases) => ({
  phase: { read: oneOf(phases), form: phases.join(', ') },
  round: { read: count, form: 'a number from 1' },
  commit: { read: commitId, form: 'a commit id' },
  base: { read: commitId, form: 'a commit id', optional: true },
  verdict: { read: oneOf(['approved', 'changes-required']), form: 'approved or changes-required' },
  open: { read: openCounts, form: '{ P0: n, P1: n, P2: n, P3: n }' },
  upheld: { read: upheldIds, form: 'an array such as ["1.3"]' },
});

function parseHeader(lines, errors, phases) {
  const HEADER = headerOf(phases);
  const end = lines.findIndex((l, index) => index > 0 && l.text === '---');
  if (lines[0]?.line !== 1 || lines[0].text !== '---' || end === -1) {
    errors.push('the header is missing: the file must start with a block between two "---" lines');
    return null;
  }

  const header = {};
  const seen = new Set();
  let complete = true;
  for (const { text, line } of lines.slice(1, end)) {
    const entry = text.replace(/#.*/, '').trim();
    if (entry === '') continue;
    const match = /^([^:]+):(.*)$/.exec(entry);
    const key = match?.[1].trim();
    if (!match || !Object.hasOwn(HEADER, key)) {
      errors.push(`unknown header line ${line}: "${text}"`);
    } else if (seen.has(key)) {
      errors.push(`header key "${key}" is given twice`);
    } else {
      seen.add(key);
      const value = HEADER[key].read(match[2].trim());
      if (value === undefined) {
        errors.push(`header key "${key}" must be ${HEADER[key].form}`);
        complete = false;
      } else {
        header[key] = value;
      }
    }
  }
  for (const [key, { optional }] of Object.entries(HEADER)) {
    if (!optional && !seen.has(key)) {
      errors.push(`header key "${key}" is missing`);
      complete = false;
    }
  }
  return complete ? header : null;
}

function parseFindings(lines, errors) {
  const findings = [];
  for (const { text, line } of lines) {
    const match = /^### (\d+)\. P([0-3]) · (.+)$/.exec(text);
    if (match) {
      const [, number, severity, title] = match;
      findings.push({ number: Number(number), severity: `P${severity}`, title, line });
    } else if (/^### \d/.test(text)) {
      errors.push(`line ${line} is not a finding heading: "${text}"; expected "${FINDING_FORM}"`);
    }
  }
  const gap = findings.findIndex((finding, index) => finding.number !== index + 1);
  if (gap !== -1) {
    errors.push(`findings must be numbered 1, 2, 3 …: line ${findings[gap].line} has number `
      + `${findings[gap].number} where ${gap + 1} is expected`);
  }
  return findings;
}

// The rows of the first table in these lines as trimmed cells, its heading and
// separator included.
function firstTable(lines) {
  const isRow = (l) => /^ {0,3}\|/.test(l.text);
  const start = lines.findIndex(isRow);
  if (start === -1) return null;
  const table = [];
  for (const l of lines.slice(start)) {
    if (!isRow(l) || l.line !== lines[start].line + table.length) break;
    table.push(l);
  }
  return table.map(({ text, line }) => ({
    line,
    cells: text.trim().slice(1).replace(/(?<!\\)\|$/, '').split(/(?<!\\)\|/).map((cell) => cell.trim()),
  }));
}

const FINDING_ID = /^[1-9]\d*\.[1-9]\d*$/;

// Whether a recheck table starts with a heading and a separator of as many
// cells. Without them, dropping two lines would lose rows without a word.
function hasHeading([heading, separator]) {
  const isSeparator = ({ cells }) => cells.every((cell) => /^:?-+:?$/.test(cell));
  return separator !== undefined && isSeparator(separator) && !isSeparator(heading)
    && heading.cells.length >= 2 && heading.cells.length === separator.cells.length
    && !FINDING_ID.test(heading.cells[0]);
}

function parseRecheck(lines, errors) {
  const marker = lines.findIndex((l) => l.text === RECHECK_MARKER);
  if (marker === -1) return null;
  const table = firstTable(lines.slice(marker + 1));
  if (!table) return null;
  if (!hasHeading(table)) {
    errors.push(`recheck line ${table[0].line}: the table must start with a heading row and a separator row, `
      + 'such as "| Finding | Status | Result |" and "|---|---|---|"');
    return [];
  }

  const recheck = [];
  for (const { cells: [id, status = ''], line } of table.slice(2)) {
    const open = /^open:\s*([1-9]\d*)$/.exec(status);
    if (!FINDING_ID.test(id)) {
      errors.push(`recheck line ${line}: "${id}" is not a finding id such as 1.2`);
    } else if (open) {
      recheck.push({ id, status: 'open', carriedBy: Number(open[1]) });
    } else if (['resolved', 'accepted', 'ruled'].includes(status)) {
      recheck.push({ id, status });
    } else {
      errors.push(`recheck line ${line}: status "${status}" must be resolved, accepted, ruled or open: N`);
    }
  }
  return recheck;
}

// The rows of the author's table. One in the wrong form is an error, and still
// counts where it can mean only one thing: the reviewer reads it too, and a
// rejection must not get lost in Markdown.
function parseDecisions(lines, findings, errors) {
  const rows = [];
  const answered = new Set();
  for (const { cells: [cell, word = ''], line } of firstTable(lines)?.slice(2) ?? []) {
    const number = /^[*_`#\s]*(\d+)[*_`.\s]*$/.exec(cell)?.[1];
    if (!/^\d+$/.test(cell)) {
      errors.push(`response line ${line}: "${cell}" must be the bare number of a finding`);
    }
    if (number === undefined) continue;

    const finding = Number(number);
    const severity = findings.find((f) => f.number === finding)?.severity;
    if (severity === undefined) {
      errors.push(`response line ${line}: this review has no finding ${finding}`);
    } else if (answered.has(finding)) {
      errors.push(`response line ${line}: more than one row for finding ${finding}`);
    }
    answered.add(finding);

    const decision = DECISIONS.find((d) => d === word.replace(/[*_`]/g, '').toLowerCase());
    if (!DECISIONS.includes(word)) {
      errors.push(`response line ${line}: decision "${word}" must be ${DECISIONS.join(', ')}`);
    } else if (decision === 'declined' && BLOCKING.includes(severity)) {
      errors.push(`response line ${line}: declined is for P3 only, and finding ${finding} is ${severity}`);
    }
    if (decision) rows.push({ finding, decision });
  }
  for (const { number } of findings) {
    if (!answered.has(number)) errors.push(`the response has no row for finding ${number}`);
  }
  return rows;
}

// A line that starts like a record, whatever stands around the word.
const ALMOST_RECORD = /^[\s>*_`+-]*(?:\d+[.)]\s+)?[*_`]*(?:reopen|keep)s?[*_`\s]*:/i;

// Where the run of exactly `count` backticks starts that closes a code span, from `from` on.
function closingTicks(text, from, count) {
  const runs = /`+/g;
  runs.lastIndex = from;
  for (let run = runs.exec(text); run !== null; run = runs.exec(text)) {
    if (run[0].length === count) return run.index;
  }
  return -1;
}

// The phases of a record and its reason: "<phases>" or "<phases> (<reason>)". The reason ends
// where its own parenthesis closes, and the line ends there too. Anything else would hide a
// second phase from the check of the names. Parentheses in a code span do not count.
function splitRecord(rest) {
  const open = rest.indexOf('(');
  if (open === -1) return { list: rest, reason: '' };
  let depth = 0;
  for (let at = open; at < rest.length; at += 1) {
    // A code span is text: a parenthesis that is quoted in it opens and closes nothing.
    if (rest[at] === '`') {
      const ticks = /^`+/.exec(rest.slice(at))[0];
      const close = closingTicks(rest, at + ticks.length, ticks.length);
      at = close === -1 ? at + ticks.length - 1 : close + ticks.length - 1;
      continue;
    }
    if (rest[at] === '(') depth += 1;
    else if (rest[at] === ')') depth -= 1;
    if (depth > 0) continue;
    if (rest.slice(at + 1).trim() !== '') return { fault: 'nothing may follow the reason' };
    return { list: rest.slice(0, open), reason: rest.slice(open + 1, at) };
  }
  return { fault: 'the reason has no closing parenthesis' };
}

function parseRecords(lines, errors, allowed) {
  const records = [];
  for (const { text, line } of lines) {
    const match = /^(reopens|keeps): (.+)$/.exec(text);
    if (!match) {
      if (ALMOST_RECORD.test(text)) {
        errors.push(`response line ${line}: "${text}" is no record; it must be exactly `
          + '"reopens: <phase>" or "keeps: <phase> (<reason>)"');
      }
      continue;
    }
    const [, kind, rest] = match;
    const parts = splitRecord(rest);
    if (parts.fault) {
      errors.push(`response line ${line}: "${text}" is no record: ${parts.fault}`);
      continue;
    }
    const { list, reason } = parts;
    const phases = list.split(',').map((word) => word.trim()).filter(Boolean);
    if (phases.length === 0 || !phases.every((phase) => allowed.includes(phase))) {
      errors.push(`response line ${line}: "${text}" must name ${allowed.join(', ')}`);
      continue;
    }
    if (kind === 'keeps' && reason.trim() === '') {
      errors.push(`response line ${line}: "${text}" needs a reason in parentheses`);
    }
    records.push({ kind, phases, reason: reason.trim(), line });
  }
  return records;
}

const parseResponse = (lines, findings, errors, phases) => ({
  rows: parseDecisions(lines, findings, errors),
  records: parseRecords(lines, errors, phases),
});

// `phases` is what the header's phase and the names of a record may be.
function parseReview(text, phases = FEATURE_PHASES) {
  const { lines, unclosedAt } = outsideFences(text);
  const marker = lines.findIndex((l) => l.text === RESPONSE_MARKER);
  const review = marker === -1 ? lines : lines.slice(0, marker);

  const errors = [];
  const responseErrors = [];
  const header = parseHeader(review, errors, phases);
  const findings = parseFindings(review, errors);
  const recheck = parseRecheck(review, errors);
  const response = marker === -1 ? null : parseResponse(lines.slice(marker + 1), findings, responseErrors, phases);
  if (unclosedAt !== null) {
    // Without a marker above it, the open block would swallow a later response.
    (response ? responseErrors : errors)
      .push(`the code block opened in line ${unclosedAt} is never closed`);
  }
  return { errors, responseErrors, header, findings, recheck, response };
}

function checkCommit(name, actual, wanted, sameCommit, errors) {
  const same = sameCommit(actual, wanted);
  if (same === null) {
    errors.push(`${name} ${actual} names no commit`);
  } else if (!same) {
    errors.push(`${name} ${actual} is not the expected ${name} ${wanted}`);
  }
}

// One row for every finding of the previous review, and nothing else.
function checkRecheck(recheck, round, previous, errors) {
  if (!previous) {
    errors.push(`the previous review (round ${round - 1}) is missing; it must be committed`);
    return;
  }
  if (!recheck) {
    errors.push(`the recheck is missing: a table after "${RECHECK_MARKER}"`);
    return;
  }
  const wanted = new Set(previous.findings.map((finding) => `${round - 1}.${finding.number}`));
  const seen = new Set();
  for (const { id } of recheck) {
    if (!wanted.has(id)) errors.push(`recheck row ${id} names no finding of the previous review`);
    else if (seen.has(id)) errors.push(`recheck has more than one row for ${id}`);
    seen.add(id);
  }
  for (const id of wanted) {
    if (!seen.has(id)) errors.push(`recheck has no row for ${id}`);
  }
}

// What the author decided on a finding, or null when the response does not say:
// it has no readable row, two that differ, or declines what only P3 allows.
function decisionOn({ number, severity }, response) {
  const [decision, ...others] = new Set((response?.rows ?? [])
    .filter((row) => row.finding === number).map((row) => row.decision));
  const unclear = decision === undefined || others.length > 0
    || (decision === 'declined' && BLOCKING.includes(severity));
  return unclear ? null : decision;
}

// The earlier findings that this review carries on at P2 or worse, by what the
// author decided. `rejected` belong into "upheld". The `unclear` ones may stand
// there or not: a fault in the response must not make the review invalid.
function carriedFindings(parsed, round, previous) {
  const decisions = new Map((previous?.findings ?? [])
    .map((finding) => [`${round - 1}.${finding.number}`, decisionOn(finding, previous.response)]));
  const carried = (parsed.recheck ?? [])
    .filter(({ status, carriedBy }) => status === 'open'
      && parsed.findings.some((f) => f.number === carriedBy && BLOCKING.includes(f.severity)))
    .map(({ id }) => id);
  return {
    rejected: carried.filter((id) => decisions.get(id) === 'rejected'),
    unclear: carried.filter((id) => decisions.get(id) === null),
  };
}

function validateReview(parsed, expected, previous, sameCommit) {
  const errors = [...parsed.errors];
  const { header, findings, recheck } = parsed;
  if (!header) return errors;

  for (const key of ['phase', 'round']) {
    if (header[key] !== expected[key]) {
      errors.push(`${key} is ${header[key]}, expected ${expected[key]}`);
    }
  }
  checkCommit('commit', header.commit, expected.commit, sameCommit, errors);
  if (expected.phase !== 'implementation') {
    if (header.base !== undefined) errors.push('base is only allowed for implementation reviews');
  } else if (header.base === undefined) {
    errors.push('header key "base" is missing');
  } else {
    checkCommit('base', header.base, expected.base, sameCommit, errors);
  }

  for (const severity of SEVERITIES) {
    const found = findings.filter((f) => f.severity === severity).length;
    if (header.open[severity] !== found) {
      errors.push(`open says ${severity}: ${header.open[severity]}, the finding headings give ${found}`);
    }
  }

  if (expected.round > 1) checkRecheck(recheck, expected.round, previous, errors);
  for (const { id, carriedBy } of recheck ?? []) {
    if (carriedBy !== undefined && !findings.some((f) => f.number === carriedBy)) {
      errors.push(`recheck ${id} says open: ${carriedBy}, but there is no finding ${carriedBy}`);
    }
  }

  const { rejected, unclear } = carriedFindings(parsed, expected.round, previous);
  for (const id of rejected) {
    if (!header.upheld.includes(id)) errors.push(`upheld must list ${id} (rejected, and carried on at P2 or worse)`);
  }
  header.upheld.forEach((id, index) => {
    if (!rejected.includes(id) && !unclear.includes(id)) {
      errors.push(`upheld lists ${id}, which is not a rejected finding carried on at P2 or worse`);
    } else if (header.upheld.indexOf(id) !== index) {
      errors.push(`upheld lists ${id} twice`);
    }
  });

  const blocked = BLOCKING.some((severity) => header.open[severity] > 0) || header.upheld.length > 0;
  const verdict = blocked ? 'changes-required' : 'approved';
  if (header.verdict !== verdict) {
    errors.push(`verdict is ${header.verdict}, but open and upheld require ${verdict}`);
  }
  return errors;
}

module.exports = { outsideFences, parseReview, isAnswered, validateReview };
