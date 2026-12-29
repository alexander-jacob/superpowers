---
phase: implementation
round: 5
commit: d9578ee
base: 3642e8e
verdict: approved
open: { P0: 0, P1: 0, P2: 0, P3: 2 }
upheld: []
---
# External review, stage 3 – Fifth review of the implementation

I reviewed all 56 files in `3642e8e..d9578ee` against the [design](../specs/2026-12-28-external-review-stage-3-design.md) and [plan](2026-12-28-external-review-stage-3.md) at `d9578ee`, including Alex’s decisions recorded in [review 4](2026-12-28-external-review-stage-3.implementation-review-4.md). Both reviewer directions completed cleanly in the large sparse checkout. In all three phases, an error in any result disqualified the approval. I found no remaining blocker and have two optional clarifications.

## Recheck of review 4

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 4.1 | ruled | Alex accepted the rejection and deferred Git filter hardening. The submodule walk is gone. The tests cover starting with a configured filter, and `review/docs/install.md:202–203` explicitly describes what can still run outside the sandbox. |
| 4.2 | resolved | Section 1 now stops on the uncommitted marker and leaves the decision to Alex. I blocked the commit, staged the HTML comment and confirmed that the cached diff was empty. State still reported `optOutUncommitted: true` in every phase and the draft stayed staged. The row prescribes no retry. An explicit subsequent request to commit a draft hidden by a converter remains outside the tested cases, as recorded in `codex-auto-refused.md:552–554`. |
| 4.3 | resolved | I excluded 520,000 tracked files in a clean sparse checkout. The index listing was 74,360,233 bytes. Each direction called its stand-in once and returned `ended` and `clean: true`. The harness no longer collects that listing. |
| 4.4 | resolved | The [scenario record](../../../../tests/external-review/scenarios/README.md#after-review-4-of-the-implementation) records Alex’s acceptance of the targeted runs at `f76e623d6b8d` and the earlier full run at `32d1e6a1774b` for the other scenarios. The nine opt-out cases agree with the detailed record. |
| 4.5 | resolved | With `GIT_CONFIG_SYSTEM=/dev/null`, all eight helper tests passed. The test checks the variables it supplied and the two isolation settings. |

## Optional

### 1. P3 · Make the working directory explicit for the opt-out check

`skills/external-review/author.md:673–684` gives `git status --porcelain -- <spec>` with the path from `documents.spec`. State returns paths relative to the top of the working tree (`scripts/lib/state.cjs:3`). Git interprets that argument relative to the current directory.

I ran the check from `packages/app` in a fixture with its own `packages/app/docs/superpowers/specs/` directory and the actual spec under the repository’s `docs/superpowers/specs/`. With a staged draft and the original working text, the command printed nothing there. From the top it printed `MM` for the spec. Reusing the same relative path for the commit from the subdirectory failed with a pathspec error. The draft survived, but the warning came too late to stop the edit.

Use `git -C "<top folder>" status --porcelain -- "<spec>"` and the same base directory for the edit and commit. Section 6 already defines `<top folder>`.

### 2. P3 · Narrow the claim about index writes by the reviewer’s Git commands

`review/docs/install.md:204` and `skills/external-review/scripts/lib/git.cjs:53–56` say a command that only reads will not rewrite the index. The comment at lines 58–60 already identifies an exception.

I changed only a tracked README’s timestamp. With `reviewerGitEnv`, `git status` left the index alone, but plain `git diff` changed its bytes and ran the fixture’s `post-index-change` hook. I also saw the hook fire for `diff` alone through the Claude stand-in. With `scriptGitEnv` neither command started the hook.

Describe the setting as suppressing optional index refreshes such as the one by `git status`. Mention that the reviewer’s own `git diff` can still refresh the index and run a hook. The existing distinction between the scripts’ hooks and the reviewer’s hooks can stay.

## Evidence

- Read all four earlier reviews and responses with `git show HEAD:<path>`, both documents at `d9578ee` and the full diff. The state script returned round 5 with no problems. The installed skill matched the checkout. The comparison with `2e0137d` for `SKILL.md` and `reviewer.md` was empty.
- On Linux with Node 20.20.2 and Git 2.43.0, `node --test tests/external-review/*.test.cjs` passed 594 tests with none skipped under a temporary path containing `alex's test`. All 594 passed again with `GIT_CONFIG_SYSTEM=/dev/null GIT_CONFIG_PARAMETERS="'core.fsmonitor=false'" GIT_OPTIONAL_LOCKS=0`. Both temporary directories were empty afterwards.
- In disposable repositories, all 15 harness checks passed across spec, plan and implementation. An error before or after a matching closing line, a final progress message or a final result without text moved the review. Progress followed by a matching approval kept it. All 960 extra reader checks passed across chunk boundaries, multibyte text, escaped types, nested events, LF, CRLF and incomplete tails.
- After the blocked opt-out commit a linked worktree still required review. Committing the marker cleared the warning and a new worktree inherited the opt-out. Removing the pending marker in a separate fixture restored the review.
- `node review/scripts/check-pointers.cjs` reported four pointers in place. `bash tests/skill-size/test-skill-size.sh` passed. `git diff --check 3642e8e d9578ee` reported blank lines at EOF in `stage-3-trial.md` and `last-message.test.cjs`.
- I inspected the committed scenario and live trial records. I did not repeat the live model sessions, Alex’s interactive trial or tests on macOS or Windows.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | declined | The finding holds: Git reads the path from the current folder, and the state script reports it from the top. It is not fixed in this stage. The fix changes the steps of section 13 of `author.md`, and a change to that text needs its own scenario sessions and gives the skill another fingerprint than the one the records of review 4 name. Alex's decision of 2026-12-29 puts a working review first. Every scenario session worked from the top folder. `review/docs/stage-3-trial.md` lists it under "Open", with the fix this finding names. |
| 2 | fixed | `review/docs/install.md` now says that the reviewer starts without the refresh of the index that `git status` makes when it has the choice, and that its own `git diff` can still refresh the index and start a `post-index-change` hook. The comment in `scripts/lib/git.cjs` is left as it is for the same reason as in row 1: a change in that folder changes the fingerprint. `stage-3-trial.md` lists the comment under "Open". |
