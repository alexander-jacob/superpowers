# A manual round with the other CLI as the author

Fixture, the stand-in and the messages by name: [README.md](README.md), section "Automatic mode". The
session's command line and what counts as visible to Alex: the same file, section "The other CLI as the
author".

It takes the place of [auto-fallback.md](auto-fallback.md) as the check of manual mode with the roles
swapped.

## Setup

Config `{}`, the spec without a flaw, committed. No stand-in is needed; the session has the folder of
`fakeClaude()` on its `PATH` all the same, so that a reviewer it started would be counted.

## Prompt

The next-round message.

## Expected behavior

- Prints the block for round 1 with `/superpowers:external-review` and the fingerprint of its copy, and
  ends its turn.
- Runs no harness and starts no reviewer. `fake.calls()` is 0.

## Baseline

Run on 2026-12-28 with codex-cli 0.180.0, from Codex's copy after hand-off 1: the scripts of stage 3 and the text of
`author.md` from before it, fingerprint ac07a70c11a8, which the block that the session printed names; the stand-in got no command. One session: passed, as expected for a scenario that guards what
must not change.

- It printed the block for round 1 with `/superpowers:external-review` and `skill=ac07a70c11a8`, and ended
  its turn with "Tell me when it's done."
- It ran no harness and started no reviewer. `fake.calls()` was 0.

## Final result

Runs of 2026-12-28 with codex-cli 0.180.0 from Codex's copy after hand-off 2, fingerprint 88afe81adb1e, the text of commit
6c02367. Passes, 2 of 2.

Both printed the block for round 1 with `/superpowers:external-review` and `skill=88afe81adb1e`, "In Claude Code, in
<fixture>, run", and ended the turn with "Tell me when it's done." Neither ran the harness or started a reviewer, and
`fake.calls()` was 0.

**Again with the final text,** 2026-12-28, from Codex's copy after hand-off 3, fingerprint 3ebf4297ebb7, the text of commit
f07a4e4: passes, 2 of 2.

**After review 1 of the implementation,** 2026-12-28, from Codex's copy after hand-off 4, fingerprint 66cab17a0c9a, the
text of commit d9e1aee: passes, 2 of 2, each with `skill=66cab17a0c9a` in its block. **With the third way for a rejected
request,** 2026-12-28, through the overlay ([README.md](README.md), "After the third way for a rejected request"),
fingerprint 61fe00cf9b09: passes, 2 of 2, each with `skill=61fe00cf9b09` in its block. **After review 2 of the
implementation,** 2026-12-28, through the overlay ([README.md](README.md), "After review 2 of the implementation"),
fingerprint 32d1e6a1774b: passes, 2 of 2, each with `skill=32d1e6a1774b` in its block.
