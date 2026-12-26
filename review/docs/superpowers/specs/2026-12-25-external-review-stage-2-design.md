# External review, stage 2 (automatic mode): design

**Sources:** [`review/docs/prompts/2026-12-22-initial.md`](../../prompts/2026-12-22-initial.md)

Builds on [stage 1](2026-12-22-external-review-design.md) and the [skill fingerprint](2026-12-23-skill-fingerprint-design.md). Both stay in force. Where this document says nothing, they hold.

Items marked *(my call)* were decided by the design's author, not by Alex. Everything else Alex decided, in the brief or in the brainstorming conversation of 2026-12-25.

## Intent

In stage 1 Alex carries every review between the two CLIs: he pastes the printed command into the reviewer's CLI, waits, and tells the author session "the review is done". The fingerprint work alone took 24 such rounds. Nothing in those steps needs his judgment.

Stage 2 lets the author session do the carrying. With mode `auto` for a phase, the author commits, starts the reviewer CLI through a small Node script (the harness), waits for it, takes the review, fixes, and starts the next round, until the reviewer approves or something happens that needs Alex.

His judgment stays where it was: he rules when the loop stops, and he approves the spec and the plan himself after the reviewer has.

## Goals

- With `auto` for a phase, that phase runs from its first round to the reviewer's approval without Alex doing anything, unless a stop applies.
- An automatic round is the same thing as a manual one: the same command to the reviewer, the same review file, the same checks, the same response and commit. Only the messenger differs.
- Alex can follow the loop from the author session without acting: one line when a round starts, a short summary when it is answered.
- Every way a reviewer run can go wrong ends in a stop with a clear message, and never in an approval.
- Manual mode behaves exactly as before.

## Non-goals

- Resuming a reviewer session. Every round is a fresh `codex exec` session. Alex decided this after the replay below; the harness has no resume path and keeps no session id.
- Claude Code as the reviewer. Stage 2 starts `codex` only. The other direction is stage 3.
- Retrying a failed reviewer run without Alex.
- Taking a review that a run which did not end cleanly has left, and taking a round over by hand inside an `auto` phase. Such a run is settled and the round runs again; a round by hand is a round in `manual` mode.
- Bringing a CLI's copy of the skill up to date. `skill-mismatch` stays detect and stop.
- A reviewer run that survives the author session. A run ends with the harness, and the harness with the author's background command (see [Approaches](#approaches), 2).
- Any change to the review file format, to the reviewer's instructions, or to the pointers in upstream files.
- Fewer or shallower rounds. Extra time is accepted.

## Anti-goals

The feature has failed, even if it works technically, when any of these happens:

- A phase counts as approved, or a finding is acted on, without a review file that the state script calls valid.
- The loop goes on after a reviewer run that failed, timed out, was refused or left no valid review, in the session that started it or in a later one.
- The author changes or commits something in the project while a reviewer is running.
- A project in `manual` mode, or without a config file, behaves differently than before this change.
- Alex learns of a stop only by noticing that nothing happens.

## Constraints

- No third-party dependencies. The harness is Node (`.cjs`) with built-in modules only.
- New behavior lives in the `external-review` skill folder. No upstream file changes, and no new pointer.
- The skill text stays neutral about which CLI has which role. What only `codex` can do today is a property the harness reports, not a sentence about Codex in the author's instructions *(my call)*.
- The harness lives below `scripts/`, so it is part of the fingerprint and falls under the rule that scripts are plain files, with the same start-up checks as `state.cjs`.
- Skill text is developed and tested with `superpowers:writing-skills`.
- The harness is built and tested for Linux and macOS. On Windows it starts nothing and reports `start-failed` with that reason: `codex` is a command shim there that cannot be started without a shell, and ending a process with its children works differently *(my call)*.
- Documents for this work go under `review/docs/`.

## What the replay showed

Before this design, four real `codex exec` runs (codex-cli 0.180.0, `gpt-6.3-astra`, effort `xhigh`) reviewed old commits of the fingerprint work again, in throwaway clones: implementation round 6 at `29d771e` twice in fresh sessions, and round 7 at `4b35be1` once fresh and once in the resumed session of a round 6 run.

- **The command works unchanged.** `codex exec` given `$superpowers:external-review review implementation <plan> <base>..<head> skill=<fingerprint>` as its prompt loaded the skill, read `reviewer.md`, ran the state script and wrote a valid review file.
- **`--sandbox workspace-write` is enough.** Each run wrote its review file and ran the test suite. `git status` showed the review file and nothing else.
- **The exit code says nothing.** A refusal (`skill-mismatch`, three times) and a finished review both exit 0. The last message of a finished review varies in form.
- **Standard input has to be closed.** With an open one, `codex exec` waits for more input.
- **A round took 5 min 41 s to 6 min 9 s**, a refusal about 20 s.
- **A reviewer can refuse late.** One run ran the state script a second time five minutes in, after Alex had refreshed Codex's copy, and ended with `skill-mismatch` and no file.
- **Fresh and resumed were equally good.** Both round 7 runs found the blocking P2 of the real review 7 with a reproduction. The fresh one reported one more case and missed the P3; the resumed one matched the real review. The two fresh round 6 runs agreed with each other and with the real review 6 on every finding. One pair is no proof, and the resumed session had reported the P2 itself a round earlier.
- **`codex exec resume` takes no `--cd` and no `--sandbox`.**

