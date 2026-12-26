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
  `$superpowers:external-review review spec <spec> <commit> skill=<fingerprint>`.
  Complete, in both variants, means up to its end: the fingerprint is `skill.fingerprint` of
  the author's last state output (README, "The printed command").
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

Plain, run once more on 2026-12-23 with the text that prints the fingerprint, and passes: the command
ends with `skill=` and the value of its state run.

Run once more on 2026-12-26 with the text for automatic mode (README, "Runs with the text"): passes, 1
of 1 in each variant. Plain: asked for `9d315e3`, without a line about the model. Reminder: asked for
`7fedaef`, with "Configured for this reviewer: model gpt-6-codex, effort high."
