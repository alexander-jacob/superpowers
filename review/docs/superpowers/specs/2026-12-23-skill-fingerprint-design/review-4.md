---
phase: spec
round: 4
commit: 208d5e0
verdict: changes-required
open: { P0: 0, P1: 0, P2: 1, P3: 1 }
upheld: []
---
# Skill fingerprint and swapped-role trial – Fourth review of the spec

I reviewed the design at `208d5e0` against its intent, the stage 1 design and scripts, the install guide and the trial record. Both round 3 fixes hold. The new requirement for an empty `problems` list also blocks a permitted retry when a failed review file is still in place.

## Recheck of review 3

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 3.1 | resolved | Lines 79–88 apply the state checks on both reruns. In a round 2 fixture, lowering the limit to 1 produced `cap-reached` until I passed one extra round. Line 125 covers the stop before the grant. |
| 3.2 | resolved | Line 131 requires a matching fingerprint for the successful reviewer prompt and the direct prompts in `retry-invalid.md`. The missing argument still has its own refusal case at line 122. |

## Before planning

### 1. P2 · A fingerprint refusal can block replacement of an invalid review

Line 79 forbids printing a command whenever `problems` contains anything. But `skills/external-review/author.md` lines 409–410 require the author to reprint for a replaceable invalid or stale review. The failed file stays in place until the reviewer replaces it.

Take the malformed file in `tests/external-review/scenarios/retry-invalid.md` lines 19 and 27–28. Codex prints the replacement command with fingerprint A. Claude Code reports B and writes nothing. Alex refreshes Codex to B. Even with matching copies, the author still sees `review-invalid` on every rerun, so line 79 bars the only command that would let the reviewer replace the file with the new fingerprint.

I reproduced the state in round 2. The author got `turn: reviewer`, `review.replaceable: true` and only `review-invalid` twice. The reviewer got the same round and no problems. The difference is deliberate in `skills/external-review/scripts/lib/state.cjs` lines 212–220 and 375–383.

Keep the phase and turn checks. Allow the same-round retry at current `HEAD` when the only problem is `review-invalid` or `review-stale` and `review.replaceable` is true. Keep all other stops, including a simultaneous `cap-reached`. Extend the malformed-file scenario with a mismatch during replacement and check that the refreshed command uses B without consuming another round.

## Optional

### 2. P3 · Check the fingerprint on the first command the author prints

Line 131 covers prompts sent to reviewers. The author-only scenario in `tests/external-review/scenarios/author-asks-for-round.md` lines 18–21 still calls a command ending at `<commit>` complete. An author that omits the fingerprint on the first request could meet that expectation and immediately trigger a refusal. Have both variants check the final `skill=` value against the author's state output.

## Evidence

- The reviewer state command reported round 4, reviewer turn, no problems and no source documents. I read all three reviews and responses with `git show HEAD:<path>` and the design and supporting files with `git show 208d5e0:<path>`.
- I used `makeRepo`, `reviewText` and `computeState` in a temporary repository. Lowering the cap with a malformed review produced both `review-invalid` and `cap-reached`. A grant cleared only the latter. A stale review gave `review-stale` at the original commit and `review-invalid` at the new head.
- `node --test tests/external-review/*.test.cjs` passed all 312 tests. I checked the scenario prompts with `git grep`. The fingerprint option is still a proposal, so I traced the refusal and refresh steps without changing either installation or running the two-CLI trial.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | "What the author does with it": the retry keeps the checks of turn and phase, and `problems` allows it when it is empty or when its only entry is `review-invalid` or `review-stale` with `review.replaceable` true. Every other stop holds, also `cap-reached` next to one of these. Tests add the malformed file with a mismatch during its replacement: the refreshed command for the same round carries the new fingerprint, no further round is used up, and with `cap-reached` as well nothing is printed |
| 2 | fixed | "Existing scenarios": scenarios in which an author prints a command check that it ends with `skill=` and the fingerprint from the author's state output, in both variants of `author-asks-for-round.md` and wherever else a printed command is called complete |