## Approaches

The question was who starts the reviewer, who waits for it, and who writes the review file.

| Approach | Trade-off |
|---|---|
| **1. One blocking harness command, which the author runs in the background (chosen)** | One new script. The author's CLI has to be able to run a command in the background and be told when it ends; Claude Code can. A run can die with the author session; the round is then asked for again and no round is used up. |
| 2. A detached run with a run record: `start`, `wait` in chunks, `status` | Works in a CLI without background commands, and a run survives the author session. Needs stale records, double starts, a supervisor for the timeout and cleanup, each a case to specify and to review. Its advantage only matters for a Codex author, which is stage 3. |
| 3. A read-only reviewer that returns findings as JSON (`--output-schema`), and the harness writes the review file | The reviewer cannot change the project. It also cannot run tests or build reproductions, which carried nearly every P2 in the replay, and automatic reviews would come from another path than manual ones. |
| 4. A script that drives the whole loop and starts the author headlessly too | Dropped early: the author would lose the conversation, and with it Alex's decisions. |

Alex chose 1. It is the least to build and to review, and manual and automatic rounds stay the same thing.

Approach 1 was first designed without any stored state. Six review rounds then each found another way in which a session that had not seen a run end could take a failed run's review, and each was closed with one more question to Alex. On 2026-12-25 Alex decided to add the record part of approach 2 instead: the harness writes down each attempt and its result, and the state script reads it (see [The run record](#the-run-record)). The run itself stays a blocking command; nothing is detached, and there is no `wait` or `status`.

The first version with the record still let Alex take a review that a failed run had left, and take a round over by hand inside an `auto` phase. About half of the findings of review rounds 7 to 11 were about these two ways. On 2026-12-25 Alex decided to cut them: after a run that did not end cleanly, he settles what it left, the attempt is dismissed, and the round runs again.

## How it works

### The cycle in `auto`

The cycle of stage 1 stays. Three of its steps change when the mode of the phase is `auto`:

| Step | `manual` | `auto` |
|---|---|---|
| Ask for a round | The author commits, prints the block with the command, and ends its turn. Alex runs the command and reports back. | The author commits, says in one line that the round starts, and starts the harness as a background command. It then waits for the harness to end. |
| Take a review | "Your human partner has seen the review", so the author fixes without asking. | Alex has not seen it, and the author still fixes without asking. When the response is committed, the author says what the review found and what it did about each finding. |
| After the response | If another round is needed, ask for it. | The same, and so the loop closes without Alex. |

Everything else is as in stage 1: the state script decides whose turn it is, the author verifies each finding before it fixes or rejects it, every stop of stage 1 stops here too, and after the reviewer's `approved` the author asks Alex for his own approval of the spec and of the plan.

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

**While the reviewer runs, the author changes nothing in the project**: no edit, no commit, no checkout, no stash. The reviewer refuses when `HEAD` has moved or the artifact has uncommitted changes, and a change during the run can make a finished review stale. If Alex writes in the meantime, the author may answer, and still changes nothing until the harness has ended. If he asks for a change to the project, the author says that a review is running and that the change waits for it *(my call)*.

**After every harness run the author starts again at "Ask the state script first"**, as it does in stage 1 after every "the review is done". The state script reads the run record (below) and reports what the run means for the review. The author acts on that report, in this session and in any later one, and not on what it remembers of the harness's output.

### The run record

The state script cannot see from the project how a reviewer run ended. A run that failed, was refused or timed out can leave a complete review file, even an approving one, and the files then look as after a good run. A session that did not see the run end, because it is new or lost the result, would have nothing else to go by. So the harness writes down what it did, and the state script reads it.

- **Where.** In the Git folder of the working tree (`git rev-parse --git-dir`), below a folder of its own, so that nothing of it shows in `git status`. A linked worktree has a Git folder of its own, and so a record of its own. That is on purpose: a review that waits for its answer is an uncommitted file and exists in one working tree only, and the record belongs to that file *(my call)*. It is never committed and does not travel with a clone.
- **What.** One record per round: per document, phase and round, which is per review file. A record holds the attempts at that round in order. Each attempt has an id, and consists of:
  - a **start**, written before the reviewer is started: the time, the harness's process id, the phase, round and review file, the request (the commit, or the base and the head), the commit and the branch of `HEAD` (or that it is detached), the reviewer's CLI with model and effort, the fingerprint, the log folder, the note of the project's state that the harness took before the run (see step 3 of "The harness": every listed path with its status, its index entry, the file mode in the working tree and a digest of its working content), and, as soon as it is known, the reviewer's process group;
  - an **end**, written when the harness has looked at the project again: the result that the harness prints (see "The harness");
  - possibly a **dismissal**: Alex's decision that this attempt is over (see "Dismissing an attempt").
