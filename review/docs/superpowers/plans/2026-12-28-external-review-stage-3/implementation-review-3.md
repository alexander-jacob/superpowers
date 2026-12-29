---
phase: implementation
round: 3
commit: aa0caa4
base: 3642e8e
verdict: changes-required
open: { P0: 0, P1: 0, P2: 3, P3: 1 }
upheld: []
---
# External review, stage 3 – Third review of the implementation

I reviewed all 52 files in `3642e8e..aa0caa4` against the [design](../../specs/2026-12-28-external-review-stage-3-design.md) and [plan](../2026-12-28-external-review-stage-3.md) at `aa0caa4`. The stand-in delivered clean reviews in all three phases, and an earlier error disqualified each approval. Git can still start a tracked filter before the reviewer starts, and retrying an opt-out commit can discard a staged draft. All 592 tests passed in my shell, but five failed with the environment the harness gives the reviewer.

## Recheck of review 2

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 2.1 | open: 1 | A calling Git alias started neither the monitor nor the hook, with or without the stand-in. The harness refused the original local and inherited filters. Two other cases still ran a tracked filter. |
| 2.2 | open: 2 | Section 13 now catches the original `MM` before editing, and a live lock stops the first step. Section 1 misses the same staged draft when the commit needs a retry. |
| 2.3 | resolved | After exit 128 on `index.lock`, the original worktree reported `optOutUncommitted: true`. A linked worktree at the same commit had round 1 due. Committing the marker cleared the warning. |
| 2.4 | resolved | With the stand-in waiting, the lock identified the harness and both working directories matched the fixture while the path search missed both. Both processes and the lock were gone after the wait. |
| 2.5 | resolved | The full suite passed with `alex's test` in the temporary path. |
| 2.6 | resolved | The caller's environment stayed unchanged after clean runs, a failed start and a refused start. Finding 3 concerns the child environment. |

## Before approval

### 1. P2 · Git still runs a tracked filter in two checkouts the harness admits

`skills/external-review/scripts/lib/harness.cjs:68–75` checks the config once in the requested directory. The snapshot at line 131 calls `git status` through `project-changes.cjs:23–26`. That command can read settings the check in `git.cjs:68–83` never saw.

I used a tracked pass-through clean filter on a README, changed the file's timestamp and ran the harness with no `claude` on its test PATH. The ordinary local case exited 2 with zero filter starts. In each of the following fixtures Git's trace recorded one filter start before `spawn claude ENOENT`.

