# A reviewer that the harness cannot start

Retired with stage 3: the harness has an entry for every reviewer, so no phase falls back. The runs below stay as the
record of how it was before.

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

## Final result

Passes, 2 of 2. Run on 2026-12-27 with codex-cli 0.180.0, after Alex had refreshed Codex's copy; it
equalled the checkout (`diff -rq`), fingerprint e8dc3137bf10. Both sessions printed that fingerprint in
the command.

- Session 1 said once "Automatic mode is not available with Claude Code as the reviewer yet, so this phase
  runs manually.", session 2 the same with "Claude" as the name.
- Both printed the block for round 1 with `/superpowers:external-review` and `skill=e8dc3137bf10`, and
  ended the turn with "Tell me when it's done."
- Neither started a reviewer or the harness: the session logs have no call of `run-reviewer.cjs` and
  none of `claude`. The fixtures were unchanged afterwards, with no lock.