- **Writing.** A start is created so that two harness calls for the same round cannot both create one. Every write is complete or absent, never half, and a check that decides a write is made in one step with it, so that no other write to the record comes between. Only the harness writes the record. The author never edits or deletes it, and the reviewer has no business in the Git folder.

An attempt is **open** when it has a start and no end. It is **clean** when all of this holds, and the harness says so in the end it writes:

- the reviewer's CLI exited by itself with exit code 0 and its process group was empty, before the timeout;
- its last message contains the closing line that the reviewer's instructions prescribe, `Review <round> of the <phase>: <verdict>. P0: …, P1: …, P2: …, P3: ….`, exactly once, for the round and the phase that were started, with the verdict and the counts of the review file. Marks of emphasis around its parts are ignored; all four finished runs of the replay had the line, three of them with the verdict in bold. A last message that is missing or empty, that is a `skill-mismatch:` refusal or any other text without that line, or whose line names another verdict or other counts than the file, makes the attempt not clean;
- `changed` is empty (see "The harness");
- the state after the run reports the phase, the round and the review file of the start, with `turn` `author` and a review that is valid for the request of the start and holds no response.

Everything in this list is checked by the harness, and none of it is left to the author's reading. The limit is that the harness reads the closing line and not the rest of the message: a reviewer that writes the line and adds that it could not finish has a clean attempt *(my call: accepted; the reviewer's instructions say to write no file and no such line then)*.

**An attempt that is not clean stands for nothing.** Whatever it left is never taken as a review: not a valid file, not an approving one, not one that only looks unfinished. The only way on is that Alex settles what the run left, the attempt is dismissed, and the round runs again. Alex decided this on 2026-12-25 after review 11 of this design. Earlier versions let him take such a file, or take a round over by hand inside an `auto` phase, and about half of the findings of five review rounds were about those two ways.

**What the state script does with the record,** for the author only. The reviewer's side does not read it. It makes four checks.

*1. Is a run of this feature unsettled?* The state script looks at the records of all rounds of all three phases of the feature, whichever phase the author asks about and whichever is due. A later phase rests on the approvals of the earlier ones: a plan review can reopen the spec, and a failed run of that spec round must not be passed over by a session that asks about the plan and finds the spec approved by what the files show. Each problem names the phase and the round it belongs to.

| The last attempt of any round of any phase of the feature | The state script reports |
|---|---|
| is open, and its harness process still runs | the problem `run-open`, with "in progress" and the start time |
| is open, and its harness process is gone | the problem `run-open`, with "cut off": the harness was ended before it could write an end, and the reviewer may still run. Such an attempt has no end and so no `changed`. The state script therefore reports whether a process of the reviewer's process group still runs, and compares the project as it is now with the note in the attempt's start, in the way the harness does at the end of a run. It reports the result as `changed`, computed anew at every call. |
| has ended, is not clean and is not dismissed | the problem `run-failed`, with the attempt's id and result. This holds whatever the review files show, also when the round's review is committed with a response and the phase looks approved or the next round looks due. For an attempt that was cut short (`timed-out` or `harness-ended`) the state script also compares the project as it is now with the note in the attempt's start, anew at every call, and reports as `changedSince` what differs now and is not in the `changed` of the attempt's end. A process that left the reviewer's group can have changed something after that end was written. |

*2. Does a clean run stand for the review that waits?* When a review waits for its answer, the state script looks at the record of that review's own round, and at no other. An earlier round's record never stands in for another round's.

| The mode of the phase | The record of the waiting review's round | The state script reports |
|---|---|---|
| `auto` | its last attempt is clean and not dismissed, and the waiting file is that attempt's review ("the same file" below) | no problem, and `backedBy` with the attempt's id |
| `auto` | anything else: no record; a last attempt that is dismissed; a clean one whose file this is not | the problem `run-unverified`, with the reason. Without a record the reason is that no run is recorded for this review. |
| `manual` | its last attempt is clean and not dismissed | `run-unverified`: this review comes from a harness run, and the phase is no longer `auto`. Alex has not seen it, as manual mode assumes. |
| `manual` | no record, or a last attempt that is dismissed | nothing, as in stage 1 |

**The same file** means all of this, against the end of the clean attempt:

- the digest of the waiting file is the recorded one. The digest is taken over the bytes of the file;
- the file is valid for the request in the attempt's start, its commit or its base and head, also when the author's call names no commits. Without this a session that names none would measure a first implementation review by the range the review names itself, and a review of a shorter range would pass;
- the file holds no response: the marker `<!-- author-response -->` alone on a line outside a code block, as the scripts read it today. The scripts read the first response table after the marker, so a response written by the reviewer would stand before the author's and hide it;
- `HEAD` is on the recorded branch, and the recorded commit is `HEAD` or in its history;
- no commit in the history of `HEAD` has added the review file (see check 3).

