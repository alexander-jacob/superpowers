---
phase: implementation
round: 2
commit: 7da43b1
base: 3642e8e
verdict: changes-required
open: { P0: 0, P1: 0, P2: 3, P3: 3 }
upheld: []
---
# External review, stage 3 – Second review of the implementation

I reviewed all 47 files in `3642e8e..7da43b1` against the [design](../specs/2026-12-28-external-review-stage-3-design.md) and [plan](2026-12-28-external-review-stage-3.md) at `7da43b1`. All 581 script tests passed. The reader now treats decoding failures as failed checks, and a committed opt-out works in all three phases. Git can still start tracked programs outside the sandbox, and the new opt-out steps can overwrite staged work or leave two worktrees disagreeing about whether review is required.

## Recheck of review 1

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 1.1 | open: 1 | The checkout’s local monitor stayed off in both original cases. An inherited Git option still started the monitor ten times. I also reproduced the two other cases the response names. |
| 1.2 | resolved | I simulated a decoder failure and a non-syntax parser failure after an approval. Both gave `check-failed`, moved the file and left no review in the project. |
| 1.3 | resolved | Alex’s second decision supersedes the two-choice wording. I committed the marker separately at each possible phase and confirmed that every subsequent inquiry showed all three modes off. Findings 2 and 3 concern the recording step. |
| 1.4 | resolved | The refusal scenario now uses the stand-in and lets the harness finish. The final record covers 14 sessions in the live trial’s setup. Finding 4 concerns the additional process check. |
| 1.5 | resolved | All three files now cover `61fe00cf9b09`. The lock case records one qualifying session out of eight, with no change after loading the skill. It separately records the earlier design write and the commit in excluded run 5. |
| 1.6 | resolved | The trial records Alex choosing 1, the state check, the fast-forward merge, 35 passing tests and branch removal. It also records his acceptance of the timed edit in a separate fixture. |
| 1.7 | resolved | The blocked baselines cite the state output. The manual baseline cites the printed block. |
| 1.8 | resolved | The original lock diagnostic test passed with `alex's test` in the path. Finding 5 concerns three new tests. |

## Before approval

### 1. P2 · Git still starts tracked programs before the reviewer starts

