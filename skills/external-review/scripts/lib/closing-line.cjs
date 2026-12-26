'use strict';
// The reviewer's closing line in a last message.

const { PHASES } = require('./config.cjs');

const RUN = /[*_`]+/g;
const FORM = new RegExp(`^Review (\\d+) of the (${PHASES.join('|')}): (approved|changes-required)\\. `
  + 'P0: (\\d+), P1: (\\d+), P2: (\\d+), P3: (\\d+)\\.$');

// The line without its marks of emphasis, or null when they do not pair up. A
// run of mark characters opens or closes by its edges, and its characters are
// matched one at a time, so that one run can end spans opened in several places.
function withoutEmphasis(line) {
  const open = [];
  for (const { 0: run, index } of line.matchAll(RUN)) {
    const before = line.charAt(index - 1); // '' at the start of the line
    const after = line.charAt(index + run.length); // '' at its end
    if ((before === '' || before === ' ') && after !== '' && after !== ' ') {
      open.push(...run);
    } else if (before !== '' && before !== ' ' && ['', ' ', '.', ',', ':'].includes(after)) {
      for (const mark of run) {
        if (open.pop() !== mark) return null;
      }
    } else {
      return null;
    }
  }
  return open.length === 0 ? line.replace(RUN, '') : null;
}

// One entry for each line of the message that is a closing line.
function closingLines(message) {
  return message.split('\n').flatMap((line) => {
    const match = FORM.exec(withoutEmphasis(line.trim()) ?? '');
    if (!match) return [];
    const [, round, phase, verdict, P0, P1, P2, P3] = match;
    return [{
      round: Number(round),
      phase,
      verdict,
      open: { P0: Number(P0), P1: Number(P1), P2: Number(P2), P3: Number(P3) },
    }];
  });
}

module.exports = { closingLines };
