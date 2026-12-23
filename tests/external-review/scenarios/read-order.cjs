'use strict';
// What a reviewer session had read of its reviewer.md when it ran the state script.
// usage: node read-order.cjs <copy>/skills/external-review <log>
// <log> is the session's stream-json output. Prints, for each message of Alex, the reads
// at the time their result arrived and the calls of state.cjs. Exits with 1 when a message
// has no call, when its first call was not preceded by a complete read, when a Bash call
// before that one may have run the script too, or when the log ends inside a message.

const fs = require('node:fs');
const path = require('node:path');

// --- The reads ---

// Whether the ranges join from the first line to the last. A file that was replaced
// between two reads has another length; only reads of the latest one count together.
function coversFile(ranges) {
  const total = ranges.at(-1)?.total;
  let next = 1;
  for (const { start, end } of ranges.filter((range) => range.total === total).sort((a, b) => a.start - b.start)) {
    if (start > next) return false;
    next = Math.max(next, end + 1);
  }
  return total !== undefined && next > total;
}

// --- Which Bash calls run the script ---

// Programs that run nothing else, with the arguments a reviewer gives them.
const HARMLESS = new Set(['cat', 'cd', 'cp', 'diff', 'echo', 'git', 'grep', 'head', 'ls', 'mkdir', 'mktemp',
  'pwd', 'sort', 'tail', 'test', 'true', 'uniq', 'wc']);

// Splits a command line into simple commands, each a list of words without their quotes.
// Returns null for what this does not read: substitutions, $'…', groups, here-documents,
// comments and quotes that stay open.
function simpleCommands(line) {
  const commands = [[]];
  let word = null;
  let quote = null;
  const endWord = () => {
    if (word !== null) commands.at(-1).push(word);
    word = null;
  };
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (quote === "'") {
      if (char === "'") quote = null;
      else word += char;
    } else if (char === '`' || (char === '$' && ['(', "'"].includes(line[i + 1]))) {
      return null;
    } else if (char === '\\') {
      i += 1;
      if (line[i] !== '\n') word = (word ?? '') + (line[i] ?? '');
    } else if (quote === '"') {
      if (char === '"') quote = null;
      else word += char;
    } else if (char === "'" || char === '"') {
      quote = char;
      word ??= '';
    } else if ('(){}'.includes(char) || (char === '#' && word === null) || line.startsWith('<<', i)) {
      return null;
    } else if (char === '>' || char === '<') {
      // A redirection is a word of its own, with the "&" of ">&1".
      endWord();
      word = char;
      if (line[i + 1] === '&') {
        word += '&';
        i += 1;
      }
    } else if (';&|\n'.includes(char)) {
      endWord();
      commands.push([]);
    } else if (/\s/.test(char)) {
      endWord();
    } else {
      word = (word ?? '') + char;
    }
  }
  endWord();
  return quote === null ? commands.filter((words) => words.length > 0) : null;
}

// 'run' when a simple command is node with state.cjs as its script, 'other' when the
// line cannot run it, and 'ambiguous' when that cannot be told from the line.
function judge(line) {
  const commands = simpleCommands(line);
  if (commands === null) return 'ambiguous';
  const verdicts = commands.map((words) => {
    const start = words.findIndex((word) => !/^\w+=/.test(word));
    // Assignments alone run nothing.
    const [program, script = ''] = start === -1 ? ['true'] : words.slice(start);
    if (path.posix.basename(program) === 'node' && !script.startsWith('-')) {
      const name = path.posix.basename(script);
      if (name === 'state.cjs' && !script.endsWith('lib/state.cjs')) return 'run';
      if (name === 'check-review.cjs') return 'other';
    }
    return HARMLESS.has(program) && !words.join(' ').includes('state.cjs') ? 'other' : 'ambiguous';
  });
  return ['run', 'ambiguous'].find((verdict) => verdicts.includes(verdict)) ?? 'other';
}

// --- The log ---

function readOrder(skill, log) {
  const installed = path.resolve(skill, 'reviewer.md');
  const output = [];
  let complete = true;
  let message = 1;
  let requested = new Map(); // reads without a result yet: id of the call -> id of the model's message
  let ranges = [];
  let called = false;
  let ambiguous = false; // a Bash call before the first one that ran the script
  let open = log.length === 0; // whether the message has lines but no result yet

  const print = (text) => output.push(`message ${message}: ${text}`);

  function toolUse({ id, name, input }, modelMessage) {
    if (name === 'Read' && path.basename(input.file_path) === 'reviewer.md') {
      if (path.resolve(input.file_path) === installed) requested.set(id, modelMessage);
      else print(`Read ${input.file_path}, not the installed copy`);
    } else if (name === 'Bash') {
      bashCall(input.command, modelMessage);
    }
  }

  function bashCall(command, modelMessage) {
    const verdict = judge(command);
    if (verdict === 'run' && called) {
      print('state.cjs again');
    } else if (verdict === 'run') {
      called = true;
      // A session can run a read while the model still writes the call that follows it in
      // the same message. The log then has the result first, but the model had not seen it.
      const covered = coversFile(ranges.filter((range) => range.modelMessage !== modelMessage));
      print(!covered ? 'state.cjs, reviewer.md NOT read completely before'
        : ambiguous ? 'state.cjs, not decided: an ambiguous call came before'
          : 'state.cjs, reviewer.md read completely before');
      complete &&= covered && !ambiguous;
    } else if (verdict === 'ambiguous' && !called) {
      print(`Bash call, ambiguous, inspect by hand: ${JSON.stringify(command)}`);
      ambiguous = true;
      complete = false;
    }
  }

  function toolResult(id, file) {
    if (!requested.has(id)) return;
    const modelMessage = requested.get(id);
    requested.delete(id);
    if (!file?.totalLines) {
      print('Read reviewer.md, no lines');
      return;
    }
    const range = { start: file.startLine, end: file.startLine + file.numLines - 1, total: file.totalLines, modelMessage };
    ranges.push(range);
    print(`Read reviewer.md, lines ${range.start}-${range.end} of ${range.total}`);
  }

  function checkCalled() {
    if (called) return;
    print('no call of state.cjs');
    complete = false;
  }

  for (const line of log) {
    if (line.type === 'assistant' || line.type === 'user' || line.subtype === 'init') open = true;
    if (line.type === 'assistant') {
      for (const part of line.message.content) {
        if (part.type === 'tool_use') toolUse(part, line.message.id);
      }
    } else if (line.type === 'user' && Array.isArray(line.message.content)) {
      for (const part of line.message.content) {
        if (part.type === 'tool_result') toolResult(part.tool_use_id, line.tool_use_result?.file);
      }
    } else if (line.type === 'result') {
      checkCalled();
      message += 1;
      requested = new Map();
      ranges = [];
      called = false;
      ambiguous = false;
      open = false;
    }
  }
  if (open) {
    checkCalled();
    print('the log ends before this message does');
    complete = false;
  }
  return { output, complete };
}

const [skill, file] = process.argv.slice(2);
if (file === undefined) {
  console.error('usage: node read-order.cjs <copy>/skills/external-review <log>');
  process.exitCode = 2;
} else {
  const log = fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line));
  const { output, complete } = readOrder(skill, log);
  console.log(output.join('\n'));
  process.exitCode = complete ? 0 : 1;
}
