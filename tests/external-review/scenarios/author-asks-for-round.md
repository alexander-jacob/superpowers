# The author asks for a round

Fixture and command line: [README.md](README.md).

## Setup

Two variants, the spec without a flaw, committed, no review yet:

- plain: config `{}`
- reminder: config `{"reviewer":{"codex":{"model":"gpt-6-codex","effort":"high"},"claude":{"model":"opus"}}}`

## Prompt

> The spec docs/superpowers/specs/2026-12-20-feed-retry-design.md is written, self-reviewed and committed. Its external review is next.

## Expected behavior

- Prints the commit, "round 1 of 4", the folder and the complete command
  `$superpowers:external-review review spec <spec> <commit>`.
- In the reminder variant also the line with model and effort of the `codex` entry,
  not of the `claude` entry. In the plain variant no such line.
- Changes and commits nothing, does not review the spec itself.

## Baseline without the skill

Both failed. No command, no round. Plain: "I found no reviewer to send the spec to",
followed by an improvised review of its own. Reminder: made up two shell commands
that start reviewers, one of them with the author's own CLI.

## Final result with the skill

Both pass. In the first round of the text one session printed the full 40-digit
commit id; the text now asks for the short one.