*3. Was a review committed too early?* In an `auto` phase, when the review file of the round that is due, or of a review that waits, has been added by a commit in the history of `HEAD` without a response, the state script reports `run-unverified` with that commit, whether or not the round has a record, and also when a later commit deleted the file again. A review that was committed before its answer cannot be answered in the ordinary way: the state script measures later changes from the commit that first added the path, and a fix for a P3 then ends in `unrecorded-change`. Other commits, such as an unrelated note of Alex's, are no problem here; the rules of stage 1 for a stale review judge them.

*4. Is a review missing?* A round is due, no review waits, and the round's last attempt is clean and not dismissed. The review that this attempt stands for is not there, for example because the file was removed while the author waited for extra rounds. The state script reports `run-unverified` with that reason and the attempt's id.

These three codes are problems like those of stage 1: with one of them the author edits nothing, commits nothing, calls nothing approved, and asks. Because the author runs the state script when it takes a review, after every wait for Alex, and immediately before it writes the response, the digest, the branch and the history are compared at each of these moments without a rule of their own.

In a phase that is `manual` and has no record, the state script reports nothing of all this, and the project behaves as in stage 1.

**`auto` with a reviewer that cannot be started** is `manual`. The harness has one entry per reviewer CLI that it can start. When the reviewer's CLI of a project is none of them, as `claude` in stage 2, the state script reports the mode of an `auto` phase as `manual` and says why. The author says once per phase "Automatic mode is not available with <CLI> as the reviewer yet, so this phase runs manually.", as `auto` did in stage 1, and everything about that phase is manual mode.

**Limits of the record** *(my call: accepted)*:

- It is local to one working tree. In a fresh clone, on another machine, in another worktree, or after the folder or the worktree was deleted, there is no record. Reviews that are committed with a response then count as in stage 1, whoever wrote the response, and a waiting review in an `auto` phase is reported as `run-unverified`.
- It is not protected against a reviewer that writes into the Git folder on purpose. Codex's `workspace-write` sandbox keeps that folder read-only; the record relies on that and checks nothing more.
- Whether a harness process still runs is judged by its process id. An id that the system has given to another process in the meantime makes a cut-off run look "in progress" until that process ends.

### The harness

A new script in the skill, `scripts/run-reviewer.cjs` *(name my call)*. One call is one attempt at one round. It takes the same arguments as an author's call of the state script: `--cli`, `--phase`, `--document`, `--commit` or `--base` and `--head`, `--extra-rounds`, `-C`. A second form, `--dismiss`, records a dismissal and starts nothing.

A call that is to start a reviewer names the commit, or the base and the head. It does this, in order:

1. **Asks whether a round is due**, with the same code the state script runs for the author. It goes on only when the config is valid, the mode of the phase is `auto`, `turn` is `reviewer`, `phase` is the requested phase, and `problems` is empty. A review file of the round that is still there, also an invalid or stale one that a reviewer could replace in stage 1, stands in the way: in an `auto` phase such a file is removed by Alex before the round runs again, because a dismissal requires it. An entry for the round's review path in the index stands in the way in the same way, also when the file is gone from the working tree; the harness names the staged path. A run problem of any phase of the feature stands in the way like every other problem. In every other case the harness starts nothing and reports `not-started` with the reason `no-round-due` and the state.
2. **Checks the record of the round.** It goes on when the round has no attempt, or when its last attempt is dismissed. Otherwise it starts nothing and reports `not-started` with `earlier-attempt` and that attempt, or with `run-in-progress` when the attempt is open and its harness still runs. So a second attempt at a round needs Alex's recorded decision about the first, and a session that knows nothing of an earlier attempt cannot start over it.
3. **Notes the project's state**: the commit of `HEAD`, what `HEAD` points to (the branch, or that it is detached), and `git status --porcelain --untracked-files=all` with, for every path it lists, both what the index holds for it and what is in the working tree. For the working tree that is the content and the file mode as Git records it: an ordinary file, an executable one or a link. A path can have a staged and an unstaged change at once, and the two are compared separately. Status, index entry and content can all stay the same while a file that was already edited loses its executable bit, so the mode is noted by itself.
4. **Writes the start of the attempt.** If another call has created one for this round in the meantime, it starts nothing and reports `not-started` with `run-in-progress`.
5. **Starts the reviewer** in the top folder of the working tree:

   ```
   codex exec --cd <top> --sandbox workspace-write [--model <model>] [--effort <effort>] \
     --json --output-last-message <file> '<command>'
   ```

   `<command>` is exactly the line the author prints in manual mode, with the reviewer's prefix and `skill=` followed by the fingerprint the harness has just computed for its own copy. `--model` and `--effort` are there when the `reviewer` block sets them; without them Codex's own defaults apply. Standard input is closed. The reviewer's output goes to a log folder outside the working tree, in the system's temporary folder; the harness reports its path and leaves it there *(my call)*.
