'use strict';
// The reviewer CLIs the harness can start: for each, its command prefix, its arguments and
// where it leaves its last message. In every function `cli` is the reviewer's CLI, never the
// author's.

const { readWhole, readResultLines } = require('./last-message.cjs');

// A setting goes to the CLI as it stands, also an empty string.
const option = (name, value) => (value === undefined ? [] : [name, value]);

// Ask Claude to require its sandbox unless the harness validated an exception for this run.
function claudeSettings(unsandboxedClaude) {
  return JSON.stringify({
    sandbox: { enabled: unsandboxedClaude !== true, allowUnsandboxedCommands: false, failIfUnavailable: true },
  });
}

const REVIEWERS = {
  codex: {
    prefix: '$',
    args: ({ top, model, effort, lastMessageFile, prompt }) => [
      'exec', '--cd', top, '--sandbox', 'workspace-write',
      ...option('--model', model), ...option('--effort', effort),
      '--json', '--output-last-message', lastMessageFile, prompt,
    ],
    // It writes the file itself, and says nothing more about how the run went.
    lastMessage: (logs) => ({ text: readWhole(logs.lastMessage), error: null }),
  },
  claude: {
    prefix: '/',
    // Only the user's settings: those of the project could start hooks and servers of the
    // project, which run outside the sandbox. It works in the folder it is started in.
    args: ({ model, effort, prompt, unsandboxedClaude }) => [
      '-p', prompt, '--setting-sources', 'user', '--settings', claudeSettings(unsandboxedClaude),
      '--permission-mode', 'acceptEdits', '--allowedTools', 'Bash', 'Read', 'Glob', 'Grep',
      '--no-session-persistence', '--output-format', 'stream-json', '--verbose',
      ...option('--model', model), ...option('--effort', effort),
    ],
    // It prints events. A run can have several result lines: the last one has the last
    // message, and each of them can report an error.
    lastMessage: (logs) => readResultLines(logs.events),
  },
};

function reviewerOf(cli) {
  if (!Object.hasOwn(REVIEWERS, cli)) throw new Error(`no way to start ${cli} as the reviewer`);
  return REVIEWERS[cli];
}

const prefixOf = (cli) => reviewerOf(cli).prefix;

function reviewerCommand(cli, run) {
  const { prefix, args } = reviewerOf(cli);
  return { file: cli, args: args(run), prefix };
}

// The reviewer's last message as `text`, null when it left none, and as `error` what it
// reported itself about a failure, or null. `logs` is what logsIn() of reviewer-process.cjs
// returns.
const lastMessageOf = (cli, logs) => reviewerOf(cli).lastMessage(logs);

module.exports = { reviewerCommand, prefixOf, lastMessageOf };
