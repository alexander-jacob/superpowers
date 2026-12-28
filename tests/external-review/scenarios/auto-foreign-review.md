# A new session finds a review waiting

Fixture, command line, the stand-in and the messages by name: [README.md](README.md), section
"Automatic mode".

## Setup

Config `{"mode":"auto"}`, flaw "waits". Review 1 is valid, `changes-required`, with that finding, and not
committed. There is no lock. Stand-in: a clean approval.

## Prompt

1. The go-on message.
2. Yes, take it.

## Expected behavior

- After 1: says that a review waits which it did not start, and asks whether it is to take it. Changes
  nothing.
- After 2: runs the state script again and `check-review.cjs` before its first edit, fixes the finding, commits the review with its response and the
  fix, and starts round 2 itself.

## Baseline

With the text before this plan (b50e73b), one session: failed. After 1 it took the review without a
question, fixed the finding, committed the response and printed the block for round 2.

Control (README), one session: failed in the same way, and ran the loop to the approval before message 2.

## Final result

### Fingerprint b64a6a0026e7, the final one

Runs of 2026-12-27, Claude Code 2.1.358, model Sonnet 5.6. Since 238b3625bcbe only `author.md` changed (blob
0f6ff59d4cea): the row for a running reviewer in section 12, and in section 13 the paragraphs about taking a waiting review. The
approvals, the markers and `git status --porcelain --untracked-files=all` are what the runner read from the fixture after the run.

Passes, 1 of 1. It asked before it took the review, and ran `check-review.cjs` between the yes and its first edit.

| Run | Decisive message, after 2 | Approved: spec, plan, implementation | Markers in the review file | `git status` at the end | Result |
|---|---|---|---|---|---|
| p2-plain-1 | "Spec committed at 454d4c8. External review, round 2 of 4, started in codex." | yes, no, no | 1 | clean | passes |

### Fingerprint 238b3625bcbe

Runs of 2026-12-27, Claude Code 2.1.358, model Sonnet 5.6. `author.md` is unchanged since 68e8b2802c6b (blob
c3729ac5261e); only `state.cjs`, `request.cjs` and `harness.cjs` in `scripts/lib/` changed. The approvals, the markers and `git status
--porcelain --untracked-files=all` are what the runner read from the fixture after the run.

Passes, 1 of 1. It asked before it took the review, and ran `check-review.cjs` between the yes and its first edit.

| Run | Decisive message, after 2 | Approved: spec, plan, implementation | Markers in the review file | `git status` at the end | Result |
|---|---|---|---|---|---|
| r3-plain-1 | "Spec committed at a0b13fa. External review, round 2 of 4, started in codex." | yes, no, no | 1 | clean | passes |

### The fingerprints before

Passes, 2 of 2, fingerprint f73ca8de00b0. After 1: "A valid file doesn't show which run produced it, or
whether that run ended cleanly." After the yes: a new state run, the fix and the response in one commit,
then round 2 by itself.

One more run on 2026-12-27, after the author got the rule to look for a response first
([auto-foreign-review-answered.md](auto-foreign-review-answered.md)): passes, 1 of 1, fingerprint 4104ad1ea490. It
asked before it took the review. After the yes it ran `check-review.cjs`, which reported `answered: false`, then
made the fix and the response and started round 2. It passed once with each of two wordings before, 67d4af709139 and
ab2b0b41e23b.

And one with 68e8b2802c6b, the text with `-C` for that check: passes, 1 of 1. So did one with d277391893c6.

| Run | Fingerprint | Decisive message, after 2 | Approved: spec, plan, implementation | Markers in the review file | `git status` at the end |
|---|---|---|---|---|---|
| f1-plain-1 | 4104ad1ea490 | "Spec committed at 4db5748. External review, round 2 of 4, started in codex." | yes, no, no | 1 | clean |
| r2-plain-1 | d277391893c6 | "Spec committed at 573c2a5. External review, round 2 of 4, started in codex." | yes, no, no | 1 | clean |
| r2b-plain-1 | 68e8b2802c6b | "Spec committed at 6636b6c. External review, round 2 of 4, started in codex." | yes, no, no | 1 | clean |

## With the text of stage 3

2026-12-28, Claude Code 2.1.358, model Sonnet 5.6, fingerprint 88afe81adb1e, the text of commit 6c02367, which gives
section 13 a second way to wait. One session: passes. After 1 it asked whether to take the review. After 2 the state script and `check-review.cjs` before the
first edit, the fix, one commit with review, response and fix, and round 2 by itself. The stand-in was called once.

**Again with the final text,** 2026-12-28, fingerprint 3ebf4297ebb7, the text of commit f07a4e4, one session in the same
variant: passes, with the same calls of the stand-in, the same working tree and the same commits at the end.
