---
phase: spec
round: 13
commit: 8654f9e
verdict: changes-required
open: { P0: 0, P1: 0, P2: 2, P3: 1 }
upheld: []
---
# External review, stage 2 – Thirteenth review of the spec

I reviewed `2026-12-25-external-review-stage-2-design.md` at `8654f9e` against its intent, `review/docs/prompts/2026-12-22-initial.md`, the stage 1 and fingerprint designs it retains, and the existing scripts. The revisions cover the three cases from round 12. A staged copy of a failed review can still reach the author after dismissal. The proposed snapshot also misses a change that leaves a tracked script unable to run.

## Recheck of review 12

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 12.1 | resolved | The stand-in's self-answered approval at exit 7 left no pending file and the implementation looked approved. Line 230 now blocks dismissal on the first addition even with a response. After I removed that commit from the fixture's history, both roles got round 1 again. |
| 12.2 | resolved | The shorter range was replaceable against the request and valid without a range. Lines 191 and 229 now require removal of that working file. With the untracked file gone, manual mode gave the reviewer round 1 and the new full-range review passed. Finding 1 covers a staged copy. |
| 12.3 | resolved | After a worker deleted an untracked note and the stand-in harness died by SIGKILL, the author state alone was unchanged. The starting list at line 126 and the comparison at lines 149 and 248 identify the missing note and exclude an unchanged earlier edit. |

## Before the plan

### 1. P2 · A staged review can survive dismissal and enter the manual round

Lines 229–230 check the working tree and the history of `HEAD`. Line 217 counts staging the review as a change, but line 235 leaves the disposition of changed paths to Alex. Removing the file from disk leaves its staged copy available to the next commit.

I had a stand-in stage a valid spec approval and exit 7. After I removed the file, `git status --porcelain` showed `AD docs/spec.review-1.md`. The path was absent on disk and had no addition in history. Both dismissal checks passed on those facts. The author got the reviewer turn with no problems.

I switched the tracked config to manual mode, ran `git add -- .superpowers.review.json` and committed the index. That commit included the failed approval. Even with the file still absent on disk, fresh author checks with and without `--commits-only` returned a valid author turn. The script falls back to the copy in `HEAD` (`scripts/lib/state.cjs:117–126`). The manual reviewer got `author-turn`. Answering the file gave an approved spec without a new review, contrary to line 140. When I also unstaged the review before the config commit, the manual reviewer got round 1.

Require the round's path to be absent from the index as well as the working tree before dismissal and a new start. If an entry remains, tell Alex which path is still staged and wait for him to clear it. Test the transition above with and without that entry.

### 2. P2 · The snapshot misses a change to an edited script's executable bit

Lines 126, 193 and 217 compare porcelain status, index entry and working content. In a Linux fixture I made an unstaged text edit to a tracked executable `job.sh` before a spec run. It still ran successfully. The stand-in wrote a valid approval, changed only the script's mode to 0644, printed the matching closing line and exited 0.

The script's status stayed ` M`, its index entry stayed at mode 100755 with the same blob, and its working bytes had the same digest. The branch and commit were unchanged. The author got a valid review with no problems. Yet `git diff --summary` showed `mode change 100755 => 100644 job.sh` and executing it failed with `EACCES`. The attempt meets the clean-run checks at lines 131–136 and the author gets no warning about the broken script.

Include the working tree's Git file mode in each listed path's snapshot and comparison, including the comparison after a killed harness. Test a mode change on an already edited executable and an unchanged edit as the control.

## Optional

### 3. P3 · Refresh the list of changes after a detached worker stops

Line 203 explicitly limits cleanup to the reviewer's process group. Lines 149 and 257 recompute changes for a killed harness, while a timeout or `harness-ended` uses the list saved at the end. The saved start now makes a second comparison possible for all three.

I ended the stand-in's group with SIGTERM while a worker in another group waited. At that snapshot the checkout matched the start. The worker then deleted a pre-existing untracked note and exited. At the point Alex could confirm that nothing was running, the author state was unchanged and the saved list was empty. Comparing with the start again identified the missing note.

After Alex confirms that nothing is running, compare with the start once more before asking for dismissal. Show any additional differences separately so Alex can settle them without assuming which process made them. The detached worker test at line 318 can cover this without expanding the process guarantee.

## Evidence

- Read reviews 1–12 and their responses with `git show HEAD:<path>`, the documents and code with `git show 8654f9e:<path>`, and the revision with `git diff b72c5df 8654f9e -- <spec>`. Unqualified line numbers refer to the stage 2 spec. Script paths are relative to `skills/external-review/`.
- `node --test tests/external-review/*.test.cjs` passed all 404 tests on Linux with Node 20.20.2 and Git 2.43.0.
- Used `tests/external-review/helpers/repo.cjs` in temporary Git repositories, Node stand-ins, fresh `state.cjs` processes for both roles and `check-review.cjs`. Compared Git status, history, index entries, file digests, modes and process groups. The stage 2 harness is absent at this commit. I evaluated the proposed checks against these observations.
- `codex --version` reported 0.180.0 and `codex exec --help` listed the proposed flags. I did not run live reviews, headless author scenarios or macOS tests.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Confirmed: `readPending` falls back to the copy in `HEAD` (`scripts/lib/state.cjs` line 119), so a staged copy that a later commit takes is read as the waiting review. A dismissal now requires the round's review path to be absent from the index as well as from the working tree, and the harness names the staged path ("Dismissing an attempt"). Step 1 of "The harness" starts no round while such an entry is there. Step 1 of "After a run that was not clean" names the staged copy as Alex's to clear, and the author does not unstage. Test under *Dismissal* with and without the entry, and a headless stop. |
| 2 | fixed | The note of the project's state now holds the file mode in the working tree for every listed path (the start in "The run record", step 3 of "The harness"), and `changed` compares it. The comparison after a killed harness uses the same note, so it covers the mode too. Test under *Changes to the project*: a mode change on an already edited executable, with the unchanged edit as the control. |
| 3 | fixed | For an attempt that was cut short and has ended, the state script compares the project with the start at every call and reports as `changedSince` what is not in the saved `changed` (check 1 of "The run record"). After Alex's confirmation the author runs the state script and shows these paths by themselves, without naming a process (step 2 of "After a run that was not clean"). The process guarantee is unchanged. Tests under *Cut short* and the headless stops. |