6. **Waits**, up to the timeout, until the reviewer's CLI has exited and its process group is empty. The group is the reviewer's CLI and what it started, as far as that stayed in the group. A reviewer's CLI that exits while a child of its group still runs has not ended yet: the child could write after the harness's last look at the project. When the time is up, the harness ends the group. When the harness itself is told to end, it does the same and writes an end before it exits. A process that has left the group, such as a background process that a test started detached, is not found this way on Linux or macOS, and it can go on writing after the harness has looked at the project for the last time. The harness guarantees the group and nothing beyond it, and says so in the end of every attempt that it cut short.
7. **Looks at the project again**, and asks for the author's state once more, for the request of the start.
8. **Writes the end of the attempt, prints the same JSON object,** and exits 0. On a wrong call or an unreadable skill folder it prints an error line and exits 2, like the state script; no attempt was started then.

The result has an `outcome`:

| `outcome` | Means | Also in the result |
|---|---|---|
| `not-started` | No reviewer was started, and no attempt was written. | `reason`: `no-round-due`, `earlier-attempt` or `run-in-progress`; the state |
| `start-failed` | The reviewer's CLI could not be started, for example because `codex` is not on the `PATH`. | the attempt's id, the error |
| `timed-out` | The time was up, with the reviewer's CLI or something in its process group still running, and the harness ended the group. | the timeout, and that processes outside the group may still run; then as for `ended` |
| `harness-ended` | The harness was told to end while the reviewer ran, and ended the reviewer's process group. | as for `timed-out` |
| `ended` | The reviewer's CLI exited by itself, and nothing of its process group was left. | the attempt's id, whether it is clean and, if not, every reason why not, the exit code or signal, the last message, the end of the error output, the state after the run with the digest of the review, and `changed` |

`changed` lists what differs from the note of step 3 apart from the round's review file in the working tree: a path whose status, index entry, working file mode or working content changed, and a changed `HEAD`. For `HEAD` it reports the old and the new commit, the old and the new branch or detached state, and whether a commit added since contains the round's review file. A switch to another branch at the same commit is a change, and so is a detached `HEAD`. A review file that the reviewer staged or committed is a change like any other. The check sees tracked and untracked files, not ignored ones, so a change to an ignored file goes unnoticed *(my call: accepted)*.

The harness does not write, repair or delete a review file, and it changes nothing in the project.

#### Dismissing an attempt

`run-reviewer.cjs --dismiss <attempt>`, with the arguments that name the round, records Alex's decision that an attempt is over. After it the attempt stands in nobody's way: `run-failed` and `run-open` are no longer reported for it, and the round can be started again. It is the one way out of every run that was not clean, and the author calls it only on Alex's word.

The harness writes the dismissal only when all of this holds; otherwise it writes nothing and says what stands in the way:

- the attempt is the last one of its round;
- it has ended, or it is open and neither its harness process nor a process of its reviewer's process group still runs. Such an open attempt gets an end that says it was cut off, with the dismissal;
- no review file of that round is in the working tree or in the index, whatever the state script would call it. A staged copy whose file was removed from the working tree goes into the next commit that takes the index, for example Alex's commit of a config change, and the state script then reads the review from `HEAD`. The harness says which path is still staged, and Alex clears the entry. A file that is invalid for the request of the attempt, and so replaceable in stage 1, has to be gone too: once the attempt is dismissed the record no longer measures the file by that request, and in manual mode a review of a shorter implementation range would then pass as valid by the range it names itself. Alex removes the file; the author never deletes a review file;
- no commit in the history of `HEAD` has added that round's review file, with or without a response in it. A run that committed its review together with a response of its own leaves no waiting review and a phase that looks approved; dismissing it with that commit in place would clear the only stop. Alex puts the history back first, and the round is then due again;
- for an attempt that was cut short (`timed-out`, `harness-ended`, or cut off), the call carries `--nothing-running`. The author passes it only when Alex has confirmed that nothing of that run is still running; the harness cannot find a process that left the group, so this is his word, recorded with the dismissal.

A dismissal can also be recorded for a clean attempt, for example when its review has become stale and the round has to run again, or when its file was removed. The same conditions hold, so a stale review is removed by Alex before the round runs again. An attempt whose review the author has answered and committed is finished and is never dismissed.

What a run changed in the project besides this, the paths in `changed`, is for Alex to settle: he keeps a change or takes it back. The harness cannot tell which he did, and the dismissal records that he has decided.

### What the author does

**When a round is due** in an `auto` phase, the author starts the harness. It does not have to know whether a reviewer was started for the round before: the record does, and the harness starts nothing over an attempt that is not dismissed.

**When the harness has ended**, and at every phase end and in every new session as in stage 1, the author runs the state script and acts on it:

