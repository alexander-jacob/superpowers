'use strict';
// The reviewer CLIs the harness can start: for each, its command prefix and its
// arguments. In every function `cli` is the reviewer's CLI, never the author's.

// A setting goes to the CLI as it stands, also an empty string.
const option = (name, value) => (value === undefined ? [] : [name, value]);

const REVIEWERS = {
  codex: {
    prefix: '$',
    args: ({ top, model, effort, lastMessageFile, prompt }) => [
      'exec', '--cd', top, '--sandbox', 'workspace-write',
      ...option('--model', model), ...option('--effort', effort),
      '--json', '--output-last-message', lastMessageFile, prompt,
    ],
  },
};

const canStart = (cli) => Object.hasOwn(REVIEWERS, cli);

function reviewerOf(cli) {
  if (!canStart(cli)) throw new Error(`no way to start ${cli} as the reviewer`);
  return REVIEWERS[cli];
}

const prefixOf = (cli) => reviewerOf(cli).prefix;

function reviewerCommand(cli, run) {
  const { prefix, args } = reviewerOf(cli);
  return { file: cli, args: args(run), prefix };
}

module.exports = { canStart, reviewerCommand, prefixOf };