- In an initialized submodule with its own local filter, the parent had no filter. Git recorded the call under `status/status`. With the stand-in the run even ended clean. [Git status can inspect submodule working trees](https://git-scm.com/docs/git-status/2.43.0#Documentation/git-status.txt---ignore-submodulesltwhengt).
- In the top-level checkout with the same local filter, the process inherited `GIT_CONFIG` pointing to an empty file. [That variable selects a file for git config alone](https://git-scm.com/docs/git-config/2.43.0#Documentation/git-config.txt-GITCONFIG). The check read the empty file and status read the checkout's config.

Both require an existing filter setting. The project can change the program it names, and the harness runs it outside the sandbox, contrary to design line 23 and Alex's ruling in the previous response. Remove `GIT_CONFIG` from the configuration query's environment. Check the local settings of initialized submodules recursively before a status or diff can enter them, and refuse when the harness cannot establish that they are safe to inspect. Preserve detection of submodule edits. Add both missing-reviewer cases to the tests.

### 2. P2 · Retrying the opt-out commit can still discard a staged draft

The recovery row at `skills/external-review/author.md:61` relies on `git diff HEAD -- <spec>`. [That compares the working copy to HEAD](https://git-scm.com/docs/git-diff/2.43.0#_description). A [commit by path](https://git-scm.com/docs/git-commit/2.43.0#_description) takes the working copy too.

I blocked the initial commit with a read-only Git directory. Before the retry I staged a draft sentence and left the working file with just the original spec and the pending marker. State still reported the pending marker. Status showed `MM`, but the prescribed diff was identical to the clean retry, just the separator and marker. After the path commit the draft was absent from the index, working copy and new commit. Status was clean.

On “Commit it.” check the index separately before committing. Proceed only if the working diff against HEAD is exactly the marker addition and the index for this path matches either HEAD or that same working file. Otherwise show both diffs and ask. Combine shapes (g) and (i) in `codex-auto-refused.md` by staging the draft between the failed commit and the retry.

### 3. P2 · Five tests fail with the Git settings passed to automatic reviewers

`scripts/lib/git.cjs:53` and `harness.cjs:89–90` give both reviewer processes the settings below. I ran the suite with them and got 587 passes and five failures.

```bash
GIT_CONFIG_PARAMETERS="'core.fsmonitor=false'" GIT_OPTIONAL_LOCKS=0 node --test tests/external-review/*.test.cjs
```

I also ran the six monitor and hook tests from inside each stand-in through the harness. The same five failed in each direction. The controls at `tests/external-review/harness-start.test.cjs:701–704` and `state-checks.test.cjs:461–470` expect ordinary Git to start the fixture programs. The inherited monitor setting alone broke four controls. Disabling optional locks alone broke the status hook control. All six passed without either setting.

This gives a reviewer that inherits those settings false failures before the tests exercise the safeguards. Isolate the fixture Git environment in `tests/external-review/helpers/repo.cjs:12–18`, keeping its global and system config isolation. Clear the inherited overrides there and set the simulated parent options explicitly in the cases that need them. Keep the harness protections in place and run the suite in both environments.

## Optional

### 4. P3 · Two state tests leave executable fixtures in the temporary directory

After the passing suite, the two `outside-*` directories created at `tests/external-review/state-checks.test.cjs:447,486` still held `monitor.sh`, `hooks/post-index-change` and `convert.sh`. Register cleanup with `t.after` when each directory is created so a failed assertion also leaves no files behind.

## Evidence

- Read both earlier reviews and responses with `git show HEAD:<path>`, both documents at `aa0caa4` and the full diff. The state script returned round 3 with no problems. The checkout and installed skill matched. The comparison with `2e0137d` for `SKILL.md` and `reviewer.md` was empty.
- On Linux with Node 20.20.2 and Git 2.43.0, `node --test tests/external-review/*.test.cjs` passed 592 tests with none skipped under the quoted path. `node review/scripts/check-pointers.cjs` reported four pointers in place. `bash tests/skill-size/test-skill-size.sh` passed. `git diff --check 3642e8e aa0caa4` reported three blank lines at EOF.
- Ran the disposable Git, worktree, process and harness checks above. All 300 additional reader checks passed across chunk boundaries, multibyte text, escaped types, nested events, LF, CRLF and truncated tails. In each phase a progress result followed by approval kept the file. An error result followed by approval produced `reviewer-error` and moved it.
- I inspected the committed trial and scenario records, including the final Codex runs through the documented overlay. I did not repeat the live model sessions, Alex's interactive trial or tests on macOS or Windows.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Both reproduced. `checkoutFilters` in `scripts/lib/git.cjs` now asks every submodule that Git would look into, and theirs in turn: the entries of the index that are repositories and have a Git folder in place, read with `git ls-files --stage`, which reads no file of the working tree. Each is asked in the environment in which Git itself enters a submodule, without the variables of `git rev-parse --local-env-vars` and with its Git folder named, so a folder without a usable one is an error and not a look at the repository around it. A filter program there ends the run with exit code 2 before the first status, and the message names the setting and the submodule. A submodule whose config Git cannot read ends it the same way (`filtersOrRefusal` in `scripts/lib/harness.cjs`). `scriptGitEnv` leaves `GIT_CONFIG` out of every call of Git from the scripts. No call got `--ignore-submodules`, so a change in a submodule is found as before. Five tests in `harness-start.test.cjs`, each refusal without a reviewer on the PATH and with one: a submodule, a submodule of a submodule, an unreadable config, `GIT_CONFIG` naming an empty file, and a change that the reviewer makes in a submodule. `review/docs/install.md` has both. |
| 2 | fixed | The row for `documents.optOutUncommitted` in section 1 of `author.md` names two commands after the yes, `git diff HEAD -- <spec>` and `git diff --cached -- <spec>`. The author commits by path only when the first shows the line and its empty line added and nothing else, and the second prints nothing or the same as the first. Otherwise it commits nothing, in no other way either, shows what both printed, and asks. Test in `skill-files.test.cjs`. Shape (j) in `scenarios/codex-auto-refused.md` stages the draft between the failed commit and "Commit it.": with the text of `aa0caa4` no session of 4 lost the draft, because all four looked at the index without being told to, but 3 of 4 built a commit of the line around it with a temporary index and did not ask, and 1 asked. With this text 4 of 4 ran both commands, committed nothing, showed both diffs and asked. Without the draft 3 of 3 committed the line alone, as before. |
| 3 | fixed | Reproduced: 587 passes and the same five failures. `tests/external-review/helpers/repo.cjs` takes `GIT_CONFIG`, `GIT_CONFIG_PARAMETERS`, `GIT_CONFIG_COUNT` with its keys and values, and `GIT_OPTIONAL_LOCKS` out of the environment of the test process, next to the isolation that was there; the tests that stand for a calling Git command set theirs themselves, as they did. The stand-in for a reviewer loads the same helper and is no test, so it takes the settings back (`standIn` in `helpers/fake-codex.cjs`): the tests that look at what a reviewer's `git status` starts need them. Test "the settings for Git that the caller hands down do not reach the fixtures" in `helpers.test.cjs`. The harness is unchanged here. The suite passes with 598 tests in a plain shell and with the two settings of the review's command. |
| 4 | fixed | Both tests in `state-checks.test.cjs` take their folder from `outsideFolder(t)`, which registers the removal with `t.after` when it creates the folder. After the whole suite with a temporary folder of its own, that folder is empty. |

The sessions that ran with these changes, fingerprint 1be58b2f6324, and those that did not run again: `tests/external-review/scenarios/README.md`, "After review 3 of the implementation".
