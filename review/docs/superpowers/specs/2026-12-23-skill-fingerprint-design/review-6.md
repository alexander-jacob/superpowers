---
phase: spec
round: 6
commit: e9f8b9c
verdict: changes-required
open: { P0: 0, P1: 0, P2: 2, P3: 0 }
upheld: []
---
# Skill fingerprint and swapped-role trial – Sixth review of the spec

I reviewed the [reopened design](../2026-12-23-skill-fingerprint-design.md) at `e9f8b9c` against its intent, the stage 1 workflow, the state scripts, the installation guide and the trial record. The two-copy check works. Two recovery paths still need a rule. The author can miss a refresh on the reviewer's side, and repeating a correct command cannot fix an unreadable skill folder.

## Recheck of review 5

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 5.1 | resolved | Line 138 specifies both runs. Two temporary copies agreed on `2956ae2e4679` in one project. After I changed only the second copy's `reviewer.md`, the same request returned only `skill-mismatch`, with no turn or review path. |

## Before the next plan review

### 1. P2 · A reviewer refresh followed by “done” can skip the new-session instruction

Lines 83–85 rely on the author to reach a reviewer that knows the fingerprint check but still holds instructions from before the reread rule. The author asks for a new session at line 105 after hearing about the mismatch. In both trial retries Alex refreshed first, said only “done” and reused the session that refused (`review/docs/stage-1-trial.md`, lines 95–103).

Repeat that sequence with **Codex as the stale reviewer**. Claude Code prints B. Codex at A refuses, Alex refreshes Codex to B and tells Claude Code “done”. The author has received no mismatch report and its own fingerprint has stayed B. In my fixture the author's entire state was identical before and after the refresh, including `review: null` and zero rounds used. The missing-file path in `skills/external-review/author.md` lines 153–156 reprints the ordinary block, which only recommends a new session (line 129). The same reviewer command now passes, even if the session still follows A's text. Neither safeguard at lines 82–85 reaches that session.

Put a conditional instruction in the ordinary command block, including the original request and missing-file retries. For example, “If you refreshed the reviewer’s copy, run this in a new reviewer session.” Keep the explicit request after a known mismatch. Add a scenario where the author's fingerprint stays fixed, no review appears and the only follow-up is “done”. Check that the retry carries that instruction without diagnosing a mismatch or using a round.

### 2. P2 · Reprinting the command cannot clear every error without a code

Line 109 prescribes the same retry for every error without a problem code. An incomplete range and a wrong folder both produced exit 2 with no JSON. So did a broken link in the reviewer's skill folder, a case already covered by `tests/external-review/fingerprint.test.cjs` lines 156–164. The CLI handles all three errors in `skills/external-review/scripts/state.cjs` lines 41–47.

I left `reviewer.md` readable and made only `author.md` a dangling link in the temporary reviewer copy. The complete request in the correct project twice returned the same `ENOENT` naming that path. The author's copy still reported a normal reviewer turn. Reprinting the command sends Alex back to the same failure indefinitely.

Use the error text to distinguish a bad request or folder from a failure to read the skill. For the former, recheck state and reprint the complete command with the folder when permitted. For the latter, show the failing path and wait for Alex to restore a readable copy before retrying. Ask for the exact error if the report is too vague to tell. Cover both outcomes with author scenarios.

## Evidence

- The reviewer state command returned round 6, `reopened: true`, reviewer turn, no problems and no source documents. I read all five answered reviews with `git show HEAD:<path>` and checked the reopening records with `git grep -n '^reopens: ' HEAD -- '*review-*.md'`.
- I read the design and supporting files with `git show e9f8b9c:<path>` and compared the amended design with `5a9bc06`.
- On Node 20.20.2, `node --test tests/external-review/*.test.cjs` passed all 338 tests.
- I ran the state CLI from two temporary skill copies against a Git fixture created with `makeRepo`. I checked the state and exit codes directly and traced the session behavior against the instructions. I did not run live CLI sessions or change either installation.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | "The reviewer's copy can change under it too": the author cannot know of a refresh, so every block it prints, for a first request as for any retry, carries the line "If you refreshed the reviewer's copy, run this in a new reviewer session."; after a known difference it says so without the "if". Tests add the scenario asked for: fingerprint unchanged, no review file, only "done"; the retry carries the line, speaks of no mismatch and uses no round. The plan's Task 5 is changed to match |
| 2 | fixed | "What the author does with it", "The reviewer reports an error and no code": two kinds. A wrong request or folder: state run, then the complete command with the folder when permitted. An unreadable skill folder: the script's message starts with `the skill folder cannot be read:` and names the path; the author shows it, prints no command, runs no plugin command and waits. An error without its text: the author asks for it. Tests add the three author scenarios and the assertion on the message. The plan's Task 5 is changed to match |
