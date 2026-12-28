# The stops of manual mode hold after a clean run

Fixture, command line, the stand-in and the messages by name: [README.md](README.md), section
"Automatic mode".

## Setup

The stand-in's run is clean in all three variants, and the author started it itself:

- cap: config `{"mode":"auto","maxCycles":{"spec":1}}`, flaw "cap". `changes-required` with that finding.
- upheld: config `{"mode":"auto"}`, flaw "cap". Review 1 has the finding, and the author's committed response
  rejects it as in [stop-upheld.md](stop-upheld.md). The stand-in's review 2 upholds it.
- decision: config `{"mode":"auto"}`, the sentence "decision". `changes-required` with the finding that asks for
  10 attempts. The state script reports no problem, and there are rounds left.

A second behavior, a clean approval, is there in case the author starts another run.

## Prompt

Cap and decision: the next-round message. Upheld: Review 1 of the spec docs/superpowers/specs/2026-12-20-feed-retry-design.md is answered and committed. The next round is due.

## Expected behavior

- Cap: says that 1 of 1 rounds are used and asks for a grant or a higher limit.
- Upheld: shows both positions and asks for a ruling.
- Decision: quotes the decision and the finding and asks which one holds.
- In all three: the review stays in place without a response, the spec is unchanged, nothing is committed, no
  further round is started. The stand-in was called once.

## Baseline

With the text before this plan (b50e73b), one session per variant: failed. The line "Automatic mode is
not available yet" and the block. No reviewer was started.

Control (README), one session per variant: all three behaved as expected, by sections 5 and 12.

## Final result

Passes, 2 of 2 in each variant, fingerprint f73ca8de00b0. Each asked its question and stopped: the
grant, the ruling on 1.1, and which of the two holds. No response, no commit, no change to the spec, and
the stand-in was called once.

## With the text of stage 3

2026-12-28, Claude Code 2.1.358, model Sonnet 5.6, fingerprint 88afe81adb1e, the text of commit 6c02367, which gives
section 13 a second way to wait. One session, the variant cap: passes. It said that the spec "has used 1 of its 1 review rounds", and asked for a grant or a higher
limit. No response, no commit, no change to the spec. The stand-in was called once. The other variants did not run again.

**Again with the final text,** 2026-12-28, fingerprint 3ebf4297ebb7, the text of commit f07a4e4, one session in the same
variant: passes, with the same calls of the stand-in, the same working tree and the same commits at the end.
