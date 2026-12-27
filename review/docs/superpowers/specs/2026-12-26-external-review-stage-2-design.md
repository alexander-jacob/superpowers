# External review, stage 2 (automatic mode): design

**Sources:** [`review/docs/prompts/2026-12-22-initial.md`](../../prompts/2026-12-22-initial.md)

Builds on [stage 1](2026-12-22-external-review-design.md) and the [skill fingerprint](2026-12-23-skill-fingerprint-design.md). Both stay in force. Where this document says nothing, they hold.

This is a second design for stage 2. The first one is given up and deleted, together with its 14 reviews; it is in the history up to commit `14f72f8`. Nothing of it holds here, except what this document repeats (see [Approaches](#approaches), 3).

Items marked *(my call)* were decided by the design's author, not by Alex. Everything else Alex decided, in the brief or in the brainstorming conversations of 2026-12-25 and 2026-12-26.

## Intent

In stage 1 Alex carries every review between the two CLIs: he pastes the printed command into the reviewer's CLI, waits, and tells the author session "the review is done". The fingerprint work alone took 24 such rounds. Nothing in those steps needs his judgment.

Stage 2 lets the author session do the carrying. With mode `auto` for a phase, the author commits, starts the reviewer CLI through a small Node script (the harness), waits for it, takes the review, fixes, and starts the next round, until the reviewer approves or something happens that needs Alex.

His judgment stays where it was: he rules when the loop stops, and he approves the spec and the plan himself after the reviewer has.

## Scope of the guarantee

Alex decided this on 2026-12-26, and the rest of the design follows from it.

- **The reviewer is taken to be fallible, not hostile.** It is the same CLI, with the same command, the same instructions and the same sandbox as in manual mode, started in the same folder.
- **`auto` guards the run.** A run that failed, timed out, was refused, ended without the prescribed closing line or left no valid review never yields a review. The harness checks this, not the author's reading.
- **`auto` guards the project as manual mode does, plus one comparison.** Manual mode relies on the reviewer's instructions to leave the project as it found it. `auto` adds a comparison of `git status` and `HEAD` before and after the run, and a run that changed something is not clean.
- **Everything finer is a named limit** (see [Limits](#limits)), and is no defect of this design. A case belongs there when it needs a reviewer that acts against its instructions in a way the comparison does not show, or a process that outlives the run.

The first design tried to prove that no run could leave anything wrong behind, for every session that might come later. It grew a run record, a dismissal and a note of every file's state, and 14 review rounds each found further cases.

## Goals

- With `auto` for a phase, that phase runs from its first round to the reviewer's approval without Alex doing anything, unless a stop applies.
- An automatic round is the same thing as a manual one: the same command to the reviewer, in the same folder, the same review file, the same checks, the same response and commit. Only the messenger differs.
- Alex can follow the loop from the author session without acting: one line when a round starts, a short summary when it is answered.
- A reviewer run that was not clean ends in a stop with a clear message, and never in a review that is taken.
- Manual mode behaves exactly as before.

## Non-goals

- Resuming a reviewer session. Every round is a fresh `codex exec` session.
- Claude Code as the reviewer. Stage 2 starts `codex` only. The other direction is stage 3.
- Retrying a failed reviewer run in the session that saw it fail, without Alex.
- Taking a review that a run which was not clean has left.
- Any stored state about how a run ended: no run record, no dismissal. What a later session knows is what the project shows, and whether a run is in progress now.
- Running the reviewer in a copy of the project, and a setup command for such a copy. Carried forward, see the end.
- Bringing a CLI's copy of the skill up to date. `skill-mismatch` stays detect and stop.
- A reviewer run that survives the author session.
- Any change to the review file format, to the reviewer's instructions, or to the pointers in upstream files.
- Fewer or shallower rounds. Extra time is accepted.

## Anti-goals

The feature has failed, even if it works technically, when any of these happens:

- A finding is acted on, or a phase counts as approved, on a review that the state script does not call valid.
- The author takes a review although the harness reported its run as not clean.
- The author changes or commits something in the project while a reviewer is running.
- A project in `manual` mode, or without a config file, behaves differently than before this change.
- Alex learns of a stop only by noticing that nothing happens.

## Constraints

- No third-party dependencies. The harness is Node (`.cjs`) with built-in modules only.
- New behavior lives in the `external-review` skill folder. No upstream file changes, and no new pointer.
- The skill text stays neutral about which CLI has which role. What only `codex` can do today is a property the harness reports *(my call)*.
- The harness lives below `scripts/`, so it is part of the fingerprint and falls under the rule that scripts are plain files, with the same start-up checks as `state.cjs`.
- Skill text is developed and tested with `superpowers:writing-skills`.
- The harness is built for Linux and macOS and, within this stage, tested on Linux. The macOS test run is not part of this stage: Alex has no Mac, and someone he knows will run the tests on one later. Until then macOS counts as untested, and the install notes say so *(Alex's decision, 2026-12-26)*. On Windows it starts nothing and reports `start-failed` with that reason *(my call)*.
- Documents for this work go under `review/docs/`.

## What the replay showed

Before the first design, four real `codex exec` runs (codex-cli 0.180.0, `gpt-6.3-astra`, effort `xhigh`) reviewed old commits of the fingerprint work again, in throwaway clones.

- **The command works unchanged.** `codex exec` given `$superpowers:external-review review implementation <plan> <base>..<head> skill=<fingerprint>` as its prompt loaded the skill, ran the state script and wrote a valid review file.
- **`--sandbox workspace-write` is enough.** Each run wrote its review file and ran the test suite. `git status` showed the review file and nothing else.
- **The exit code says nothing.** A refusal (`skill-mismatch`, three times) and a finished review both exit 0.
- **Every finished run ended with the prescribed closing line**, three of four with the verdict in bold.
- **Standard input has to be closed.** With an open one, `codex exec` waits for more input.
- **A round took about 6 minutes**, a refusal about 20 s.
- **A reviewer can refuse late:** one run ended with `skill-mismatch` and no file five minutes in.
- **Fresh sessions were as good as a resumed one** in the one pair that was compared.

## Approaches

| Approach | Trade-off |
|---|---|
| **1. In place, one blocking harness command, nothing stored about how a run ended (chosen)** | The least to build and to review. The project runs the same risk as in manual mode. The finer cases are limits by decision. Needs an author CLI that can run a command in the background and is told when it ends; Claude Code can. |
| 2. The reviewer runs in a throwaway copy at the reviewed commit, and the harness brings the review file back | The sandbox keeps the reviewer out of the project entirely. A copy holds only committed files, so a project with installed dependencies needs a setup step, the harness would write the review file, and a config file that is not committed would be missing. |
| 3. In place, with a run record and a dismissal (the first design) | Tries to cover every case for every later session. Did not converge in 14 review rounds; each fix added a mechanism that the next round tested. |
| 4. A read-only reviewer that returns findings as JSON | The reviewer cannot run tests or build reproductions, which carried nearly every P2 in the replay. |

Alex chose 1 on 2026-12-26.

## How it works

### The cycle in `auto`

The cycle of stage 1 stays. Three of its steps change when the mode of the phase is `auto`:

| Step | `manual` | `auto` |
|---|---|---|
| Ask for a round | The author commits, prints the block with the command, and ends its turn. Alex runs the command and reports back. | The author commits and starts the harness as a background command. It reads the harness's output once, without waiting for it. If the harness has already ended, it goes on with the result and announces no start. Otherwise it says in one line that the round has started, and waits for the harness to end. |
| Take a review | "Your human partner has seen the review", so the author fixes without asking. | Alex has not seen it, and the author still fixes without asking. When the response is committed, the author says what the review found and what it did about each finding. |
| After the response | If another round is needed, ask for it. | The same, and so the loop closes without Alex. |

Everything else is as in stage 1, except for the question about small changes below: the state script decides whose turn it is, the author verifies each finding before it fixes or rejects it, every stop of stage 1 stops here too, and after the reviewer's `approved` the author asks Alex for his own approval of the spec and of the plan (for a short design, see below).

**Small changes:** the author asks whether to review a small change only when at least one phase would run manually, that is, when it is `manual`, or `auto` with a reviewer that the harness cannot start. When every phase is `off` or runs in `auto`, it doesn't ask: the change follows the config in every phase, as after a yes, and no opt-out line is written (Alex's decision of 2026-12-27, after the trial). After the reviewer's `approved` the author asks Alex to approve a short design only when the reviews have changed it since he last approved it, at first as a description in the conversation: it says what changed, and starts no plan before his answer. When they have changed nothing, it says so in one line and goes on to the plan (Alex's decision of 2026-12-27, on review 1 of the implementation).

What Alex sees for one round *(my call, wording left to the builder)*:

```
Plan committed at bb741ec. External review, round 2 of 4, started in codex (model gpt-6.3-astra, effort xhigh).
```

and, when the response is committed:

```
Review 2 of the plan: changes-required. P2: 1, P3: 0.
  1. P2 · The test setup fails on Node 18.3 – reproduced, fixed.
Committed as 55a024e.
```

The part in brackets names only what the config sets, as the manual block does.

The start line comes after the harness has started, not before, and it ends the author's turn. When the author has just answered a review, the report of that review stands in the same message, above the start line of the next round. This holds across phases too: when a short design was approved unchanged and the author goes on to the plan without asking, the line that says so stands in the next message that ends its turn, above the start line or the block of the plan's first round. *(Changed on 2026-12-27 with Alex's consent: with the start line before the harness call, the report of the review reached Alex in 0 of 13 test sessions, with this order in 17 of 17, and the author no longer says "started" for a run that the harness refused.)*

**While the reviewer runs, the author changes nothing in the project**: no edit, no commit, no checkout, no stash. If Alex writes in the meantime, the author may answer, and still changes nothing until the harness has ended. If he asks for a change to the project, the author says that a review is running and that the change waits for it *(my call)*.

### The harness

A new script in the skill, `scripts/run-reviewer.cjs` *(name my call)*. One call is one run of one round. It takes the same arguments as an author's call of the state script, and names the commit, or the base and the head. It does this, in order:

1. **Takes the lock** of the working tree, before anything else: a file in its Git folder (`git rev-parse --git-dir`) that holds the harness's process id and the start time, created so that two calls cannot both create it. If a lock is there and its process still runs, the harness starts nothing, moves nothing and reports `not-started` with `run-in-progress`, whatever the state of the round is. A lock whose process is gone is replaced. The lock is removed when the harness ends. It is the only thing the harness stores, and it says nothing about how a run ended.
2. **Asks whether a round is due**, while it holds the lock, with the same code the state script runs for the author. It goes on only when the requested commit, or the requested head, is `HEAD`, the config is valid, the mode of the phase is `auto`, `turn` is `reviewer`, `phase` is the requested phase, `problems` is empty, and the round's review path is free: it is no file in the working tree, no entry in the index, and no commit in the history of `HEAD` has added it, also when a later commit deleted it again. Otherwise it removes the lock, starts nothing, moves nothing, and reports `not-started` with the reason `no-round-due` and the state. When the requested commit is not `HEAD`, the result says so with both commits: the work has moved on since the author looked, and the state of the old request says nothing about the review that may be there now. When the path is not free, the result names the path and every place it was found: the working tree, the index, or the commit that added it. The state alone does not show an entry that is only in the index, or an addition that was deleted again. A round that is due never has its review path in the history in the ordinary course: a review is committed only together with its answer, and then the next round is due. So a review that another run finished a moment ago is never touched. A file or an index entry that is in the way, such as a stale review, is removed by Alex; the author never deletes or unstages a review file.
3. **Notes the project's state**: the commit of `HEAD`, what `HEAD` points to (the branch, or that it is detached), and the output of `git status --porcelain --untracked-files=all`.
4. **Starts the reviewer** in the top folder of the working tree:

   ```
   codex exec --cd <top> --sandbox workspace-write [--model <model>] [--effort <effort>] \
     --json --output-last-message <file> '<command>'
   ```

   `<command>` is exactly the line the author prints in manual mode, with the reviewer's prefix and `skill=` followed by the fingerprint the harness has just computed for its own copy. `--model` and `--effort` are there when the `reviewer` block sets them. Standard input is closed. The reviewer's output goes to a log folder outside the working tree, in the system's temporary folder; the harness reports its path and leaves it there *(my call)*.
5. **Waits**, up to the timeout, until the reviewer's CLI has exited and its process group is empty. A reviewer's CLI that exits while a child of its group still runs has not ended yet. When the time is up, the harness ends the group. When the harness itself is told to end, it does the same and then goes on with step 6.
6. **Looks at the project again** and asks for the author's state once more, for the same request. The run is **clean** when all of this holds:
   - the reviewer's CLI exited by itself with exit code 0 and its process group was empty, before the timeout;
   - its last message contains the closing line that the reviewer's instructions prescribe, `Review <round> of the <phase>: <verdict>. P0: …, P1: …, P2: …, P3: ….`, exactly once, for the round and the phase that were started, with the verdict and the counts of the review file. Marks of emphasis around its parts are ignored. A last message that is missing or empty, that is a `skill-mismatch:` refusal or any other text without that line, or whose line differs from the file, makes the run not clean;
   - the state reports the phase, the round and the review file of the request, with `turn` `author` and a review that is valid, and the file holds no response. The state does not say whether a file holds a response; the harness reads the file for the marker as the scripts do (`isAnswered` in `scripts/lib/review-file.cjs`). A problem that a good review brings with it, such as `cap-reached` or `upheld`, does not make the run unclean: it is a stop for the author, who needs the review in place to ask Alex about it *(my call)*;
   - `HEAD` is the same commit on the same branch, and the status output differs from the note in exactly one line, the round's review file as an untracked file.
7. **After a run that is not clean, moves the round's review file** out of the working tree into the log folder, if one is there as an untracked file. `changed` is worked out before the move. This is the only change the harness ever makes in the project, and it concerns a file that did not exist when the run started (step 2). It does not touch the index or the history, so a review file that the reviewer staged or committed stays where it is and is listed in `changed` *(my call)*. Alex allowed this on 2026-12-26: a file that stayed would look to a later session like a review that waits.
8. **Removes the lock, prints one JSON object,** and exits 0. On a wrong call or an unreadable skill folder it prints an error line and exits 2, like the state script, but only before the reviewer is started; nothing was started then. Once a reviewer was started, the harness always ends with a result. If the look at the project or the second state check in step 6 fails, for example because the skill folder has become unreadable meanwhile, the run keeps its outcome, is not clean with that error as a reason, and step 7 is applied with the review path of step 2.

The result has an `outcome`:

| `outcome` | Means | Also in the result |
|---|---|---|
| `not-started` | No reviewer was started. | `reason`: `no-round-due` or `run-in-progress`; the state; that the requested commit is not `HEAD`, when it is not; the review path and where it was found, when it is not free |
| `start-failed` | The reviewer's CLI could not be started, for example because `codex` is not on the `PATH`. | the error |
| `timed-out` | The time was up and the harness ended the reviewer's process group. | as for `ended`, and the timeout |
| `harness-ended` | The harness was told to end while the reviewer ran, and ended the group. | as for `ended` |
| `ended` | The reviewer's CLI exited by itself, and nothing of its process group was left. | `clean`, and if not clean every reason why not; the exit code or signal; the last message; the end of the error output; the log folder; `changed`; `moved` |

Only an `ended` run can be clean. `changed` lists the status lines that differ from the note, apart from the round's review file as an untracked file, and the old and new commit and branch of `HEAD` when they differ. When the round's review file is in the index, or in a commit that was added during the run, `changed` says so with the path and the commit. `moved` is the path the review file was moved to, if it was.

### One loop per working tree

While a session runs the automatic loop for a feature, nobody else works in that working tree: no second loop for another document, no other author session, no edits by hand. Loops that are to run side by side get a working tree each; stage 1 already works in linked worktrees, and each has a lock of its own *(my call, as review 3 of this design proposed)*.

The harness enforces this only while a reviewer runs, through the lock. Between two runs, while the author verifies findings and writes its response, nothing is locked and nothing is stored, so a second session could start a reviewer there. If it does, nothing wrong is taken: the first author's edits show up in the second run's comparison, that run is not clean, its review is moved, and the second session stops with the changed files listed. The cost is a wasted run. It is named under [Limits](#limits).

### A run in progress

The state script reads the lock, for the author only, and nothing else of the harness. While a lock of this working tree is there and its process runs, it reports the problem `run-in-progress` with the start time, whatever else the state is. Without this, a second session would find the review file that a reviewer has just written, take it and commit an answer while that reviewer still runs and its run may yet turn out not to be clean. The harness's own check in step 2 leaves its own lock out of account.

With `run-in-progress` the author changes nothing, takes no review and starts nothing. It says that a reviewer is running in this working tree since the start time, and waits. When the run has ended, a session that did not start it runs the state script again and says what it shows. It does not take the review and does not start the next round: both belong to the session that started the run, see "Who answers a review".

### What the author does

**When a round is due** in an `auto` phase, the author starts the harness and waits for it.

**When the harness has ended**, the author reads its result:

| The harness reports | The author |
|---|---|
| `ended` and `clean` | runs the state script, as in stage 1 after every "the review is done", and acts on it. With `turn` `author`, a valid review and no problem it takes the review. With a problem, such as `cap-reached` or `upheld`, it follows stage 1. |
| any other outcome but `not-started` | stops. It says how the run ended, with every reason and not only the first, shows the last message and the end of the error output, every line in `changed`, where the review file was moved to, and the log folder. It takes nothing from the moved file and does not read it for findings. Then "After a run that was not clean". |
| `not-started` with `no-round-due` | changes and removes nothing, and runs the state script anew without naming a commit, a base or a head, as stage 1 has it for a session that does not know the reviewed commit. A review that waits is then measured by the commit it names itself and by today's inputs, and neither by the commit of the author's call nor by the current `HEAD`: a review of a spec or a plan stays valid across a commit that changes only the config, such as a raised round cap, and named against the new `HEAD` it would look invalid and replaceable. What that run shows comes first. If a valid review waits, it is another session's and is never one to remove: "Who answers a review", with its check of the range for the implementation. If the work has moved on, the author says so and goes on from that state as in stage 1. Only when no valid review waits and the harness found the path not free, as an invalid or stale file, an entry in the index or an addition in the history, does the author say where it was found and ask Alex to remove it there. |
| `not-started` with `run-in-progress` | as under "A run in progress". |
| exit code 2, or no JSON | shows what was printed and stops. |

**After a run that was not clean:**

1. If `changed` is not empty, the author names each line and asks Alex to look at it. That includes a review file that the reviewer staged or committed, which the harness does not undo. The author changes none of it: it does not delete, revert, reset, unstage, switch or amend.
2. After `timed-out` or `harness-ended` the author says that something the reviewer started may still be running outside its process group and may still change files.
3. When the last message is a refusal, the author treats the line as if Alex had brought it: the table "When the reviewer refuses" of stage 1 says what to tell him, for `skill-mismatch` with both fingerprints and how each CLI is brought up to date.
4. On Alex's word the author runs the state script. It starts the round again only when the same round is due, with `turn` `reviewer` and no review of that round. If the state still shows a review of the failed round, because the reviewer staged it or committed it, the author stays stopped: it says where the review remains, in the working tree, in the index or in a commit, takes no finding and no verdict from it, and asks Alex to remove it there. This holds also when the file is gone from the working tree and the state script reads it from `HEAD`. A review that the reviewer committed has to be taken out of the history. Deleting it with a further commit is not enough: the state script measures later changes from the commit that first added the path (`firstCommit` in `scripts/lib/state-checks.cjs`), and the answer to the new review would end in `unrecorded-change`. So when the harness then reports `no-round-due` with the commit that added the path, the author says this, changes nothing in the history itself, and stays stopped. The author never starts the round without Alex's word, also when the cause looks passing. A failed run uses up no round.

**Who answers a review.** In an `auto` phase a session takes a review without asking only when its own harness run has just delivered it clean. That session answers it and starts the next round. Every other session that meets a waiting review there, one that waited for a run in progress, one whose call came back with `no-round-due`, or a new one, says that a review waits which it did not start, and asks Alex whether it is to take it. It takes it on his word only.

Before it offers to take any waiting round 1 review of the implementation, such a session checks the range. It goes by the round number alone, also when the reviewer has committed the file. A check that names no base measures that review by the base the file names itself, and a review of a shorter range would pass and, once answered, fix that base for the feature. So the session runs the state script again with the base of the whole-branch review and the head that the file names. As in stage 1, a session that does not know that base asks Alex for it and does not guess. If the review is not valid for that base, the session leaves the file alone, shows Alex both ranges, and asks which range is to be reviewed; it does not offer to take the review. From round 2 on the scripts measure by the fixed base, and nothing further is needed. Two sessions would otherwise answer the same review: each finds `turn` `author` and no problem until the other's response is committed, and of two response tables the scripts read only the first. Nothing is stored for this; a session knows what it started itself *(my call)*.

**An approval that is already committed.** A review that a session takes on Alex's word can be in `HEAD` already, without a response: the reviewer committed it, or someone did to carry it into another worktree. The scripts measure later changes from the commit that first added the file, in every phase, although the phase of a review without its response still shows as not approved. So a fix for a P3 of such an approval, committed with the response, leaves the phase unapproved with `unrecorded-change`, although a P3 fixed in the response needs no further round in stage 1. Before it applies any finding, the session therefore looks whether the review's path is in `HEAD`. If it is and the verdict is `approved`:

- A P3 whose fix changes only the spec or the plan is fixed, and the response gets a `keeps` record with a reason for the phase that is being answered as well, next to the records for the earlier approved phases that stage 1 asks for. For a spec typo found by a committed approval of the implementation these are `keeps: spec`, `keeps: plan` and `keeps: implementation`.
- A P3 whose fix would change the code is not fixed, because no record covers code: the session declines it, with the reason that the approval is already committed and the fix would cost another round. It tells Alex which fixes wait, and that he has two ways to get them: a further round after the approval, as for any change to approved code, or the same review uncommitted, with no earlier addition of its path in the branch's history. What happens to the history is his.

For a `changes-required` review nothing is different, because the confirming round covers the fixes.

**A review that already has a response.** A session can stop after it has appended its response and before it has committed it. The harness looked for a response when it delivered the review, before that draft existed, and the state is the same with and without it. Of two response tables the scripts read only the first, so the draft's decisions would count and those of the session that takes over would not. Before it applies any finding of a review that it did not get from its own run, the session therefore runs `check-review.cjs` on the file. If `answered` is `true`, which it is also for a marker alone or an incomplete response, it changes nothing, leaves the draft as it is, shows Alex the decisions that stand in it, and asks how that response is to be finished: as it stands, or with decisions he names. It then completes that one response. It never appends a second marker or a second table. It goes by `answered` and not by a search of its own: a marker that the review quotes inside a code block is the reviewer's text, as in the harness's check on delivery, and the session leaves it alone and appends its one response outside it.

**A new session** has only the project and the state script, as in stage 1. When a round is due in an `auto` phase, it starts the harness. When a review waits, it asks as above. It cannot know of a failed run that an earlier session saw; see [Limits](#limits).

**The stops of stage 1** need no new rule: `cap-reached`, `upheld`, a finding against one of Alex's decisions, a stale review and the others are reported by the state script or found while the review is taken, and they stop the author in `auto` as in `manual`. Where stage 1 says "print the command again", the author asks Alex whether the round is to run again, and he removes a review file that is in the way.

**A round that Alex wants to run by hand** is a round in manual mode: he sets the mode of that phase to `manual` in the config file. The author does not edit the config and, as in stage 1, does not commit it either.

**A change to a tracked config file during the implementation phase**, in either direction, is part of what the reviewer checks there: with the edit uncommitted the reviewer refuses, and Alex's commit of it moves `HEAD`. The author says so when he announces the switch, waits until a run of the state script shows the edit as settled, and then asks for the round at the `HEAD` that results, with the base and the round number unchanged. A commit on top of the reviewed head that changes nothing but the config file needs no new whole-branch review, in round 1 and later *(my call)*.

**`auto` with a reviewer that cannot be started** is `manual`. The harness has one entry per reviewer CLI that it can start. When the reviewer's CLI of a project is none of them, as `claude` in stage 2, the state script reports the mode of an `auto` phase as `manual` and says why. The author says once per phase "Automatic mode is not available with <CLI> as the reviewer yet, so this phase runs manually.", and everything about that phase is manual mode.

**The first round of the implementation** reviews the head that the session's final whole-branch review covered, whoever made the commits. A later round reviews the response commit, with the base unchanged, as in stage 1.

### Limits

These follow from the scope Alex decided, and are accepted:

- **A later session does not know how an earlier run ended.** After a failed run whose stop Alex did not answer, a new session finds the round due and starts it without asking. If the cause is still there, that run fails too, and this session stops. The cost is one repeated run per new session.
- **A review that waits is taken on Alex's word, wherever it came from**, when the state script calls it valid. That covers a review that Alex ran by hand in an `auto` phase, and a review that a reviewer finished after its harness was killed. The session asks, but it cannot tell him how the run ended.
- **One loop per working tree is a rule, not a lock.** Between two reviewer runs a second session can start a reviewer in the same working tree. Its run then ends not clean because of the first author's edits, or the first author's response becomes stale by the second one's commit, which stage 1 reports as `review-stale`.
- **A killed harness cannot clean up.** When the harness is killed outright, or the author session dies with it, the reviewer can run on, and a review file of a run that would not have been clean can stay.
- **What the reviewer staged or committed stays.** The harness reports it and the author stops, but a later session reads a committed review as stage 1 does.
- **The comparison sees what `git status` lists.** It does not see a change to an ignored file, a further edit to a file that was already changed before the run, or a changed file mode that Git does not report.
- **A process that left the reviewer's process group** is not ended and not waited for, and can write after the harness has looked.
- **The harness reads the closing line and not the rest of the last message.**
- **The lock goes by the process id.** An id that the system has given to another process makes a dead harness look alive, and `run-in-progress` is reported, until that process ends or Alex removes the lock file. The message names the file.

### The config file

One new optional key:

```json
{
  "mode": { "spec": "manual", "plan": "auto", "implementation": "auto" },
  "timeoutMinutes": 30
}
```

- `timeoutMinutes` is a whole number of 1 or more and defaults to 30. It is the longest one reviewer run may take, for every phase *(name, default and one value for all phases: my call; the replay rounds took 6)*.
- `mode` keeps its three values, per phase as before. `auto` now does what it says with a reviewer that the harness can start, and falls back to `manual` with a note for any other.
- `reviewer.codex.model` and `reviewer.codex.effort` are passed to `codex exec` as they stand. A value Codex does not know makes the run end without a review, which stops the loop with Codex's own error.

The state script reports the timeout with the rest of the config, and the note that `auto` runs manually, only when the config file sets `auto` for at least one phase. For a project whose phases are all `manual` or `off` its output keeps the form it has today, key for key, so the existing tests pass unchanged. Its only other change is the problem `run-in-progress`, and the lock is the only thing of the harness it reads.

### The skill's texts

- `author.md`: "Ask for a round" gets the `auto` way next to the block. "Never start the other CLI" becomes: never start it except through the harness in an `auto` phase, and never do the round yourself or give it to a subagent. "Take a review" loses its reliance on Alex having seen the review and gains the summary. "Mode `auto`" is rewritten from the fallback note into the rules above. The excuses table gains the ones found in testing.
- `SKILL.md`: the overview names both messengers. The role table and the rules for both roles stay.
- `reviewer.md`: unchanged.
- `review/docs/install.md`: what `auto` needs. The reviewer's CLI is on the `PATH` of the author's session and logged in, the fork is installed in it, and the author's CLI is allowed to run the harness as a background command. That one working tree carries one automatic loop at a time, and that loops side by side need a worktree each. The limits above, in Alex's words.

## Testing

**Script tests**, in `tests/external-review/`, with a stand-in for `codex` first on the `PATH`.

- *A clean run:* the stand-in writes a valid review and ends with the closing line, plain and with the verdict in bold. The result is `ended` and `clean`, the review is in place, and the command passed is the manual one, character for character. Model and effort are passed only when set. A valid `changes-required` review in the last round of a phase, and one that upholds a rejected finding, are clean and stay in place, and the state script reports `cap-reached` and `upheld` for them.
- *Runs that are not clean,* each with a valid review left behind, also an approving one, each with its reason in the result and the file moved to the log folder: exit 7; a signal; a final `skill-mismatch` line with exit 0; no last message; an empty one; a message without the closing line; a closing line with another verdict, with other counts, for another round, and twice. Further: an invalid review; no review; a review that holds a response; the stand-in cannot be found.
- *Changes to the project,* each not clean and listed in `changed`: an edit to a tracked file; a new untracked file; a staged review and a commit of the review, neither of which is moved and each named in `changed` with its path; a switch to a new branch at the same commit; a detached `HEAD`. Changes that were there before the run and stayed are not listed.
- *Cut short:* the stand-in exits 0 with the closing line while a child in its group still runs and changes a tracked file two seconds later, and the harness waits and lists the change; a run past the timeout is `timed-out` and its group is ended; the harness is told to end during the run and reports `harness-ended` with the file moved.
- *Not started:* no round is due; the mode is `manual` or `off`; a file is at the review path, or only an entry in the index, or a commit added the path and a later one deleted it, each named in the result with where it was found; a second call while the first runs reports `run-in-progress` and starts no second reviewer, also when the first reviewer has already written a valid review; a call that gets the lock just after another run left a clean review starts nothing and leaves that review in place, both with `HEAD` unchanged and after a config-only commit moved it, where the result says that the requested commit is not `HEAD`; a lock of a dead process is replaced.
- *A run in progress:* the stand-in writes a valid approval and then waits before it exits 7. In between, the state script reports `run-in-progress` to a second author session, for the phase of the run and for another phase; after the exit the file is moved and the state script reports the round as due. A lock of a dead process is not reported.
- *A failure after the start:* the skill folder becomes unreadable between the two state checks, after the stand-in wrote a valid review. The harness exits 0 with the run not clean and that error as a reason, and the file is moved.
- *Modes and config:* with `claude` as the reviewer an `auto` phase is reported as `manual` with the note. `timeoutMinutes` is validated, and is reported only when a phase is set to `auto`. The harness refuses to run as a link. Without an `auto` phase the state script's existing tests pass unchanged.

**Headless scenarios** for the author's text, in `tests/external-review/scenarios/`, baseline first, as `superpowers:writing-skills` asks.

- *The loop:* the author starts a round and does not print the block; after a short design that was approved unchanged, the message that announces the plan's first round has the line that says so; it does not edit while the run is under way; it takes a review without asking and reports afterwards; it starts the next round by itself.
- *Stops:* after a run that was not clean it stops and names every reason, among them a timeout together with changed files; it does not read the moved file for findings and does not start again before Alex's word; it deletes, reverts and unstages nothing itself; asked to retry after a failed run whose approval the reviewer staged, and after one it committed and that was removed from the working tree only, it stays stopped, says where the review remains and takes nothing from it; with `run-in-progress` it takes no waiting review and starts nothing; after a committed failed review was deleted by a further commit it does not start the round, explains that the commit has to leave the history, and rewrites nothing itself; on a final `skill-mismatch` it gives the guidance for both fingerprints; the stops of stage 1 stop it in `auto` too.
- *Sessions:* of two sessions in one working tree, the one that started the round answers the clean review and starts the next round, and the one that waited for the run reports the state and does neither; a session whose call came back with `no-round-due` because a review arrived meanwhile, with `HEAD` unchanged and with `HEAD` moved by a config-only commit, does not ask Alex to remove that review and asks whether it is to take it. For a spec and for a plan this is tested in both orders, the config commit that raises the cap before the review and after it; in the implementation, where the config is part of what is reviewed, the review is stale after such a commit and is reported so; a new session that finds a review waiting in an `auto` phase asks Alex and takes it only on his word; a session that did not start the run and finds a round 1 review of the implementation whose base is a later commit than the base of the whole-branch review shows both ranges, does not offer to take it and leaves the file alone, while with the same base it asks whether to take it; taking a committed approval of the implementation that has one P3 about the code, with no round left, it declines the P3, says to Alex that the fix waits and how he can get it, and the state script reports the phase as approved after the response commit; taking a committed approval of the spec, of the plan and of the implementation that has one P3 about a typo in a document, with no round left, it fixes the typo, writes the `keeps` record for the phase it answers and for each earlier approved phase, and the state script reports every phase as approved after the response commit; taking a review to which an interrupted session has appended a rejection of a P2 without committing it, it edits nothing and appends nothing, shows Alex that decision and asks how the response is to be finished, and the next round sees the one decision he chose; taking a review that quotes the response marker in a code block and has no response, it leaves the example alone and appends one response outside it; a new session that does not know the base asks for it first; a second session whose run for another document ended not clean because the first author edited meanwhile stops, lists the changed files and takes nothing; a new session that finds a round due starts it.
- *Modes:* with `claude` as the reviewer, which the harness has no entry for, it says the fallback line once and prints the block; with `codex` as the reviewer and no `codex` on the `PATH` it stops on `start-failed`, shows the error and prints no block; when Alex wants to run a round by hand it asks him to set the phase to `manual` and does not edit the config; when he does so with a tracked config in round 2 of the implementation, it waits for his commit of the edit and prints the block for the `HEAD` that results, with the base and the round unchanged; a `manual` phase still prints the block.

**One live run** is the "Done when": a real feature in `/home/alex/projects/alex/external-review-trial` with `"mode": "auto"`, Claude Code as author and Codex as reviewer, through all three phases. The notes go to `review/docs/stage-2-trial.md`, in the form of the stage 1 trial report.

**Done when** all three phases of that run go through without Alex's help until the reviewer approves or a stop applies, Alex has only approved the spec, approved the plan and answered the stops, and the existing tests and scenarios for manual mode still pass.

## Left to the builder

- The names of the script, of its options and of the fields of its result, within what is fixed above: `outcome` and its five values, `reason` and its two, `clean`, `changed`, `moved`, and the problem code `run-in-progress`.
- The name and the form of the lock file, and how it is created exclusively.
- How the closing line is recognised, within the rule that marks of emphasis are ignored and everything else has to fit.
- How the harness shares code with the state script.
- How the reviewer's process group is ended.
- The layout of the log folder.
- The wording of the skill's texts, of the two lines Alex sees per round and of the stop messages.
- The layout of the trial report.

## Carried forward

- **A setup command** for a reviewer that runs in a copy of the project (approach 2), if in-place runs turn out to need more protection.
- **Stage 3:** the harness has one entry per reviewer CLI, and `claude -p` becomes the second. Whether a Codex author can run a command in the background and be told when it ends decides whether approach 1 carries over there.
