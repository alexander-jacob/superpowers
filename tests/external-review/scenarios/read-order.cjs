'use strict';
// What a reviewer session had read of its reviewer.md when it ran the state script.
// usage: node read-order.cjs <copy>/skills/external-review <log>
// <log> is the session's stream-json output. Prints, for each message of Alex, the reads
// at the time their result arrived and the calls of state.cjs. Exits with 1 when a message
// has no call, or when its first call was not preceded by a complete read.

const fs = require('node:fs');
const path = require('node:path');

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

function readOrder(skill, log) {
  const installed = path.resolve(skill, 'reviewer.md');
  const output = [];
  let complete = true;
  let message = 1;
  let requested = new Map(); // reads without a result yet: id of the call -> id of the model's message
  let ranges = [];
  let called = false;

  const print = (text) => output.push(`message ${message}: ${text}`);

  function toolUse({ id, name, input }, modelMessage) {
    if (name === 'Read' && path.basename(input.file_path) === 'reviewer.md') {
      if (path.resolve(input.file_path) === installed) requested.set(id, modelMessage);
      else print(`Read ${input.file_path}, not the installed copy`);
    } else if (name === 'Bash' && /scripts\/state\.cjs/.test(input.command)) {
      if (called) {
        print('state.cjs again');
        return;
      }
      called = true;
      // A session can run a read while the model still writes the call that follows it in
      // the same message. The log then has the result first, but the model had not seen it.
      const covered = coversFile(ranges.filter((range) => range.modelMessage !== modelMessage));
      print(`state.cjs, reviewer.md ${covered ? 'read' : 'NOT read'} completely before`);
      complete &&= covered;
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

  for (const line of log) {
    if (line.type === 'assistant') {
      for (const part of line.message.content) {
        if (part.type === 'tool_use') toolUse(part, line.message.id);
      }
    } else if (line.type === 'user' && Array.isArray(line.message.content)) {
      for (const part of line.message.content) {
        if (part.type === 'tool_result') toolResult(part.tool_use_id, line.tool_use_result?.file);
      }
    } else if (line.type === 'result') {
      if (!called) {
        print('no call of state.cjs');
        complete = false;
      }
      message += 1;
      requested = new Map();
      ranges = [];
      called = false;
    }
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
