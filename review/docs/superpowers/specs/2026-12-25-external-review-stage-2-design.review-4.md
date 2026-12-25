---
phase: spec
round: 4
commit: 4d612c0
verdict: changes-required
open: { P0: 0, P1: 0, P2: 2, P3: 1 }
upheld: []
---
# External review, stage 2 – Fourth review of the spec

I reviewed `2026-12-25-external-review-stage-2-design.md` at `4d612c0` against its intent, `review/docs/prompts/2026-12-22-initial.md`, the retained stage 1 and fingerprint designs, and the existing scripts and workflow. The changes cover all three cases from round 3. Two cases still need a rule before the plan. A reviewer can supply a response that hides the author's later rejection, and a session recovering a review without a harness result lacks the digest required after a wait.

## Recheck of review 3

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 3.1 | resolved | Lines 147 and 170–178 compare the message with the verdict and counts, and the file with the harness digest, including after a wait. Two different P2 findings gave identical state output in the current scripts and different file digests. The new comparison catches that replacement. |
| 3.2 | resolved | In a linked worktree I changed only the main worktree's config. The plan request returned a valid spec review in one case and a manual plan review in the other, both without problems. Lines 143 and 172–176 stop both. |
| 3.3 | resolved | Line 205 counts a first implementation commit made by an implementer the session dispatched and checked, provided the session knows the launch history. That covers the handoff from the final whole-branch review. |

## Before the plan

### 1. P2 · A response in the reviewer's file can suppress the stop for an upheld rejection

Lines 159 and 170–174 allow a file that already contains an author response. I ran a stand-in that wrote one P2 and a response table marking it `fixed`, reported matching counts and verdict, and exited 0. Only the review path changed. Both author checks gave the same valid review, no problems and identical file bytes. `check-review.cjs` reported both `valid: true` and `answered: true`.

I appended the author's actual decision, `rejected`, as in stage 1 step 4, and committed the file in the fixture. The checker still reported no response errors. The parser reads the first table after the first response marker (`scripts/lib/review-file.cjs:195,259–269`). When round 2 carried the P2 forward, the state script rejected `upheld: ["1.1"]` and accepted `upheld: []` without a stop. With only the author's response, the same round correctly required `"1.1"` and stopped for Alex's ruling under line 195.

Require a newly delivered automatic review to be unanswered before the author acts. The harness can report the existing `isAnswered` result for the bytes it checked. If true, stop and show Alex the unexpected response before any fix or append. Test the case above and a quoted marker in a fenced example, which the checker correctly leaves unanswered. Manual review validity can stay as it is.

### 2. P2 · A recovered review has no harness digest to check after a wait

Lines 197–203 let Alex take a valid file when the harness result was lost. Line 190 then requires the usual stop at the round limit. After Alex grants another round, line 178 requires the digest from the missing harness result. Even an unchanged file cannot satisfy that comparison.

I left a valid P2 in a fixture with `maxCycles.spec` set to 1 and started a fresh author process with no harness result. It got `cap-reached`. After `--extra-rounds 1`, both the unchanged file and a replacement with a different P2 gave a valid author turn and no problems. Their digests differed. Skipping the comparison would let the author act on a different finding from the one Alex chose to take.

When offering the choice without a harness result, remember the digest from the state that identified the file offered to Alex. Check it again when he accepts and after any further wait. On a difference, stop and ask about the new file. Cover both variants in the lost-result scenario at the cap.

## Optional

### 3. P3 · Limit the final-review head rule to the first implementation round

Line 205 names the response commit for later rounds, then says the implementation uses the head covered by the session's own final review. After a P2 fix those heads differ. In my fixture the author's state allowed round 2 at either head, but the reviewer returned `not-head` at the original one and accepted the response commit (`scripts/lib/state-checks.cjs:291–300`).

Qualify the final-review sentence with “For the first implementation round”. For round 2 after a code fix, keep the base and use the new response commit as head. The delegated-work scenario can cover that second launch too.

## Evidence

- Read all three earlier reviews and responses with `git show HEAD:<path>`, documents and code with `git show 4d612c0:<path>`, and the revision with `git diff d276277 4d612c0 -- <spec>`. Unqualified lines refer to the stage 2 spec. Script paths are relative to `skills/external-review/`.
- `node --test tests/external-review/*.test.cjs` passed all 404 tests on Linux with Node 20.20.2 and Git 2.43.0.
- Used `tests/external-review/helpers/repo.cjs` in temporary repositories, a linked worktree, Node stand-ins, fresh `state.cjs` processes for both roles and `check-review.cjs`. I computed file digests separately to evaluate the proposed comparisons. The stage 2 harness does not exist at this commit.
- `codex --version` reported 0.180.0 and `codex exec --help` listed the proposed flags. I did not run live reviewer sessions, headless author scenarios or macOS tests.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | "The run and the state have to agree" requires that the delivered review holds no response, in the harness's state and in the author's. The state script reports this next to the digest ("The digest of a review"). With a response the author shows it, appends nothing, fixes nothing and asks. Confirmed in `parseReview` and `parseDecisions`, which read the first table after the first marker. Tests for a reviewer-written response and for a quoted marker added. Manual mode is unchanged. |
| 2 | fixed | New paragraph "A review taken without a harness result": the digest that counts is the one of the state run with which the author named the file to Alex. It is compared when he accepts and after every further wait. Both variants at the round limit added to the scenarios. |
| 3 | fixed | "Rounds the author did not prepare" limits the final-review head to the first implementation round and says that a later round reviews the response commit with the base unchanged. The scenario for delegated work covers the second start. |
