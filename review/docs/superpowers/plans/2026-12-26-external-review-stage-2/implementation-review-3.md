---
phase: implementation
round: 3
commit: 654ca80
base: afa6a9c
verdict: changes-required
open: { P0: 0, P1: 0, P2: 3, P3: 0 }
upheld: []
---
# External review, stage 2 – Third review of the implementation

I reviewed `git diff afa6a9c 654ca80` against `2026-12-26-external-review-stage-2-design.md` and `2026-12-26-external-review-stage-2.md` at `654ca80`. All five findings from round 2 are resolved and the standard suite passed all 536 tests. I reproduced a live lock going unreported and a test writing outside its temporary folder. The four short-design cases still need their runs with the final instructions.

## Recheck of review 2

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 2.1 | resolved | From `docs/` the new `-C` command found the draft even with a valid unanswered copy under the doubled path. A marker alone gave `answered: true` with a missing row. A missing working copy failed the check and now stops the handoff. At the commit named by round 2 I read exactly one decision, `fixed`. |
| 2.2 | resolved | The tests distinguish a detached HEAD from a failed lookup. The injected second failure produced `check-failed` and a moved review. The first failure started no reviewer and left no lock. |
| 2.3 | resolved | The exit hook closes over its own directory. The child-process test restored the caller's `TMPDIR` and preserved the parent and its marker while removing the private directory. Finding 2 concerns another test's setup. |
| 2.4 | resolved | Section 3 now checks before writing or changing the design. Both final sessions left the existing design alone. The record correctly counts zero as protecting the owner's run because brainstorming had already written the file. |
| 2.5 | resolved | The records identify the runs, decisive messages, approvals, markers and status, including where the approvals came from. The missing commit in the report is tied to `f1-manual-changed-4`. |

## Before approval

### 1. P2 · A permission error can hide a live reviewer from both commands

The design requires `run-in-progress` with the start time whatever the state of the round (lines 135 and 175–177). In `skills/external-review/scripts/lib/state.cjs:340–346`, the first lock lookup succeeds, but a failure in `readState` prevents the lock report. In `lib/harness.cjs:73–75` the competing harness also needs that state call to succeed before it can return its refusal.

I combined the cases at `tests/external-review/harness-cut-short.test.cjs:351,463`. The stand-in wrote a valid approval, ran `chmod 000` on it and waited for a release file before exiting 7. While it waited I called `state.cjs --role author` and a second `run-reviewer.cjs` for the same spec and commit. Both exited 2 with empty stdout and only `EACCES` opening the review. The lock named the live owner before and after both calls. The stand-in ran once. On release the owner moved the review, and state then showed round 1 due with no problems.

The second session never gets the information that tells it to wait for a handoff, even though the next state looks ready to start. I also reproduced a failure with a readable live lock and a read-only Git directory. State named the owner, but the competing harness exited 2 trying to write a temporary lock at `lib/lock.cjs:71–76,89–93`.

Keep the live-lock result available when the state read fails. Recheck the lock on that error, report the live owner and the read error without offering a review, and retry the snapshot if the owner just ended. When the initial lookup already shows a live owner, return the busy result without attempting a write. Keep exclusive creation for the race when the initial lookup sees no owner. Cover both cases with a second CLI call while the first holds the lock.

### 2. P2 · A space in the temporary path can make a test write into a sibling directory

`tests/external-review/harness-cut-short.test.cjs:436` interpolates the temporary folder unquoted into a shell `cd` followed by `mkdir last-message.txt`. On this Linux host the shell used the path up to the first space. With two disposable directories named `prefix` and `prefix suffix` under the same parent and `TMPDIR` set to the latter, the test left **`prefix/last-message.txt`** behind after cleanup. The stand-in exited 0 and the harness reported `no-last-message`. When the prefix did not exist, the test saw `exit-code` and `no-last-message`. Neither run reached the intended `EISDIR` check.

The same setup breaks `tests/external-review/fake-codex.test.cjs:139–140`. Node splits the unquoted preload path in `NODE_OPTIONS` at the space and fails before the stand-in writes a PID.

Have the stand-in create the directory at the exact `--output-last-message` path using `fs.mkdirSync`, or pass the root through a quoted environment variable with only the glob outside the quotes. Quote the preload path as a single Node option value. Run both tests with the two sibling directories above and assert that the first stays empty.

### 3. P2 · The short-design handoffs have no runs with the final instructions

Plan lines 995–997, 1047 and 1058 require two runs of each changed and unchanged design with the plan automatic and manual, using the final text. This was the coverage added for plan review 7, finding 3. `tests/external-review/scenarios/small-change-auto.md:94–102,126–136` identifies all eight runs as `4104ad1ea490`. The final fingerprint is `68e8b2802c6b`.

