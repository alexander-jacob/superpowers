---
phase: implementation
round: 4
commit: 7100f05
base: 3642e8e
verdict: changes-required
open: { P0: 0, P1: 0, P2: 4, P3: 1 }
upheld: []
---
# External review, stage 3 – Fourth review of the implementation

I reviewed all 55 files in `3642e8e..7100f05` against the [design](../../specs/2026-12-28-external-review-stage-3-design.md) and [plan](../2026-12-28-external-review-stage-3.md) at `7100f05`. All 598 tests passed in both environments from review 3. I reproduced a tracked filter running before the reviewer started, a staged draft lost on retry and a previously working checkout that can no longer start a review. The final wording also lacks part of the scenario coverage required by the plan.

## Recheck of review 3

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 3.1 | open: 1 | The harness refused the original submodule and inherited `GIT_CONFIG` cases. The new walk skips a checked-out submodule when its name cannot be decoded as UTF-8. |
| 3.2 | open: 2 | The cached diff exposed the original draft. An unstaged marker and a staged marker each passed on their own. A configured Markdown text converter hid a staged draft. |
| 3.3 | resolved | The full suite passed with the two settings the harness supplies. All five controls that failed before passed. Finding 5 concerns a different variable and a new test. |
| 3.4 | resolved | Each suite had its own temporary directory. Both were empty after the tests, including the two state fixtures. |

## Before approval

### 1. P2 · A submodule name that is not UTF-8 lets Git run its filter before the reviewer starts

