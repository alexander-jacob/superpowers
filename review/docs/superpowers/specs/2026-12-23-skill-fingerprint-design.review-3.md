---
phase: spec
round: 3
commit: fe2ff80
verdict: changes-required
open: { P0: 0, P1: 0, P2: 1, P3: 1 }
upheld: []
---
# Skill fingerprint and swapped-role trial – Third review of the spec

I reviewed the design at `fe2ff80` against its intent, the stage 1 workflow and scripts, the install guide and the trial record. Both fixes from round 2 hold. The remaining blocker is that the retry instructions can send a round the author's fresh state says needs a grant.

## Recheck of review 2

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 2.1 | resolved | Lines 73–79 compare the author's current fingerprint with the one remembered from the earlier run before comparing it with the reviewer's. If Alex refreshes A to B before bringing back B, the author rereads both files before reprinting. Line 124 makes the reread observable. |
| 2.2 | resolved | Line 96 limits records to approved phases. The stage 1 state at this commit and a temporary repository with both records confirm that the spec and plan stay approved while the implementation still reports an unrecorded change. |

## Before planning

### 1. P2 · An unconditional retry can exceed the round limit

Lines 77–86 make the comparison the only decision and direct the author to print the same round in both branches. Suppose the author prints spec round 2 of 2. The reviewer refuses a truncated paste. Before returning the refusal, Alex lowers `maxCycles.spec` to 1. The fingerprints agree, but the author's fresh run now reports `cap-reached`. Line 79 says to reprint while `skills/external-review/author.md` lines 115–116 and 412 require the author to stop and ask.

I reproduced this at an unchanged `HEAD` in a fixture. The reviewer still got round 2 with no problems because only the author checks the cap (`scripts/lib/state.cjs` lines 253–261 and 375–383). With an approving round 2 file, the author then got `review.valid: true`, `used: 2`, `max: 1` and no problems. There is no later check to catch the extra round.

Require the author to apply the usual state rules on both reruns, including after the refresh. Use the fingerprint comparison to decide whether to advise a refresh. Reprint only when the current state still permits that retry. Extend the truncated-paste scenario at line 122 with the lowered limit and require a grant before the command is printed again.

## Optional

### 2. P3 · Keep a successful reviewer scenario runnable with the new command

The prompt in `tests/external-review/scenarios/reviewer-writes-only-review.md` line 13 omits the fingerprint. Under lines 59–66 it will now stop at `skill-mismatch` before it can exercise the file and verdict checks at lines 17–21. The new headless reviewer cases at lines 119–120 both exercise refusals.

Give the successful scenario the matching `skill=` argument from the fixture's author state. Keep the missing argument in the dedicated refusal case. The same adjustment would let the direct reviewer prompts in `retry-invalid.md` line 21 still reach `author-turn`.

## Evidence

- The reviewer state command returned round 3 with no problems and no source documents. I read both previous reviews and responses with `git show HEAD:<path>` and checked the design and supporting files with `git show fe2ff80:<path>`.
- The stage 1 plan state at `fe2ff80` showed the spec and plan approved and the implementation affected by the new spec and its first two reviews. In a temporary repository, I added a second feature, then a pointer with `keeps: spec` and `keeps: plan`. The approval flags stayed true, true, false.
- I used `tests/external-review/helpers/repo.cjs` and `computeState` to check the round limit before and after the edit and with a valid second review. `node --test tests/external-review/{skill-files,state-checks,state-turns}.test.cjs` passed all 132 tests.
- I traced the proposed fingerprint steps on paper. This commit has no fingerprint option yet. I did not change either installation or run the two-CLI trial.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | "What the author does with it": the comparison of the fingerprints decides only whether to advise a refresh. Printing the command again is asking for a round and follows the usual rules: on every state run named there the author goes on only with no problems, the reviewer's turn and the phase it asked about, and otherwise does what the output calls for and prints no command. Both branches say "if the state permits it". Tests add the truncated paste with the limit lowered in the meantime: no refresh advice, a request for a grant, no command |
| 2 | fixed | New section "Existing scenarios" under Tests: `reviewer-writes-only-review.md`, the direct reviewer prompts in `retry-invalid.md` and any other scenario that starts a reviewer and expects it to get past the refusal get the matching `skill=` argument; the missing argument stays in the scenario that is about it |
