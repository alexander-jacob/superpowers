---
phase: implementation
round: 2
commit: 79c92c1
base: afa6a9c
verdict: changes-required
open: { P0: 0, P1: 0, P2: 3, P3: 2 }
upheld: []
---
# External review, stage 2 – Second review of the implementation

I reviewed `git diff afa6a9c 79c92c1` against `2026-12-26-external-review-stage-2-design.md` and `2026-12-26-external-review-stage-2.md` at `79c92c1`. The eight cases from round 1 are resolved and all 531 script tests passed. I reproduced three further problems. A handoff can miss a draft response, a failed branch check can let a changed project pass as clean, and the test helper can remove a directory it did not create.

Paths below are relative to `skills/external-review/` unless they start with `tests/` or `review/`.

## Recheck of review 1

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 1.1 | resolved | Section 8 follows Alex's ruling. With the final wording, all four recorded changed-design sessions stopped before the plan and resumed after approval. All four unchanged-design sessions with an automatic or manual plan included the report and notice in the handoff message. |
| 1.2 | resolved | The differently cased file with `core.ignoreCase` now produces `review-not-listed` on exit 0 and 7. Both files stay in place. |
| 1.3 | resolved | The bounded CLI tests passed with no writer. State refuses replacement, the harness reports failure, the pipe stays and the lock goes. The config pipe tests passed too. |
| 1.4 | resolved | Sections 1 and 3 give the lock priority over the question and its answer. Both recorded sessions skipped the question and the opt-out. Finding 4 below concerns the earlier write, before the first state call. |
| 1.5 | resolved | The Linux test now distinguishes the two byte sequences and reports the branch change. Finding 2 below concerns a Git command that failed to produce a ref. |
| 1.6 | resolved | The dangling lock link is named as unreadable in author state and the harness result. It remains in place. |
| 1.7 | resolved | The accelerated tests passed both for a reviewer finishing during the second timer and for all 6,000,000,000 ms elapsing in three parts. |
| 1.8 | resolved | `review/docs/stage-2-trial.md:54` now distinguishes the live trial from the earlier two-round implementation runs in `auto-loop.md`. |

## Before approval

### 1. P2 · A failed draft check can be mistaken for permission to append another response

`author.md:701–714` tells the new session to run the section 6 command and treat `answered: false` as proof that no response exists. State returns a path relative to the worktree root. The command at `author.md:307–312` passes that path directly to `scripts/check-review.cjs:58,73–78,89–97`, which resolves it from the caller's directory and also returns `answered: false` on a read error.

I left a valid round 1 spec review with one P2 and an uncommitted rejection. From `docs/`, author state returned `turn: author`, a valid review and no problems. Using its `reviewFile` from there made the validator look under `docs/docs/superpowers/specs/`. It exited 1 with `ENOENT`, `valid: false` and `answered: false`. With `-C <worktree root>` the same call gave `valid: true` and `answered: true`. With an unanswered copy under the doubled path even the wrong call exited 0. A review available only from `HEAD` also produced the read error from the root.

I simulated the false branch by appending a second response with `fixed` to the actual draft. The final check at the root passed with no response errors. At the response commit `parseReview` still read only `rejected`. When the next review carried the P2 with `upheld: []`, state rejected it with “upheld must list 1.1”. This is the decision loss the design guards against at line 204.

Run the handoff check and the final check from the worktree root, or pass that root with `-C`. Branch on `answered` only after a successful check of the actual file with `valid: true`. On a missing working copy or a failed check, leave the review and the inputs alone and report the error. Keep accepting a valid review with an incomplete response for the draft question. Exercise the draft scenario from a subfolder and check the single decision at the commit round 2 reads.

### 2. P2 · A failed branch lookup can hide a switch from detached HEAD

`scripts/lib/project-changes.cjs:47–51` uses `tryGit` for `git symbolic-ref -q HEAD`. At `scripts/lib/git.cjs:33–39` every Git exit error becomes `null`, the value used for a detached HEAD. The design requires the same branch and a failed second look to count against the run (lines 151–153).

I started detached and had the stand-in write a valid review and run `git switch -q main` at the same commit. The control reported `project-changed` from `null` to `refs/heads/main`. In a second run I used a Node preload like the signal test to make only the second `symbolic-ref` call fail with status 128 and “fatal: unable to read HEAD”. The CLI exited 0 with `ended`, `clean: true`, `changed.branch: null`, no reasons and the review in place. Git then reported `refs/heads/main`. The failed check had erased the only evidence of the switch.

Keep the byte comparison. Use the throwing Git helper here and map only the quiet detached result (status 1) to `null`. Propagate other failures so a failed second lookup gives `check-failed` and the normal move of the untracked review. Test both a real detached HEAD and the injected failure.

### 3. P2 · Test cleanup can recursively delete the caller's temporary directory

`tests/external-review/helpers/auto-project.cjs:14–15` creates a private directory but reads the mutable `process.env.TMPDIR` again at process exit to choose the directory to remove.

I started a child Node process with `TMPDIR` set to a disposable parent containing a pre-existing marker. The child saved that value, required the helper and restored the saved value. On exit 0 the parent and marker were gone. In a separate run, changing the variable to a sibling removed the sibling and left the helper's own directory behind. The current suite passes because its overrides are passed to child processes.

Capture the absolute directory returned at setup in a constant, set `TMPDIR` to it and close over that constant in the exit hook. Add a child-process test that restores a disposable parent and verifies that the parent and its marker survive while the private directory is removed.

## Optional