The notice itself stayed the same. The order leading to it changed in `skills/external-review/author.md:92–105`, including when the session checks state relative to the design and its sources. The only final short-design sessions in `tests/external-review/scenarios/README.md:85–92,511–530` stopped at a live lock. Neither reached the decision to ask or skip the small-change question, the response commit or the plan handoff. The earlier runs therefore leave the plan's explicit completion check open.

Run the four cases twice each with the final author text. Record the fingerprint and the observations from Step 4, including the absence of a plan before approval in the changed cases and the report and notice above the start line or manual block in the unchanged cases. Keep the earlier results under their own fingerprint.

## Evidence

- Read both earlier implementation reviews and responses from `HEAD`, the design and plan with `git show 654ca80:<path>`, and the implementation range including the review records, scripts, tests, scenarios and trial report. `git diff --check afa6a9c 654ca80` passed. `diff -rq` found the installed skill identical to the checkout.
- Linux x86_64, Node 20.20.2 and Git 2.43.0. `node --test tests/external-review/*.test.cjs` passed 536 of 536 with no skips or todos. `node review/scripts/check-pointers.cjs` reported four pointers. `bash tests/skill-size/test-skill-size.sh` passed.
- With a space in `TMPDIR` the same suite passed 533 of 536. The third failure was in the unchanged `fingerprint.test.cjs:915`. I reran just the two new cases with `--test-name-pattern='a process id is never seen half written|a last message that cannot be read is not called missing'` and checked both directories after the test processes exited. Separate probes with a quoted preload path and a quoted log root reached the expected results.
- Used disposable repositories, the stand-in and the actual CLIs for the lock and draft checks. I inspected the recorded headless sessions and live trial. I did not repeat them, launch a real reviewer, or test macOS or Windows.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Reproduced both cases through the CLIs. `scripts/lib/state.cjs`: when the state cannot be read and a lock of the working tree is there, the author gets the state of the opened request, the form a refused request already has, with `run-in-progress` as its one problem; the message has the start time and the read error. Nothing in it is a review to take or a round that is due. When the run ended between the two looks at the lock, the state is read once more, and an error that is still there ends with exit code 2 as before. `scripts/lib/harness.cjs`: with a lock at the first look the call returns `not-started` with `run-in-progress` and writes nothing; exclusive creation still decides when no lock was seen. Found in the review of this fix and handled the same way in `scripts/lib/request.cjs`: a `HEAD` whose commit cannot be read during a run. A lock that cannot be read and an old claim count as a lock here too, and are reported until somebody removes the file. Tests in `harness-cut-short.test.cjs` (a second call of each command while the first holds the lock: unreadable review, unreadable `HEAD`, read-only Git folder) and in `state-turns.test.cjs`. No new key and no new name. Not changed: without a top folder there is no lock to find, so that stays exit code 2; and for an unreadable branch ref the message still ends with "the repository has no commit yet". |
| 2 | fixed | Reproduced with the two sibling folders. The stand-in creates the folder at the exact path of the last message (`helpers/fake-codex.cjs`), and `fake-codex.test.cjs` gives the preload path as one quoted value. The third failure was the same defect in `fingerprint.test.cjs`, which filled the skill's folder into the documented call unquoted; fixed in the test. `helpers.test.cjs` runs the three cases with a space in `TMPDIR` next to the sibling and asserts that the sibling stays empty. The whole suite passes with such a `TMPDIR`, 546 of 546. |
| 3 | fixed | The four cases ran with the final text, and so did every other scenario of that step, all on 238b3625bcbe: `author.md` is the one of 68e8b2802c6b, and the three scripts of finding 1 changed. One row per run in `small-change-auto.md`, `auto-foreign-review-answered.md`, `auto-foreign-review.md` and `small-change-run-in-progress.md`, with what the runner read from the fixture; the earlier results stay under their fingerprints. The design changed: 2 of 2 with each config, no plan and no plan review before the approval, the plan and its round 1 after it. The design unchanged: plan manual 2 of 2, all auto 3 of 4. The run that failed ended its turn with the start line alone and gave the report and the line one turn later. Not every rule held in every session, and the records say so: the order of section 3 held in 6 of these 10 sessions, three wrote the `**Sources:**` line before the state script and one did not run it again before the commit, without a lock there and so without a consequence; of the draft sessions one in four looked for a response only before the yes; and of three sessions with a missing review file one took the yes for a second answer and restored the file. The text was not changed for these, because a change would put every run on an older text again. |
