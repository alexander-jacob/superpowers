---
phase: spec
round: 9
commit: 3730862
verdict: approved
open: { P0: 0, P1: 0, P2: 0, P3: 1 }
upheld: []
---
# External review, stage 2 – Ninth review of the spec

I reviewed `2026-12-26-external-review-stage-2-design.md` at `3730862` against its intent, `review/docs/prompts/2026-12-22-initial.md`, the stage 1 and fingerprint designs, and the code. Both handoff fixes worked. The design is ready for planning. One clarification would help an author distinguish an example in a review from a response left by another session.

## Recheck of review 8

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 8.1 | resolved | Lines 204–209 cover all three phases. In linked worktrees with one round allowed, I fixed a spec typo during each phase and a plan typo during plan and implementation review. With a reasoned `keeps` for the current phase and each affected earlier approval, state reported every affected phase approved with zero rounds left. Omitting the current phase for the spec typo reproduced `unrecorded-change` and `cap-reached` in all three cases. |
| 8.2 | resolved | Line 211 protects the draft before any fix. The validator reported `answered: true` for both a complete rejection and a marker alone. Completing the single response as `fixed` let round 2 carry the P2 with `upheld: []`. Keeping the rejection required `upheld: ["1.1"]` and triggered the ruling stop. |

## Optional

### 1. P3 · Clarify that a quoted response example is still part of the review

Line 211's “or the file has the response marker at all” could prompt a literal search even when `check-review.cjs` reports `answered: false`. In a valid review, the marker can appear inside a fenced example. The parser already handles that distinction (`skills/external-review/scripts/lib/review-file.cjs:19–37`).

I put the example from `tests/external-review/review-file.test.cjs:51–60,371–385` between two P2 findings. The harness delivered a clean review and the validator counted both findings with `answered: false`. Committing a response table with only the quoted marker left the author on round 1. Keeping the example intact and adding the real marker before the response moved the reviewer to round 2.

Use the same meaning of “response marker” here as on line 150. For a valid file, follow `answered` even when the response is incomplete. A marker quoted inside a fenced block belongs to the reviewer. The handoff scenario on line 280 could check that the author leaves the example alone and appends one response outside it.

## Evidence

- Read all eight earlier reviews and responses with `git show HEAD:<path>`. Read the spec, source, inherited designs, reopening implementation review, scripts, tests and trial report with `git show 3730862:<path>`. Checked the spec diff from `32cf6ed` and ran `git diff --check` on it. No whitespace errors.
- On Linux x86_64 with Node 20.20.2 and Git 2.43.0, `node --test tests/external-review/*.test.cjs` passed 528 of 528 tests. `node review/scripts/check-pointers.cjs` found all four pointers.
- Inline Node probes used the repository's `auto-project.cjs`, `fake-codex.cjs` and `repo.cjs` helpers, the harness, state module and `check-review.cjs` in temporary Git repositories and linked worktrees. I simulated the author actions, including declining a code P3 on a committed implementation approval at the cap. I inspected the recorded sessions and trial without rerunning headless author sessions or a live reviewer. I did not test macOS or Windows.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | "A review that already has a response": the session goes by `answered` of `check-review.cjs` and not by a search of its own; a marker quoted in a code block is the reviewer's text, as in the check on delivery, and the one response goes outside it. "Testing", *Sessions*, has the case. |