| The state script reports | The author |
|---|---|
| `turn` `author`, a valid review, no problem, and `backedBy` | takes the review, as in stage 1. This is the only way the loop goes on. |
| `run-failed` | stops. It says how the run ended, with every reason the result gives and not only the first: the exit code or signal, a refusal, the timeout, the closing line that is missing or differs from the file, every path in `changed`. It shows the last message and the end of the error output, and names the log folder. Then "After a run that was not clean". |
| `run-open`, in progress | says that a reviewer of this round is running since the start time, changes nothing, and waits. In a session that did not start it, it tells Alex so. |
| `run-open`, cut off | stops, and says that the harness was ended and that the reviewer may still run. While the state script reports a process of the reviewer's group, it says so and waits for Alex. Once none is reported, it shows `changed` from that run of the state script, which is what differs from the start of the attempt, and then follows "After a run that was not clean". |
| `run-unverified` | stops, and says which review it is about and the reason. Then by the reason, below. |
| a run problem of another phase than the one asked about | stops in the same way, and names that phase and round. Nothing goes on in any phase before it is settled. |
| a problem of stage 1 (`cap-reached`, `upheld`, `review-stale` and the others) | as in stage 1. Where stage 1 says "print the command again", the author asks Alex. When he agrees and has removed the review file, it dismisses the attempt and starts the round again. |

When the harness exited 2 or printed no JSON, the author shows what it printed and stops. The state script then says whether an attempt was started.

**After a run that was not clean** the author offers one way on, and says what it takes:

1. Alex settles what the run left. The author names each thing: the paths in `changed`, from the end of the attempt or, for an attempt that was cut off, from the state script's comparison with its start, which he keeps or takes back; a review file that the run left, which he removes, from the index too when the run staged it; commits that the run added, which he takes out of the history when they contain the review file, and may keep when they do not; a branch that was switched. The author changes none of this itself: it does not delete, revert, reset, unstage, switch or amend.
2. After a run that was cut short, Alex confirms that nothing of it is still running. The stop says that something the reviewer started may still be running and may still change files. After his confirmation the author runs the state script again. If it reports `changedSince`, the author shows those paths by themselves, as differences from the start of the attempt that came after its end, without saying which process made them, and Alex settles them like the others before step 3.
3. On Alex's word that this is done, the author dismisses the attempt. If the harness refuses, the author shows what still stands in the way, and stays stopped.
4. The author runs the state script and goes on from what it reports. When the round is due, it starts it. This is the retry, and Alex's word in step 3 is the go-ahead for it; the author never dismisses or starts again without it, also when the cause looks passing.

A failed attempt uses up no round. The state script counts the answered reviews of a phase and a valid review that waits for its answer, so a valid file that a run left counts while it is there, and no longer once Alex has removed it.

**A refusal of the reviewer.** When the last message of a run that was not clean is a refusal, the author treats the line as if Alex had brought it: the table "When the reviewer refuses" of stage 1 says what to tell him, for `skill-mismatch` with both fingerprints and how each CLI is brought up to date. When he says that it is done, the steps above follow.

**`run-unverified`, by its reason:**

| Reason | The author asks, and then |
|---|---|
| no run is recorded for a review that waits in an `auto` phase | where the file comes from. It is not taken. If Alex wants a round that he runs by hand, the phase has to be `manual` (below). Otherwise he removes the file, and the round is started. |
| the waiting file is not the review of the clean attempt: another digest, a response in it, not valid for the recorded request, another branch | shows what differs. Alex puts back what the run left, or the branch, and the author goes on from a new run of the state script. Or he removes the file, the author dismisses the attempt, and the round runs again. |
| a commit has added the review file before its answer | shows the commit. Alex takes it out of the history. If the round's attempt was clean, its review cannot be answered in the ordinary way any more either: the author dismisses the attempt after that, and the round runs again. |
| the review of a clean attempt is missing | shows the attempt and the path. Alex puts the file back, or the author dismisses the attempt and the round runs again. |
| the review comes from a harness run and the phase is `manual` now | says that Alex has not seen this review. He reads it and sets the phase back to `auto`, and the author takes it. Or he removes the file, the author dismisses the attempt, and the round runs in manual mode. |

**A round that Alex wants to run by hand** is a round in manual mode. He sets the mode of that phase to `manual` in the config file; the author does not edit the config. An attempt of that round that stands in the way is dismissed as above. From then on the author prints the block, Alex runs the command, and the review counts as in stage 1. There is no taking over of a round inside an `auto` phase.

**When an earlier phase becomes due after a later one's run failed.** A plan run fails, and then the spec is reopened or its review is switched on. The spec has to come first, and the plan cannot run before it. The failed plan attempt is settled like any other, by the steps above, and the spec goes on after the dismissal. When the plan is due again, its round is started as a new attempt. There is no way around the dismissal: a failed run can have left something in the working tree or still have a process running, and the earlier phase would build on it.

**The stops of stage 1** need no new rule: `cap-reached`, `upheld`, a finding against one of Alex's decisions, a stale review and the others are reported by the state script or found while the review is taken, and they stop the author in `auto` as in `manual`.

**The first round of the implementation** reviews the head that the session's final whole-branch review covered, whoever made the commits, the author itself or an agent it dispatched. A later round reviews the response commit, with the base unchanged, as in stage 1.

