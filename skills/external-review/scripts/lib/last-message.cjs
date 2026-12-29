'use strict';
// A reviewer's last message, read from the logs of its run: a file the CLI wrote itself, or
// the result lines of the events it printed.

const fs = require('node:fs');

const CHUNK_BYTES = 64 * 1024;
const NEWLINE = 0x0a;

// The text of a file, or null when there is none.
function readWhole(file) {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

// Calls `take` with every line of the file, as bytes and without its newline, also with
// what follows the last newline. Never more than one line is held, however long the file is.
function eachLine(file, take) {
  let log;
  try {
    log = fs.openSync(file, 'r');
  } catch (error) {
    if (error.code === 'ENOENT') return;
    throw error;
  }
  try {
    const chunk = Buffer.alloc(CHUNK_BYTES);
    let parts = [];
    for (let read = fs.readSync(log, chunk); read > 0; read = fs.readSync(log, chunk)) {
      let start = 0;
      for (let end = chunk.indexOf(NEWLINE, start); end !== -1 && end < read; end = chunk.indexOf(NEWLINE, start)) {
        parts.push(chunk.subarray(start, end));
        take(Buffer.concat(parts));
        parts = [];
        start = end + 1;
      }
      // The chunk is used again for the next read, so the rest of it is copied.
      if (start < read) parts.push(Buffer.from(chunk.subarray(start, read)));
    }
    if (parts.length > 0) take(Buffer.concat(parts));
  } finally {
    fs.closeSync(log);
  }
}

// The line as an object when it is a result line, else null. Whether it is one is decided
// on the parsed line alone, so no way of writing it hides it. A line that does not parse is
// none: a reviewer that was ended leaves its last line cut off. A line that cannot be made a
// string is another thing: nobody knows what it says, so it is an error and not skipped.
function resultLine(bytes) {
  let text;
  try {
    text = bytes.toString('utf8'); // a whole line, so no character is cut
  } catch (error) {
    throw new Error(`a line of ${bytes.length} bytes in the reviewer's events cannot be read: ${error.message}`, { cause: error });
  }
  let line;
  try {
    line = JSON.parse(text);
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    return null;
  }
  const isObject = line !== null && typeof line === 'object' && !Array.isArray(line);
  return isObject && line.type === 'result' ? line : null;
}

// What a result line says about its own error: the result of a request that failed, and the
// errors of a run that failed. It goes into a reason, so it is one line and is cut.
const ERROR_TEXT_LENGTH = 500;

function errorText(line) {
  const parts = [line.result, ...(Array.isArray(line.errors) ? line.errors : [])]
    .filter((part) => typeof part === 'string' && part.trim() !== '');
  const text = parts.join('; ').replace(/\s+/g, ' ').trim();
  if (text.length <= ERROR_TEXT_LENGTH) return text;
  // The cut leaves no half of a character that takes two places.
  return `${text.slice(0, ERROR_TEXT_LENGTH).replace(/[\uD800-\uDBFF]$/, '')}…`;
}

// What the result lines of a stream of events say. `text` is the result of the last one, or
// null when it has none. `error` names the first one that reports an error, and is null
// when none does: a run that failed once has failed, whatever came after.
function readResultLines(file) {
  let count = 0;
  let last = null;
  let failed = null;
  eachLine(file, (bytes) => {
    const line = resultLine(bytes);
    if (line === null) return;
    count += 1;
    last = line;
    if (failed === null && line.is_error === true) failed = { n: count, subtype: line.subtype, text: errorText(line) };
  });
  const text = last !== null && typeof last.result === 'string' ? last.result : null;
  const error = failed === null
    ? null
    : `result line ${failed.n} of ${count} reports an error (${failed.subtype ?? 'no subtype'})`
      + (failed.text === '' ? '' : `: ${failed.text}`);
  return { text, error };
}

module.exports = { readWhole, readResultLines };
