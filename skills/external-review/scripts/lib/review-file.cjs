'use strict';
// External review files: parsing and validation.

const { PHASES } = require('./config.cjs');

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
const HEADER = {
  phase: { read: oneOf(PHASES), form: PHASES.join(', ') },
  round: { read: count, form: 'a number from 1' },
  commit: { read: commitId, form: 'a commit id' },
  base: { read: commitId, form: 'a commit id', optional: true },
  verdict: { read: oneOf(['approved', 'changes-required']), form: 'approved or changes-required' },
  open: { read: openCounts, form: '{ P0: n, P1: n, P2: n, P3: n }' },
  upheld: { read: upheldIds, form: 'an array such as ["1.3"]' },
};

function parseHeader(lines, errors) {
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

// The rows of the first table in these lines, without its heading and
// separator, as trimmed cells.
function firstTable(lines) {
  const isRow = (l) => /^ {0,3}\|/.test(l.text);
  const start = lines.findIndex(isRow);
  if (start === -1) return null;
  const table = [];
  for (const l of lines.slice(start)) {
    if (!isRow(l) || l.line !== lines[start].line + table.length) break;
    table.push(l);
  }
  return table.slice(2).map(({ text, line }) => ({
    line,
    cells: text.trim().slice(1).split(/(?<!\\)\|/).map((cell) => cell.trim()),
  }));
}

function parseRecheck(lines, errors) {
  const marker = lines.findIndex((l) => l.text === RECHECK_MARKER);
  if (marker === -1) return null;
  const rows = firstTable(lines.slice(marker + 1));
  if (!rows) return null;

  const recheck = [];
  for (const { cells: [id, status = ''], line } of rows) {
    const open = /^open:\s*([1-9]\d*)$/.exec(status);
    if (!/^[1-9]\d*\.[1-9]\d*$/.test(id)) {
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

function parseResponse(lines, errors) {
  const rows = [];
  for (const { cells: [finding, decision = ''], line } of firstTable(lines) ?? []) {
    if (!/^\d+$/.test(finding)) continue;
    if (DECISIONS.includes(decision)) {
      rows.push({ finding: Number(finding), decision });
    } else {
      errors.push(`response line ${line}: decision "${decision}" must be ${DECISIONS.join(', ')}`);
    }
  }

  const records = [];
  for (const { text, line } of lines) {
    const match = /^(reopens|keeps): (.+)$/.exec(text);
    if (!match) continue;
    const [, kind, rest] = match;
    const [, list, reason = ''] = /^([^(]*)(?:\((.*)\))?/.exec(rest);
    const phases = list.split(',').map((word) => word.trim()).filter(Boolean);
    if (phases.length === 0 || !phases.every((phase) => PHASES.includes(phase))) {
      errors.push(`response line ${line}: "${text}" must name ${PHASES.join(', ')}`);
      continue;
    }
    if (kind === 'keeps' && reason.trim() === '') {
      errors.push(`response line ${line}: "${text}" needs a reason in parentheses`);
    }
    records.push({ kind, phases, reason: reason.trim(), line });
  }
  return { rows, records };
}

function parseReview(text) {
  const { lines, unclosedAt } = outsideFences(text);
  const marker = lines.findIndex((l) => l.text === RESPONSE_MARKER);
  const review = marker === -1 ? lines : lines.slice(0, marker);

  const errors = [];
  const responseErrors = [];
  const header = parseHeader(review, errors);
  const findings = parseFindings(review, errors);
  const recheck = parseRecheck(review, errors);
  const response = marker === -1 ? null : parseResponse(lines.slice(marker + 1), responseErrors);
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

// The rejected findings that this review carries on at P2 or worse.
function upheldFindings(parsed, round, previous) {
  const decisions = new Map(
    (previous?.response?.rows ?? []).map((row) => [`${round - 1}.${row.finding}`, row.decision]));
  return (parsed.recheck ?? [])
    .filter(({ id, status, carriedBy }) => status === 'open' && decisions.get(id) === 'rejected'
      && parsed.findings.some((f) => f.number === carriedBy && BLOCKING.includes(f.severity)))
    .map(({ id }) => id);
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

  const upheld = upheldFindings(parsed, expected.round, previous);
  for (const id of upheld) {
    if (!header.upheld.includes(id)) errors.push(`upheld must list ${id} (rejected, and carried on at P2 or worse)`);
  }
  header.upheld.forEach((id, index) => {
    if (!upheld.includes(id)) {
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