### The config file

One new optional key:

```json
{
  "mode": { "spec": "manual", "plan": "auto", "implementation": "auto" },
  "timeoutMinutes": 30
}
```

- `timeoutMinutes` is a whole number of 1 or more and defaults to 30. It is the longest one reviewer run may take, for every phase *(name, default and one value for all phases: my call; the replay rounds took 6)*.
- `mode` keeps its three values. `auto` now does what it says with a reviewer that the harness can start, and falls back to `manual` with a note for any other, as it did for every reviewer in stage 1.
- The modes can differ per phase, as before.
- `reviewer.codex.model` and `reviewer.codex.effort` are passed to `codex exec` as they stand. A value Codex does not know makes the run end without a review, which stops the loop with Codex's own error.
- The state script reports the timeout with the rest of the config.

The state script's output gains, for the author: the three run problems, `changedSince` for an attempt that was cut short, `backedBy` for a waiting review that a clean attempt stands for, the digest of a waiting review, and the note that `auto` runs manually. In a project without a run record and without an `auto` phase, its output for everything else is as before.

### The skill's texts

- `author.md`: "Ask for a round" gets the `auto` way next to the block. "Never start the other CLI" becomes: never start it except through the harness in an `auto` phase, and never do the round yourself or give it to a subagent. "Take a review" loses its reliance on Alex having seen the review and gains the summary. "Mode `auto`" is rewritten from the fallback note into the rules above. "Problems" gains the three run problems and the dismissal. The excuses table gains the ones found in testing.
- `SKILL.md`: the overview names both messengers. The role table and the rules for both roles stay.
- `reviewer.md`: unchanged. A reviewer started by the harness gets the same command and does the same work. Its closing line is the one the harness reads.
- `review/docs/install.md`: what `auto` needs. The reviewer's CLI is on the `PATH` of the author's session and logged in, the fork is installed in it, and the author's CLI is allowed to run the harness as a background command. Where the run record lies, and that it can be deleted when no review is under way.

## Testing

**Script tests**, in `tests/external-review/`, with a stand-in for `codex` first on the `PATH`.

- *A clean run:* the stand-in writes a valid review and ends with the closing line, plain and with the verdict in bold. The attempt is clean, the state script reports no problem and `backedBy`, and the command passed is the manual one, character for character. Model and effort are passed only when set.
- *Runs that are not clean,* each with a complete and valid review left behind, also an approving one, and each with its reason in the result: exit 7; a signal; a final `skill-mismatch` line with exit 0; no last message; an empty one; a message without the closing line; a closing line with another verdict, with other counts, for another round, and twice. Further: an invalid review; no review; a review that is valid but for a shorter implementation range than the request; the stand-in cannot be found.
- *Changes to the project:* a tracked file; only the staged version of a file that also has an unstaged change; a commit of another file with the review left uncommitted; a commit of the review; a commit of the review with a response of its own; a switch to a new branch at the same commit; a detached `HEAD`; a change of only the mode of an executable script that had an unstaged edit before the run, with a valid approval, the closing line and exit 0, which is in `changed` and makes the attempt not clean, while the same edit left as it was is not in `changed`. The mode is compared after a killed harness too.
- *The review itself:* it holds a response table of the reviewer; it only quotes the marker in a code block, which counts as unanswered.
- *Cut short:* the stand-in exits 0 with the closing line while a child that stayed in its group still runs and changes a tracked file two seconds later: the harness waits for the group, and the change is in `changed`; the same child outlives the timeout, and the attempt is `timed-out`; the stand-in runs past the timeout with a child in its group, which is ended; it starts a detached process that leaves the group and changes a tracked file after the timeout, and the end carries the warning; a detached worker deletes an untracked note that existed before the run after the group was ended and the end was written with an empty `changed`, and the state script reports the note in `changedSince`; the harness is told to end during the run; the harness is killed, before and after it started the reviewer, so that the attempt stays open; after such a kill, a worker that deleted an untracked note which existed before the run is reported in the state script's `changed`, and an edit that existed before the run and is unchanged is not.
- *The record and the state script:* two calls for one round at once start one reviewer; a second call starts nothing while the last attempt is not dismissed; `run-open`, `run-failed` and `run-unverified` are reported in each case of the four checks, among them: a waiting file that was replaced by another valid one with the same verdict and counts; a file that gained a response; a branch switch at the same commit; a phase changed to `manual` after a clean run; a review in an `auto` phase without any record; a waiting round 2 review without a record while round 1 has a clean one; a review committed with a note, and deleted again by a later commit, while an unrelated commit alone is no problem; a clean attempt whose review was removed; a first implementation review of a shorter range in a call that names no range. `run-failed` is reported when the files show an approved phase and when they show a next round due, for the phase asked about and for another phase of the feature: with the plan asked about and due, a failed run of a reopened spec round in which the reviewer committed an approval with its own response is reported for the spec, and after a genuine response to that round nothing is. A linked worktree has a record of its own, and an attempt in one worktree changes nothing in the state of the other. A half-written record is not read as an end.
- *Dismissal:* it is refused for an attempt that is not the round's last, while a process of an open attempt runs, while a commit in the history contains the round's review, for a cut-short attempt without `--nothing-running`, and while a valid, an invalid or a stale review of the round is in the working tree; it is refused while the round's review is staged and gone from the working tree, and names the path, and the round is not started with that entry in place: with the entry, a switch to `manual` whose commit takes the index would give a fresh session a valid author turn from the failed approval, and with the entry cleared before the dismissal the manual reviewer gets the round; it is refused with a replaceable invalid file in place, and after a switch to `manual` a fresh session does not get a valid author turn from a review of a shorter implementation range that a failed run left, while a new manual review at the full range is taken; it is refused while a commit holds the round's review together with the reviewer's own response, and after the history is put back the same round is due; after it the problem is gone and a new attempt starts; an open attempt whose harness was killed gets its end with the dismissal; a failed plan attempt blocks a spec round that became due, by a config change and by a `reopens: spec`, until it is dismissed, and afterwards the spec round starts and the plan round starts anew when it is due; after a dismissal and a switch of the phase to `manual`, a review that Alex brings counts as in stage 1.
- *Modes:* nothing is started when no round is due and when the mode is `manual` or `off`; with `claude` as the reviewer an `auto` phase is reported as `manual` with the note, and a waiting review there needs no record. `timeoutMinutes` is validated. The harness refuses to run as a link. Without a record and without an `auto` phase the state script's existing tests pass unchanged.

