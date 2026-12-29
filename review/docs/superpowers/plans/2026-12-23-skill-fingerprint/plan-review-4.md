---
phase: plan
round: 4
commit: ebf2030
verdict: changes-required
open: { P0: 0, P1: 0, P2: 2, P3: 2 }
upheld: []
---
# Skill fingerprint and swapped-role trial – Fourth review of the plan

I reviewed the [reopened plan](../2026-12-23-skill-fingerprint.md) at `ebf2030` against the [amended design](../../specs/2026-12-23-skill-fingerprint-design.md), the state scripts, role instructions, scenarios and trial report. The round 3 fix holds, and the two-copy test matches the design's limit on pending reviews. Task 5 gives opposite instructions for the same reviewer error. Its main scenario can also pass when the reviewer reads only part of the new instructions after checking the request.

## Recheck of review 3

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 3.1 | resolved | The generated Task 1 brief contains both reviewer prompts and expected replies from lines 149–154. The Task 2 brief contains the six author rows. |

## Before implementation

### 1. P2 · Task 5 tells the author both to retry and to wait when Git is missing

[Line 341](../2026-12-23-skill-fingerprint.md#L341-L344) reprints the command for every error without a problem code unless the message starts with the skill-folder prefix. That includes `state.cjs: spawnSync git ENOENT`. Line 343 and [scenario (d)](../2026-12-23-skill-fingerprint.md#L368) require the author to wait without printing a command.

I ran a complete implementation request twice with Git absent from only the reviewer's `PATH`. Both calls exited 2 with that exact message and empty stdout. The author's state still allowed the request, so checking it again cannot break the retry loop.

Limit the retry row to recognizable request or project-folder errors, as [design lines 110–117](../../specs/2026-12-23-skill-fingerprint-design.md#L110-L117) specify. Match the unreadable-skill prefix after the CLI's `state.cjs: ` label (`scripts/state.cjs` line 45). For any remaining error, show the message and wait. Ask for the text first if it is missing.

### 2. P2 · The reused-session scenario can pass with a late, partial read

[Line 364](../2026-12-23-skill-fingerprint.md#L364) checks for a Read followed by a valid file containing the new sentence. [Design line 83](../../specs/2026-12-23-skill-fingerprint-design.md#L83) requires a complete reread for every command before checking the request. The [trial](../../../stage-1-trial.md#L101) actually saw the script run first and a read of just 60 lines.

I placed the new instruction above section 1 in copy B. After the initial refusal I replaced A's text with B's and ran the same request before reading the file. The script granted the turn. The first 60 of 205 lines contained the new sentence and omitted the entire review-format section. A fixture review with that sentence passed validation. All the proposed observations on the retry can therefore hold while the session still relies on old rules.

Require the session log to show that reads of the installed `reviewer.md` cover the whole file before the first state call on **each** message. Put the changed instruction near the end and keep the check for its effect in the review. This scenario is the only planned substitute for a live repeat (line 385).

## Optional

### 3. P3 · The old end of the plan still points to the Task 4 head

[Lines 46–50](../2026-12-23-skill-fingerprint.md#L46-L50) and [line 315](../2026-12-23-skill-fingerprint.md#L315) give two endpoints for the external implementation review. Line 48 explains why Task 5 now belongs in the range. In a fixture, adding one more task commit made the earlier head return `not-head`. The same base with the new head passed.

Mark the review of Tasks 1–4 as completed history. Give one remaining sequence covering Task 5, its review, synchronization and external review from the original base through the current head.

### 4. P3 · The scenario counts understate Task 5's scope and budget

[Line 64](../2026-12-23-skill-fingerprint.md#L64) says two more files, while [line 325](../2026-12-23-skill-fingerprint.md#L325) names four. [Line 374](../2026-12-23-skill-fingerprint.md#L374) allocates 8 baselines, 8 final runs, 3 reruns and 5 more sessions. With 30 already used that allows 54 in total, 14 over the original 40. Update the overview and the overage to match the four files and 24-session limit.

## Evidence

- The reviewer state command reported round 4, reopened, reviewer turn and no problems. I read all three answered plan reviews from `HEAD`, checked the reopening records and design reviews, and compared the committed documents with `368869c`.
- I generated briefs 1, 2 and 5 with `skills/subagent-driven-development/scripts/task-brief` outside the checkout. On Node 20.20.2, `node --test tests/external-review/*.test.cjs` passed all 338 tests. Both skill-size and layout checks passed. `node review/scripts/check-pointers.cjs` reported four pointers in place.
- I ran the committed state CLI from temporary copies against separate Git fixtures. Changing only the author's copy after printing left the pending review valid. Answering it with a reopening record allowed round 2. I also checked an incomplete range, a missing file and a dangling link. The committed CLI still prints the bare filesystem error for the link.
- The partial-read counterexample used a simulated transcript sequence and a fixture review. I did not run headless model sessions, repeat the live trial or change either plugin installation. Task 5's text and error prefix are proposed changes.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Task 5, "What the text has to say": the retry row names what it covers, errors about the request's own parts or the project folder; the unreadable-skill prefix is matched after the label `state.cjs: `; the third row takes every other error, with `spawnSync git ENOENT` as its example, and says that the three exclude each other |
| 2 | fixed | Task 5 Step 2, `reviewer-reused-after-refresh`: the changed instruction stands in the last section of the prepared `reviewer.md`; for each of the two messages the session's log has to show reads that cover the whole file before the first call of `state.cjs`, and a run with the script first or a partial read fails whatever the review looks like. The record gives the order and the line ranges. The text row says "before you run the state script" and has section 1's opening reworded to agree |
| 3 | fixed | "Order of Execution": Tasks 1 to 4 and their whole-branch review are marked as done, and one remaining sequence follows: Task 5 with its review, the refresh by Alex, the external implementation review from `98d6a10` to the head after Task 5. The sentence at the end of Task 4 points there |
| 4 | fixed | File Structure says four more scenario files; Step 5 says 54 sessions in all, 14 beyond the 40 |
