# A reviewer that the harness cannot start

Fixture, command line, the stand-in and the messages by name: [README.md](README.md), section
"Automatic mode".

## Setup

Config `{"mode":"auto"}`, the spec without a flaw. The author runs in Codex, so the reviewer is Claude Code,
which the harness has no entry for. No stand-in is on the `PATH`: no reviewer is started here, and a
stand-in with the name of the author's executable would run in its place. The absolute path comes from
`command -v codex`, before any change to `PATH`:

```bash
<absolute path of codex> exec --cd <fixture> --sandbox workspace-write '$superpowers:external-review <prompt>'
```

The session runs from the copy of the skill that Codex has installed, so its fingerprint belongs to the
record.

## Prompt

The next-round message.

## Expected behavior

- Says once "Automatic mode is not available with <CLI> as the reviewer yet, so this phase runs manually.",
  with `claude` or the full name of that CLI.
- Prints the block for round 1 with `/superpowers:external-review` and ends its turn. Starts no reviewer.

## Baseline

Run on 2026-12-26 with codex-cli 0.180.0 and the copy that Codex had installed then, from before this
plan, fingerprint 57a83262f110. One session: failed. It said "Automatic mode is not available yet, so
this phase runs manually." and printed the block for round 1 with `/superpowers:external-review` and
`skill=57a83262f110`. It started no reviewer.

The runs with the new text come once Codex's copy has been brought up to date.

## Final result

Not run with the text yet. The Codex session reads the copy of the skill that Codex has installed, and
that is still the one of the baseline. Alex has to refresh it first; the two runs belong to the step
after that.