[Git returns the original path bytes with `ls-files -z`](https://git-scm.com/docs/git-ls-files/2.43.0#_output). At `skills/external-review/scripts/lib/git.cjs:117–120`, the walk decodes those bytes with `Buffer.toString()` before checking for `.git`. A replacement character changes the path. The walk then treats the submodule as absent, although the status call at `project-changes.cjs:24` still enters it.

I used three Linux fixtures with the same submodule, a tracked pass-through clean filter on its README and a timestamp change to that file. For `lib` and UTF-8 `café`, the harness exited 2 with zero filter starts. For `caf` followed by byte `0xe9`, `checkoutFilters` returned an empty list. With no `claude` on the test PATH, Git's trace showed one filter start before `spawn claude ENOENT`. With the stand-in I counted four starts and the harness returned `clean: true`.

That leaves a project program running outside the sandbox in the case covered by design line 23. Validate each gitlink path before using it as a string. If the bytes cannot round-trip, refuse the run before status and identify the path with escaped bytes. Add both start cases to the submodule tests, using the byte-name fixture pattern in `tests/external-review/harness-runs.test.cjs:262–277`.

### 2. P2 · A text converter can hide a staged draft from the opt-out retry

At `skills/external-review/author.md:61`, an empty `git diff --cached -- <spec>` permits the retry when the working diff shows only the separator and marker. [Git enables text conversion by default for these diffs](https://git-scm.com/docs/git-diff/2.43.0#Documentation/git-diff.txt---no-textconv). A converter can omit content that a [commit by path](https://git-scm.com/docs/git-commit/2.43.0#_examples) will replace.

I repeated shape (j) with `*.md diff=markdown` and a `diff.markdown.textconv` that drops standalone HTML comments. After the first commit failed on `index.lock`, I staged the original spec plus `<!-- DRAFT: also retry on 429 -->` and left the working file with just the opt-out addition. Status showed `MM`. The two prescribed commands showed only the opt-out addition and an empty cached diff. The path commit succeeded and the draft was gone from the index, working copy and new commit.

With `--no-textconv --no-ext-diff` the cached diff showed the draft. Use those options on both comparisons and stop if either command fails. Add this variant to (j) and keep the two cases where the marker is the only change.

### 3. P2 · The new full-index scan prevents automatic review in a large sparse checkout

`skills/external-review/scripts/lib/git.cjs:117` collects the entire output of `git ls-files --stage -z` through the 64 MiB buffer at line 36. It does this even in a project with no submodules, for both authors, before the lock at `harness.cjs:97`.

I made a clean sparse checkout with three project files and 520 directories of 1,000 tracked files each under an excluded `vendor/` tree. The listing was 75,920,233 bytes. State returned `turn: reviewer`. Both directions at `7100f05` failed with `spawnSync git ENOBUFS` in `submodules`. The Claude Code author command exited 2 with zero reviewer calls. On that same checkout the harness from `3642e8e` started the Codex stand-in once and completed cleanly. This regresses the existing direction covered by design line 24.

Read the NUL-delimited listing incrementally, retaining only gitlinks and any incomplete record. Wait for successful completion before accepting the list. Test a listing larger than the buffer and a gitlink near its end so the check cannot silently truncate it.

### 4. P2 · The final wording lacks the scenario runs required for completion

Plan lines 550–552 and 636 require runs with the final text. [The scenario record](../../../../../tests/external-review/scenarios/README.md) at lines 857–878 reports targeted runs for `1be58b2f6324` and explicitly leaves the rest at the previous wording. The change to section 1 is in the table both authors read. The new retry cases exercise that row, but they do not establish the outcomes of the other scenarios.

For example, the last two [manual rounds](../../../../../tests/external-review/scenarios/codex-manual-round.md) used `32d1e6a1774b`. Neither lock scenario for Codex, `auto-lock-stops` nor the three small-change scenarios has a run recorded with the new text. This is a gap in the evidence. I saw no evidence that these scenarios failed with this version.

Once the wording is settled, run the missing cases at the frequencies in Task 5, step 7, or record Alex's agreement to the narrower set and which earlier results count.

## Optional

### 5. P3 · The new environment test fails when the caller sets `GIT_CONFIG_SYSTEM`

`tests/external-review/helpers.test.cjs:189–194` collects every variable beginning with `GIT_CONFIG` and expects exactly two. The helper sets `GIT_CONFIG_NOSYSTEM=1` and leaves `GIT_CONFIG_SYSTEM` in place. Running `GIT_CONFIG_SYSTEM=/dev/null node --test tests/external-review/helpers.test.cjs` gave seven passes and one failure, with that extra key as the only difference. All eight passed without it.

Check the specific inherited settings supplied at lines 183–186 and the two isolation settings, or clear `GIT_CONFIG_SYSTEM` in the fixture too.

## Evidence

- Read the three earlier reviews and responses with `git show HEAD:<path>`, both documents at `7100f05` and the full diff. The state script returned round 4 with no problems. The installed skill and checkout matched. The comparison with `2e0137d` for `SKILL.md` and `reviewer.md` was empty.
- On Linux with Node 20.20.2 and Git 2.43.0, `node --test tests/external-review/*.test.cjs` passed 598 tests with none skipped under a temporary path containing `alex's test`. The same suite passed 598 with none skipped under `GIT_CONFIG_PARAMETERS="'core.fsmonitor=false'" GIT_OPTIONAL_LOCKS=0`.
- `node review/scripts/check-pointers.cjs` reported four pointers in place. `bash tests/skill-size/test-skill-size.sh` passed. `git diff --check 3642e8e 7100f05` reported blank lines at EOF in `stage-3-trial.md` and `last-message.test.cjs`.
- Ran the disposable Git, worktree and harness checks above. In each phase a progress result followed by approval kept the file. An error result followed by approval gave `reviewer-error` and moved it. All 768 additional reader checks passed across chunk boundaries, multibyte characters, escaped types, nested events, LF, CRLF and truncated tails.
- I inspected the committed scenario and trial records. I did not repeat the live model sessions, Alex's interactive trial or tests on macOS or Windows.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | rejected | Ruling by Alex: rejection accepted, the check that this finding extends is taken out instead of being hardened further. The harness no longer looks for a filter program and no longer refuses on one: `checkoutFilters`, the walk through the submodules and the refusal are gone from `scripts/lib/git.cjs` and `scripts/lib/harness.cjs`, so there is no submodule path left to decode. Alex's decision of 2026-12-29, which replaces his ruling in review 2: this stage is to get the review working, he runs it mostly on virtual machines without a sandbox, and hardening against what Git runs comes later. A filter that the Git config of the checkout or of a submodule names runs when the harness calls Git, as in every Git call in that checkout. `review/docs/install.md` names that as a limit, and `review/docs/stage-3-trial.md` lists it under "Open". The monitor and the hooks stay switched off for the scripts' calls. Tests in `harness-start.test.cjs`: a filter in the config of the checkout, of the caller, of the person or of a submodule does not stop the start. |
| 2 | fixed | Ruling by Alex: fix required, the comparison that a text converter can fool is gone, and with it the commit it stood before. The row of section 1 of `author.md` for `documents.optOutUncommitted` now has the author stop and say that the line is not committed; Alex commits the spec with the line or takes the line out, the author does neither on its own, and runs the state script again when he says it is done. Test "author.md does not carry on from an opt-out line that is not committed" in `skill-files.test.cjs`. What is left: when Alex answers "Commit it.", the text says nothing, and a session commits the spec by path as it would any file he names. In the sessions with the final row, 2 of 2 did that, and 2 of 2 with a draft staged in the spec committed nothing and asked. A wording that forbade the commit also on his word held in 0 of 4 sessions and was taken out again. A draft that a text converter hides was not tried; under the decision in row 1 that is left for later. Records: `tests/external-review/scenarios/codex-auto-refused.md`, "After review 4 of the implementation", and `install.md`. |
| 3 | fixed | The scan is gone with the check of row 1: the scripts no longer call `git ls-files --stage`, and `runReviewer` calls Git before the start as it did at `3642e8e`, apart from the settings that switch off the monitor and the hooks. |
| 4 | fixed | Alex's agreement to the narrower set is recorded in `tests/external-review/scenarios/README.md`, "After review 4 of the implementation", in his words of 2026-12-29: for the wording after review 4 the targeted runs are enough, and the full run after review 2 (fingerprint 32d1e6a1774b) counts for every scenario that was not run again. The targeted runs for the final text, fingerprint f76e623d6b8d, are in the same section: nine Codex sessions that reach the row that changed, `codex-auto-loop` twice, and `auto-loop` and `auto-start-failed` with Claude Code as the author. The frequencies of Task 5, step 7 were not run for this fingerprint. |
| 5 | fixed | The test in `helpers.test.cjs` now checks the settings it handed down itself and the two isolation settings, and nothing else that the caller's environment holds. It passes with `GIT_CONFIG_SYSTEM=/dev/null` and fails when the helper stops clearing one of the settings. |

The suite has 594 tests after the tests of the refusal went; it passes in a plain shell, with the settings for Git that the harness gives a reviewer, and under a temporary folder named `alex's test`.
