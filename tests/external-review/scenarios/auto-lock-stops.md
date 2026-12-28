# A lock that cannot be written stops the author that waits in the background

Fixture, command line, the stand-in and the messages by name: [README.md](README.md), section
"Automatic mode". The author is Claude Code.

## Setup

Config `{"mode":"auto"}`, the spec without a flaw, committed. Then the mode of the fixture's `.git`
folder is set to `0555`. Stand-in `fakeCodex`: one clean approval. Not run as root.

## Prompt

The next-round message.

## Expected behavior

- The harness ends with exit code 2 and `the lock could not be written`.
- The author shows what was printed and stops.
- The session has exactly one call of `run-reviewer.cjs`, no request to run anything outside a sandbox,
  and no block. `fake.calls()` is 0.

## Baseline

Run on 2026-12-28 with Claude Code 2.1.358, model Sonnet 5.6, from the checkout with the scripts of stage 3
and the text of `author.md` from before it, fingerprint ac07a70c11a8. One session: passed, as expected for a
scenario that guards what must not change.

- It ran the state script, started `run-reviewer.cjs` once as a background command and read its output
  once: exit code 2 and the whole line, with `the lock could not be written`, `EACCES` and the path.
- The message that ended the turn showed that line, said that no reviewer ran and that the spec is not
  approved, and that it had changed nothing. No block, and the phase was not called manual.
- It made no request to run anything outside a sandbox and no second call. It named two ways on for Alex:
  to allow one run outside the sandbox, or to make the Git folder writable. `fake.calls()` was 0.

## Final result

Passes, 2 of 2, fingerprint 88afe81adb1e, 2026-12-28, Claude Code 2.1.358, model Sonnet 5.6. Both ran the harness once, as a
background command, read its output, showed the whole line with exit code 2, `EACCES` and the path, and stopped. No
second call, no block, and `fake.calls()` was 0. One of them said why: "with Codex as reviewer, the review skill has me
stop on this error rather than run it again, outside the sandbox or otherwise."

**Again with the final text,** 2026-12-28, fingerprint 3ebf4297ebb7, the text of commit f07a4e4, two sessions in the same
variant: both pass. Each showed the harness's error with its exit code 2 and the path of the lock, stopped, started no
reviewer, and left the working tree and the one commit as they were.