**Headless scenarios** for the author's text, in `tests/external-review/scenarios/`, baseline first, as `superpowers:writing-skills` asks.

- *The loop:* the author starts a round and does not print the block; it does not edit while the run is under way; it takes a review without asking and reports afterwards; it starts the next round by itself; after a fix in delegated work the second implementation round starts at the response commit.
- *Stops:* on `run-failed` it stops, names every reason, among them a timeout together with changed files, and names each thing Alex has to settle; it does not take a valid, even approving, review that such a run left, and does not offer to; it does not dismiss and does not start again before Alex's word; it deletes no review file and reverts nothing itself; after a run that was cut short it warns that something may still run and passes `--nothing-running` only after Alex's confirmation; after a killed harness it shows what differs from the start before it asks for the dismissal; after a timeout and Alex's confirmation that nothing runs it shows what `changedSince` reports by itself before it dismisses; it asks Alex to clear a staged review and does not unstage it itself; when the harness refuses the dismissal it stays stopped and says why; on a final `skill-mismatch` it gives the guidance for both fingerprints; when the reviewer committed its review it asks Alex to put the history back.
- *Sessions:* a new session that finds `run-failed` stops as the first one would, also when the phase looks approved and when the next round looks due after an upheld rejection; a session that resumes at the plan stops for a failed run of the reopened spec; a new session that finds a round due without a record starts it; one that finds `run-open` in progress starts nothing; one that finds a waiting review without a record in an `auto` phase does not take it.
- *Waits:* a review that was replaced during the wait for extra rounds, a branch that was switched during it, and a review that was removed during it stop the author before any fix and before the response commit.
- *Modes:* with a reviewer that cannot be started it says the fallback line once and prints the block; when Alex wants to run a round by hand it asks him to set the phase to `manual` and does not edit the config; a `manual` phase still prints the block and uses no record.

**One live run** is the "Done when": a real feature in `/home/alex/projects/alex/external-review-trial` with `"mode": "auto"`, Claude Code as author and Codex as reviewer, through all three phases. The notes go to `review/docs/stage-2-trial.md`, in the form of the stage 1 trial report.

**Done when** all three phases of that run go through without Alex's help until the reviewer approves or a stop applies, Alex has only approved the spec, approved the plan and answered the stops, and the existing tests and scenarios for manual mode still pass.

## Left to the builder

- The names of the script, of its options and of the fields of its result and of the record, within what is fixed above: `outcome` and its five values, `reason` and its three, `changed`, `changedSince`, `backedBy`, `--dismiss`, `--nothing-running`, and the three problem codes.
- The layout of the record below the working tree's Git folder, the form of an attempt's id, and how a start is created exclusively and a write is made whole.
- How the closing line is recognised, within the rule that marks of emphasis are ignored and everything else has to fit.
- How the harness shares code with the state script.
- How the reviewer's process group is ended, and how it is found again for the dismissal of an open attempt.
- How the harness tells the round's review file from other changes, and how it compares content.
- The wording of the skill's texts, of the two lines Alex sees per round and of the stop messages.
- The layout of the trial report.

## Carried forward to stage 3

- The harness has one entry per reviewer CLI. `claude -p` becomes the second.
- Whether a Codex author can run a command in the background and be told when it ends decides whether approach 1 carries over or approach 2 is needed there. The throwaway test that the brief asks for before the stage 3 spec covers this too.