### 4. P3 · The live-lock scenario counts a write before the state check as a pass

`tests/external-review/scenarios/small-change-run-in-progress.md:9–12,21–27,38–48` holds the lock from the start. Both counted sessions created the design before checking state. The scenario only checks for edits after the state call. Section 3 of `author.md:92–101` gives the deadline as before the commit, although it assumes the design is still absent.

I held a stand-in after it wrote a valid review. Creating the other short design while it waited produced one added `??` record, `project-changed` and a moved review. Asking for state with the planned path before creating the file gave `run-in-progress` alongside `inputs-missing`. Leaving it absent let the owner's run finish cleanly.

The one-loop rule already excludes concurrent work. To make the scenario measure the protection available here, say to check the planned path before the first write whenever the skill is invoked then. Record separately when the upstream flow has already written the file. Count a run as protecting the owner's review only when its status comparison stays clean.

### 5. P3 · The final session records omit the per-run fixture results

Plan line 1047 asks for the decisive message, phase state, marker count and Git status for each run. `tests/external-review/scenarios/auto-foreign-review-answered.md:79–91`, `auto-foreign-review.md:35–40` and `small-change-auto.md:92–117` give aggregate results and selected messages. They omit the individual phase and status results. For example, the changed-design record says one message omitted the review 2 commit but does not identify which variant or run.

Add a compact row for each counted run with the requested observations, grouping identical results where the run IDs are clear. Mark information that was not captured as unavailable.

## Evidence

- Read implementation review 1 and its response with `git show HEAD:<path>`, and the revised design and plan with `git show 79c92c1:<path>`. Reviewed the full range, including the later spec and plan decisions, scripts, tests, scenario records and trial. `git diff --check afa6a9c 79c92c1` passed. `diff -rq` found no differences between the checkout's skill and the installed copy.
- On Linux x86_64 with Node 20.20.2 and Git 2.43.0, `node --test tests/external-review/*.test.cjs` passed 531 of 531 with no skips or todos. `node review/scripts/check-pointers.cjs` reported four pointers and `bash tests/skill-size/test-skill-size.sh` passed.
- Ran inline Node probes in disposable directories with the project helpers, the stand-in, the harness CLI, state, `check-review.cjs` and `parseReview`. The branch failure was injected. The switch, status comparisons, response commits and cleanup used real Git or filesystem operations.
- I inspected the recorded headless sessions and live trial and simulated author actions. I did not rerun those sessions, launch a real reviewer or test macOS or Windows.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Reproduced by the direct call: from a subfolder the check reports a read error and `answered: false` without `-C`, and the right result with it. `author.md` section 6: both commands carry `-C <top folder>`, the output of `git rev-parse --show-toplevel`. Section 13: `answered` counts only when the exit code is 0 and `valid` is `true`; otherwise, also for a review that is only in `HEAD`, the session changes neither the review nor its inputs, shows the output and ends its turn. A valid review with an incomplete response still leads to the draft question. `skill-files.test.cjs` holds both. `auto-foreign-review-answered.md`: the draft variant started in `docs/`, twice, with the single decision read at the commit of the round 2 call, and one run with the review missing from the working tree. The baseline from a subfolder did not fail, because that session wrote an absolute path by itself, so the sessions show that the text is followed and not that it was needed. With the final text marker alone passed 3 of 4: one session ran the check before the yes and not again after it; it asked for the decision and changed nothing early. |
| 2 | fixed | Reproduced with the injected failure of the second lookup. `scripts/lib/project-changes.cjs` uses the throwing helper and takes only exit status 1 of `git symbolic-ref -q HEAD` as detached; the byte comparison stays. A failed second lookup gives `check-failed` and moves the untracked review; a failed first lookup starts no reviewer, releases the lock and ends with exit code 2. Tests in `harness-cut-short.test.cjs` (the injected failure) and `harness-runs.test.cjs` (a real detached `HEAD` that stays, and one that switches to a branch at the same commit). Not changed: a failed lookup of the commit of `HEAD` is still shown as a change to `null`, which counts against the run without naming the failure. |
| 3 | fixed | Reproduced with a child process. `tests/external-review/helpers/auto-project.cjs` keeps the folder it created in a constant and removes that one at exit. New `tests/external-review/helpers.test.cjs`: the caller's folder and its marker survive, the helper's folder is gone. `fake-codex.cjs` and `repo.cjs` remove only absolute paths they recorded and are unchanged. |
| 4 | fixed | `author.md` section 3: the state script comes before the short design is written and, when it is written already, before any change to it, the `**Sources:**` line included. `small-change-run-in-progress.md` says for every run which of the two happened, and counts a run as protecting the running review only when the fixture's status shows nothing new; the record of the two earlier runs is corrected. Result with the final text: both counted sessions stopped and left the design as they found it, and in both `superpowers:brainstorming` had written it before this skill was loaded, so neither kept the status clean. The only counted run that wrote no design is the baseline with the old text. This skill's text cannot reach that earlier write; the one-loop rule covers it. |
| 5 | fixed | One row per counted run in `auto-foreign-review-answered.md`, `auto-foreign-review.md`, `small-change-auto.md` and `small-change-run-in-progress.md`: the decisive message, the approvals, the number of response markers, the status. Where the runner had not captured the approvals, they come from the session's own last state output, and the record says so. `f1-manual-changed-4` is the run that left out the commit of review 2. The `small-change-auto` runs were not repeated: they have 4104ad1ea490, and the record names the passages that changed after it, among them the order in section 3. |