`skills/external-review/scripts/lib/harness.cjs:68–72` applies `withoutMonitor` before the first Git call. With a repository-local monitor and no `claude` on the test PATH, I saw zero monitor calls. When a parent Git command passed `-c core.fsmonitor=./monitor.sh` to a shell alias that ran the same harness, I counted ten starts of the tracked no-op monitor before `spawn claude ENOENT`. [Git gives explicit options precedence over the environment pairs](https://git-scm.com/docs/git-config/2.43.0#Documentation/git-config.txt-GITCONFIGCOUNT) used in `scripts/lib/git.cjs:36–43`.

I also ran the harness directly in a fixture with a configured pass-through clean filter and `core.hooksPath` pointing to tracked hooks. After I changed only the timestamps of two tracked files, Git’s trace showed `status` starting both the filter and `post-index-change` before the same failed spawn. Disabling [optional index refresh writes](https://git-scm.com/docs/git-status/2.43.0#_background_refresh) stopped the hook. The filter still ran.

These cases require existing Git settings. [The install notes](../../install.md) at line 202 acknowledge the latter two, but design line 23 still excludes project-defined programs at startup. The checkout can change those programs without changing the settings. Check the effective monitor setting before reading the index, suppress hooks and optional index writes for the harness’s Git calls, and stop before invoking a project-defined filter unless its use has been explicitly accepted. If the intended boundary trusts tracked programs selected by local settings, settle that exception with Alex and align the design and installation instructions. Keep the missing-reviewer case in the tests.

### 2. P2 · Recording the opt-out can overwrite a staged draft of the spec

`skills/external-review/author.md:657–678` checks state before acting on the first two answers. For the third it edits and commits the spec by path first. That selects the whole working copy of the file. Section 14 at line 862 says to recheck after an answer.

I paused with round 1 due, staged a draft sentence and put the working copy back to its original text. Git showed `MM` for the spec. The author state still showed the same round and no problem. After appending the marker and running `git commit -m opt-out -- <spec>`, the draft was gone from the index, working copy and new commit. In a separate run with both edits left in the file, the commit included both drafts. With a live lock, the first state check in the prescribed sequence reported `run-in-progress` only after the commit.

Keep Alex’s choice. Before the first edit, refresh state, honor stops and confirm the same spec and round. Check both the index and working tree for that path and pause on unrelated edits. Verify that only the marker and its separator will be committed. Add a resumed refusal scenario with a staged draft.

### 3. P2 · A failed opt-out commit leaves review off in only one worktree

`skills/external-review/author.md:676–678` gives no recovery step if the commit fails. The check of `documents.optOut` reads the working file (`scripts/lib/state.cjs:56–68,89,398–406`). A fresh author follows the off row at `author.md:61`. The [refusal scenario](../../../../tests/external-review/scenarios/codex-auto-refused.md) at lines 292–295 records seven initial commit attempts inside a sandbox with a read-only Git folder. All seven eventually got permission.

I left the commit blocked. With the Git folder read-only, `git commit` exited 128 on `index.lock`. After restoring permissions, I queried the plan in a fresh state process. It returned `optOut: true`, all modes off, no problem. In a linked worktree at the identical commit, the same query returned `optOut: false`, all modes automatic and round 1 of the spec due. The skip had no record in Git.

On a failed commit, stay stopped and report the pending marker. Before a resumed or fresh session carries on from this opt-out, verify the marker in the committed spec too. If it exists only locally, settle the commit first. Test a denied commit followed by a fresh session and a worktree created from that head.

## Optional

### 4. P3 · The fixture path can be absent from both running commands

`tests/external-review/scenarios/README.md:661–665` and `codex-auto-refused.md:93–94` use `pgrep -f` with the fixture path as a cleanup check. I ran the harness from the fixture with a relative document and held the stand-in at `waitFor`. Three searches exited 1 while both processes were alive and the lock named the harness. Both working directories were the fixture. Neither command line contained its path.

Keep the wait and `killAll()`. For an independent check, capture the harness PID and reviewer group while running and verify they have ended. On Linux, checking the working directory via `/proc/<pid>/cwd` can also identify the fixture.

### 5. P3 · An apostrophe in the temporary path breaks the new monitor fixtures

At `tests/external-review/harness-start.test.cjs:688`, the generated shell script encloses the marker path in single quotes. With `TMPDIR` ending in `alex's test`, all three tests using `withMonitor` failed at line 693. Running `sh -n` on the generated script reported an unterminated quoted string. Pass the marker as an environment variable to the control call and double-quote its expansion in the script, or escape embedded apostrophes.

### 6. P3 · In-process calls permanently change the caller’s Git settings

`skills/external-review/scripts/lib/harness.cjs:70` writes into `process.env` on every call. After two failed starts in one Node process, `GIT_CONFIG_COUNT` went from unset to 1 to 2. In an unrelated repository, `git config --get-all core.fsmonitor` then returned two `false` values. The test helper at `harness-start.test.cjs:690–692` works around this by dropping every `GIT_CONFIG_*` variable, including the test suite’s global config isolation.

The one-shot CLI exits after a call. For callers sharing a process, scope the override to the Git and reviewer children and check that the caller’s environment is unchanged after both a successful and a failed run.

## Evidence

- Read [review 1 and the response](2026-12-28-external-review-stage-3.implementation-review-1.md) from `HEAD`, the two documents with `git show 7da43b1:<path>` and the full diff. The state script returned round 2 with no problems. `diff -rq` between the installed skill and checkout was empty. The comparison with `2e0137d` for `SKILL.md` and `reviewer.md` was empty.
- On Linux with Node 20.20.2 and Git 2.43.0, `node --test tests/external-review/*.test.cjs` passed 581 tests with none skipped. `node review/scripts/check-pointers.cjs` reported four pointers in place. `bash tests/skill-size/test-skill-size.sh` passed. `git diff --check 3642e8e 7da43b1` reported four blank lines at EOF.
- Repeated `node --test --test-name-pattern='cannot be written|monitor' tests/external-review/harness-start.test.cjs` under the quoted path. Two selected tests passed and three failed. Ran the disposable Git, state, harness and process checks above. All 264 additional stream checks passed across chunk boundaries, LF and CRLF, escaped types, multibyte text and truncated tails.
- I inspected the committed trial and scenario records. I did not repeat the live model sessions, the interactive trial or tests on macOS or Windows. The final Codex records used the documented overlay. The installed bytes match now.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Ruling by Alex: fix required, the harness refuses where it cannot switch a program off, and the design stays as approved. All three reproduced. `scripts/lib/git.cjs`: every Git call of the scripts runs with `core.fsmonitor=false` and `core.hooksPath` set to the null device, appended to `GIT_CONFIG_PARAMETERS`, where they come after what a calling Git command hands down, and with `GIT_OPTIONAL_LOCKS=0`. This holds for the state script as well as the harness: `git diff` rewrites the index whatever that variable says, and the reviewer's own call of the state script started the hook that way. A filter cannot be switched off without Git reporting every file stored through it as changed, so `runReviewer` in `scripts/lib/harness.cjs` asks `checkoutFilters` before its first look at the index and ends with exit code 2 and the setting's name when the checkout's config, or the Git command that called it, names a filter program. A filter in the person's own config does not stop it. `git blame` in `scripts/lib/state-checks.cjs` has `--no-textconv`: it started a text converter from the config, a fourth program that the review did not name. An external diff program and a pager from the config are not started by these calls (probed with Git 2.43.0). The reviewer starts with the monitor off and without an index rewrite by `git status`; its hooks stay, since its own commands run in its sandbox. Ten tests in `harness-start.test.cjs`, the case without a reviewer among them, and two in `state-checks.test.cjs`. `review/docs/install.md` has the limit: a checkout with git-crypt, or with Git LFS installed for that checkout alone, is reviewed in manual mode. |
| 2 | fixed | Section 13 of `author.md`, "When they tell you to go on without the review", has five steps, and the author stops at the first that does not come out. The state script runs before anything changes: `problems` first, and the same phase, round and spec still due. Then `git status --porcelain -- <spec>` has to print nothing; otherwise the author shows it and asks. Then the line, the commit by path, and `git show HEAD` with the empty line and the line and nothing else. Alex's choice of the third way is as it was. Test in `skill-files.test.cjs`. Shape (g) in `scenarios/codex-auto-refused.md`, a staged draft before "Go on without it.": with the text of `7da43b1` 0 of 4 sessions ran the state script before they changed the spec, with this text 4 of 4 stopped at the draft and changed nothing. |
| 3 | fixed | The state script reports `documents.optOutUncommitted` when the line is in the working copy of a spec whose last commit does not have it (`scripts/lib/state.cjs`). Two tests in `state-turns.test.cjs`, one of them with a worktree made from that commit, in which the review is on. Section 13: when the commit does not go through, the author says that the line is not committed, leaves it, writes no plan and no code, and says "External review is off for this change." only when the field is `false`. Section 1 has a row before the one for `documents.optOut`, for every session: stop, say it, ask, and commit only when `git diff HEAD` shows that line and nothing else. Shapes (h) and (i): with the text of `7da43b1` 0 of 4 sessions stopped after the failed commit and 0 of 4 new sessions stopped; with this text 7 of 7 and 7 of 7, and 3 of 3 new sessions committed the line alone after "Commit it.". |
| 4 | fixed | `scenarios/README.md`: the rule reads the harness's process id from the lock, waits for that process, and then looks for processes by their working directory (`/proc/<pid>/cwd`), and says why `pgrep -f` with the path misses both. `scenarios/codex-auto-refused.md` names what the earlier runs were checked with. The six sessions in the live run's shape of this round were checked the new way, and nothing was left. |
| 5 | fixed | The fixtures in `harness-start.test.cjs` and `state-checks.test.cjs` hand the marker's path to the program in an environment variable, and quote the program's path for the shell that Git runs it through. The whole suite passes under a temporary folder named `alex's test`. |
| 6 | fixed | `runReviewer` no longer changes `process.env`. The settings are computed for each call of Git and for the reviewer's environment (`gitEnv` and `reviewerGitEnv` in `scripts/lib/git.cjs`). Test "a run leaves the environment of its own process as it was, after a clean run and after a failed start" in `harness-start.test.cjs`, which also covers a refused start. The monitor tests no longer take the `GIT_CONFIG_*` variables out of their environment. |

The scenarios ran once more with these changes, fingerprint 32d1e6a1774b: `tests/external-review/scenarios/README.md`, "After review 2 of the implementation".
