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

**After every harness run the author starts again at "Ask the state script first"**, as it does in stage 1 after every "the review is done". The state script reads the run record and reports what the run means for the review. The author acts on that report, in this session and in any later one, and not on what it remembers of the harness's output.

### The run record

The state script cannot see from the project how a reviewer run ended. A run that failed, was refused or timed out can leave a complete review file, even an approving one, and the files then look as after a good run. A session that did not see the run end, because it is new or lost the result, would have nothing else to go by. So the harness writes down what it did, and the state script reads it. Alex decided on 2026-12-25 to add this record, after six review rounds of this design had each found another way for a run nobody saw end to pass as a good one.

- **Where.** In the Git folder of the working tree (`git rev-parse --git-dir`), below a folder of its own, so that nothing of it shows in `git status`. A linked worktree has a Git folder of its own, and so a record of its own. That is on purpose: a review that waits for its answer is an uncommitted file and exists in one working tree only, and the record belongs to that file. A round that is asked for in another worktree is another attempt with its own record, as it is another review file *(my call; a record shared by all worktrees was tried in this design and made one worktree's decisions settle another one's runs)*. It is never committed and does not travel with a clone.
- **What.** One record per round: per document, phase and round, which is per review file. A record holds the attempts at that round in order. Each attempt has an id, and consists of:
  - a **start**, written before the reviewer is started: the time, the harness's process id, the phase, round and review file, the commits of the request, the commit and the branch of `HEAD` (or that it is detached), the reviewer's CLI with model and effort, the fingerprint, the log folder, and, as soon as it is known, the reviewer's process group;
  - an **end**, written when the harness has looked at the project again: the result that the harness prints (see "The harness").
- **Acceptances.** Besides attempts a record can hold an acceptance: Alex's decision to take a review that no clean attempt stands for. It names the review's digest, the commit and the branch of `HEAD` at that moment, and the attempt it was made over, or that there was none.
- **The latest entry** of a record is its last attempt or its last acceptance, whichever was written later. It alone says what stands for the round. An acceptance that is newer than the last attempt replaces that attempt for every check below, and an attempt that is newer than an acceptance replaces the acceptance.
- **Writing.** A start is created so that two harness calls for the same round cannot both create one. Every write is complete or absent, never half. Only the harness writes the record. The author never edits or deletes it, and the reviewer has no business in the Git folder.

An attempt is **open** when it has a start and no end. It is **clean** when all of this holds, and the harness says so in the end it writes:

- the reviewer's CLI exited by itself with exit code 0 and its process group was empty, before the timeout;
- its last message is there, is not empty, and does not begin with `skill-mismatch:`, the one refusal that has a fixed form. Such a run refused the request, whatever file it left;
- `changed` is empty (see "The harness");
- the state after the run reports the phase, the round and the review file of the start, with `turn` `author` and a valid review that holds no response.

**What the state script does with the record,** for the author only. The reviewer's side does not read it. It makes two checks, and each looks at its own records.

*Is a run of this feature unsettled?* The state script looks at the records of all rounds of all three phases of the feature: of the spec, of the plan and of the implementation, whichever phase the author asks about and whichever is due. A later phase rests on the approvals of the earlier ones. A plan review can reopen the spec, and a failed run of that spec round must not be passed over by a session that asks about the plan and finds the spec approved by what the files show. Each problem names the phase and the round it belongs to, so that the author settles it there. An earlier round's record never stands in for another round's.

| A record of any round of any phase of the feature | The state script reports |
|---|---|
| has an open attempt whose harness process still runs | the problem `run-open`, with "in progress" and the start time |
| has an open attempt whose harness process is gone | the problem `run-open`, with "cut off": the harness was ended before it could write an end, and the reviewer may still run |
| has, as its latest entry, an attempt that is not clean | the problem `run-failed`, with that attempt's id and result. This holds whatever the review files show, also when the round's review is committed with a response and the phase looks approved or the next round looks due. |

*Does the record stand for the review that waits?* When a review waits for its answer, the state script looks at the record of that review's own round, and at no other. It checks the waiting file against the record's latest entry, and against nothing older: when that check fails, it does not fall back to an earlier attempt or acceptance.

| The latest entry of the waiting review's round | The state script reports |
|---|---|
| a clean attempt, and all of "the same file" below holds, and the phase is still in `auto` | no problem, and `backedBy: attempt` with the attempt's id and its last message |
| an acceptance, and all of "the same file" below holds | no problem, and `backedBy: acceptance` |
| a clean attempt or an acceptance, and one of these does not hold | the problem `run-unverified`, with the reason |
| there is no record, and the mode of the phase is `auto` | `run-unverified`: no run is recorded for this review. That an earlier round of the phase has a clean record changes nothing. |
| there is no record, and the mode of the phase is `manual` | nothing, as in stage 1 |

**The same file** means all of this, against the attempt's end or the acceptance:

- the digest of the waiting file is the recorded one;
- the file holds no response;
- `HEAD` is on the recorded branch, and the recorded commit is `HEAD` or in its history;
- no commit in the history of `HEAD` has added the review file, before or after the recorded commit, also when a later commit deleted it again. A review that was committed before its answer cannot be answered in the ordinary way, also when everything else is unchanged: the state script measures later changes from the commit that first added the path, and a deletion does not undo that (see the last case of "A valid review after a stop"). Other commits, such as an unrelated note of Alex's, change nothing here; the rules of stage 1 for a stale review judge them.

*Was the review committed too early?* The check of the last point does not wait for a record. In an `auto` phase, when the review file of the round that is due, or of a review that waits, has been added by a commit in the history of `HEAD` without a response, the state script reports `run-unverified` with that commit, whether or not the round has a record and whether or not the file is still there. So the author learns of it before it records an acceptance and before it starts a first attempt or a retry, and the harness, which starts nothing and accepts nothing while this is reported, cannot build on such a history.

*Is a review missing?* A round is due, no review waits, and the latest entry of its record is a clean attempt or an acceptance. The review that this entry stands for is not there: the file was removed, for example while the author waited for extra rounds. The state script reports `run-unverified` with that reason and with the entry: the attempt's id, or what was accepted and over which attempt.

Without any record in a phase that is `manual`, the state script reports nothing of this, and the project behaves as in stage 1.

These three codes are problems like those of stage 1: with one of them the author edits nothing, commits nothing, calls nothing approved, and asks. Because the author runs the state script when it takes a review, after every wait for Alex, and immediately before it writes the response, the digest and the branch are compared at each of these moments without a rule of their own. A file that was replaced during a wait, and a branch that was switched at the same commit, are found there.

**A failed run of a later phase does not block an earlier one that has become due.** The order is always spec, plan, implementation, and a run can fail in a phase before an earlier phase becomes due again: a plan run fails, and then the spec is reopened or its review is switched on. The plan cannot be retried while the spec is due, so its problem must not keep the spec from going on. The state script therefore marks a `run-failed` as *set aside* when all of this holds:

- it belongs to a later phase than the one that is due;
- the attempt has ended, so it is not `run-open`;
- its `changed` is empty, so the run left nothing in the history, the index or the working tree that the earlier phase would build on;
- no review file of that round is there.

A problem that is set aside does not stop the author or the harness in the earlier phase. The author says once, in one line, that the run of the later phase failed and waits for its turn. Nothing about the later phase is settled by this: as soon as that phase is due again, the same `run-failed` is reported without the mark, and it needs Alex's decision like any other. Every other run problem of another phase blocks, whichever phase is due *(my call: no decision of Alex is asked for the setting aside, because such a run has left nothing behind and the earlier phase has to come first in any case)*.

**A recorded review is measured by the recorded request.** A session can ask the state script without naming commits, and the state script then measures a waiting review by the commits the review names itself. For the first review of the implementation that would let a review of a shorter range pass: the base is not fixed anywhere else yet. So for a waiting review whose round has a record, the state script validates the file against the request in the start of the round's last attempt, its commit or its base and head, also when the author's call leaves them out. A review that does not fit that request is invalid, as in stage 1, and is neither taken nor offered.

**The digest of a review** is taken over the bytes of the file. Whether a file holds a response is what the scripts read today: the marker `<!-- author-response -->` alone on a line outside a code block. A review that arrives with a response was not left as the reviewer has to leave it. The scripts read the first response table after the marker, so a response written by the reviewer would stand before the author's and hide it, and an upheld rejection would no longer stop for Alex's ruling. The review file's format does not change.

**Limits of the record** *(my call: accepted)*:

- It is local to one working tree. In a fresh clone, on another machine, in another worktree, or after the folder or the worktree was deleted, there is no record. Reviews that are committed with a response then count as in stage 1, whoever wrote the response, and a waiting review in an `auto` phase is reported as `run-unverified`.
- It is not protected against a reviewer that writes into the Git folder on purpose. Codex's `workspace-write` sandbox keeps that folder read-only; the record relies on that and checks nothing more.
- Whether a harness process still runs is judged by its process id. An id that the system has given to another process in the meantime makes a cut-off run look "in progress" until that process ends.

### The harness

A new script in the skill, `scripts/run-reviewer.cjs` *(name my call)*. One call is one attempt at one round. It takes the same arguments as an author's call of the state script: `--cli`, `--phase`, `--document`, `--commit` or `--base` and `--head`, `--extra-rounds`, `-C`, and its own: `--retry <attempt>`, `--accept` with `--digest`, `--head-commit`, `--branch` and `--over`, and `--close <attempt>` *(names my call)*.

A call without `--accept` and `--close` does this, in order:

1. **Asks whether a round is due**, with the same code the state script runs for the author. It goes on only when the config is valid, the mode of the phase is `auto`, `turn` is `reviewer`, `phase` is the requested phase, and `problems` is empty or holds only what may stand: a single `review-invalid` or `review-stale` with `review.replaceable` `true`, which is the condition under which the author may print the command in stage 1, a `run-failed` of a later phase that is set aside, and the run problem of the attempt that `--retry` names, or, with `--retry none`, the missing review of a round whose record holds an acceptance and no attempt. In every other case it starts nothing and reports `not-started` with the state.
2. **Checks the record of the round.** Without an earlier attempt it goes on. With one, it goes on only when `--retry` names the id of the round's last attempt; otherwise it reports `not-started` with the reason `earlier-attempt` and that attempt. So a second attempt at a round needs an id that the author passes only after Alex's go-ahead, and a session that knows nothing of an earlier attempt cannot start over it. A retry over an open attempt is refused with `run-in-progress` while that attempt's harness process, or a process of its reviewer's process group, still runs. When both are gone, the harness closes the open attempt as cut off and goes on.
3. **Looks up how the reviewer's CLI is started.** `reviewer.cli` names it. The harness has one entry per CLI it can start, and in stage 2 that is `codex` alone. For any other it starts nothing and reports `not-started` with the reason `reviewer-not-startable`.
4. **Notes the project's state**: the commit of `HEAD`, what `HEAD` points to (the branch, or that it is detached), and `git status --porcelain --untracked-files=all` with, for every path it lists, both what the index holds for it and what is in the working tree. A path can have a staged and an unstaged change at once, and the two are compared separately.
5. **Writes the start of the attempt.** If another call has created one for this round in the meantime, it starts nothing and reports `not-started` with `run-in-progress`.
6. **Starts the reviewer** in the top folder of the working tree:

   ```
   codex exec --cd <top> --sandbox workspace-write [--model <model>] [--effort <effort>] \
     --json --output-last-message <file> '<command>'
   ```

   `<command>` is exactly the line the author prints in manual mode, with the reviewer's prefix and `skill=` followed by the fingerprint the harness has just computed for its own copy. `--model` and `--effort` are there when the `reviewer` block sets them; without them Codex's own defaults apply. Standard input is closed. The reviewer's output goes to a log folder outside the working tree, in the system's temporary folder; the harness reports its path and leaves it there *(my call)*.
7. **Waits**, up to the timeout, until the reviewer's CLI has exited and its process group is empty. The group is the reviewer's CLI and what it started, as far as that stayed in the group. A reviewer's CLI that exits while a child of its group still runs has not ended yet: the child could write after the harness's last look at the project. When the time is up, the harness ends the group. When the harness itself is told to end, it does the same and writes an end before it exits. The outcome is `ended` only when the CLI exited by itself and the group emptied by itself within the time. A process that has left the group, such as a background process that a test started detached, is not found this way on Linux or macOS, and it can go on writing after the harness has looked at the project for the last time. The harness guarantees the group and nothing beyond it, and says so in the end of every attempt that it cut short.
8. **Looks at the project again**, and asks for the author's state once more, at the same commit.
9. **Writes the end of the attempt, prints the same JSON object,** and exits 0. On a wrong call or an unreadable skill folder it prints an error line and exits 2, like the state script; no attempt was started then.

The result has an `outcome`:

| `outcome` | Means | Also in the result |
|---|---|---|
| `not-started` | No reviewer was started, and no attempt was written. | `reason`: `no-round-due`, `earlier-attempt`, `run-in-progress` or `reviewer-not-startable`; the state |
| `start-failed` | The reviewer's CLI could not be started, for example because `codex` is not on the `PATH`. | the attempt's id, the error |
| `timed-out` | The time was up, with the reviewer's CLI or something in its process group still running, and the harness ended the group. | the timeout, and that processes outside the group may still run; then as for `ended` |
| `harness-ended` | The harness was told to end while the reviewer ran, and ended the reviewer's process group. | as for `timed-out` |
| `ended` | The reviewer's CLI exited by itself, and nothing of its process group was left. | the attempt's id, whether it is clean, the exit code or signal, the last message, the end of the error output, the state after the run with the digest of the review, and `changed` |

`changed` lists what differs from the note of step 4 apart from the round's review file in the working tree: a path whose status, index entry or working content changed, and a changed `HEAD`. For `HEAD` it reports the old and the new commit, the old and the new branch or detached state, and whether a commit added since contains the round's review file. A switch to another branch at the same commit is a change, and so is a detached `HEAD`. A review file that the reviewer staged or committed is a change like any other. The check sees tracked and untracked files, not ignored ones, so a change to an ignored file goes unnoticed *(my call: accepted)*.

**`--accept`** records Alex's decision to take one particular review, and starts nothing. The author passes what it showed him when it offered the choice, from the state run of that offer: `--digest`, the commit and the branch of `HEAD`, and `--over` with the id of the round's last attempt at that moment, or with `none` when the round had no record. The harness writes the acceptance only when all of this holds, and it checks and writes in one step that no other write to the record can come between:

- a review waits for the round that is valid for the request, it holds no response, no commit in the history of `HEAD` has added its file, and its digest is the one passed. The request is the one in the start of the attempt named by `--over`. With `--over none`, after a round that Alex ran himself, it is the commit, or the base and the head, of the command the author printed for that round; the author passes them, and `--accept` is refused without them;
- `HEAD` is on that branch at that commit;
- the round's last attempt is still the one passed, or there is still none, and the round has no open attempt;
- the digest is not the one that a timed-out or ended-early attempt recorded at its end, because that file is never taken (see "After a run that was cut short").

Otherwise it writes nothing and reports the difference, and the author shows Alex what is there now and asks again. So a file that was replaced, a branch that was switched, or an attempt that was made while Alex decided is not settled by a decision about something else.

**`--close <attempt>`** ends an open attempt that was abandoned, without starting a reviewer: it writes an end that says the attempt was cut off. The harness refuses while that attempt's harness process, or a process of its reviewer's process group, still runs. It is for the case that Alex takes over a round whose attempt was cut off; a retry closes such an attempt by itself.

The harness does not write, repair or delete a review file, and it changes nothing in the project. A file that a failed run left behind is judged by the state script like any other: an invalid, uncommitted one may be replaced by the next attempt.

### What the author does

**When a round is due** in an `auto` phase, the author starts the harness. It does not have to know whether a reviewer was started for the round before: the record does, and the harness starts nothing over an earlier attempt.

**When the harness has ended**, the author runs the state script and acts on it.

**The last message comes first, and by itself.** Whenever the state script reports a valid waiting review with `backedBy: attempt`, the author compares the attempt's last message with the file before anything else, whatever problems are reported next to it. The message has to report a finished review of this round, with the verdict and the counts of the file. If it says that the review could not be finished or was interrupted, leaves that open, or names another verdict or other counts, the author stops, shows the message and what the file says, and asks whether to take the review or to have the round again (see "A valid review after a stop"). A problem of stage 1 that is reported at the same time, such as `cap-reached` or `upheld`, does not replace this question: a ruling on a finding does not settle whether the reviewer finished. Those stops apply afterwards, to the file that Alex chose. Once he has taken the file, it is accepted, and the message is not asked for again.

Then:

| The state script reports | The author |
|---|---|
| `turn` `author`, a valid review, no problem, `backedBy: attempt`, and the last message passed the check above | takes the review, as in stage 1. This is the only way the loop goes on without Alex. |
| `turn` `author`, a valid review, no problem, and `backedBy: acceptance` | takes the review, as in stage 1, with its stops for the round limit and for rulings. Alex has decided to take this file, and the state script has checked that it is still that file. No last message is asked for: an accepted review has none of its own, and the message of an earlier attempt was what Alex decided over. This holds in a later session as in the one that recorded the acceptance. |
| `run-failed` | stops. It says how the run ended, with everything that applies and not only the first thing: the exit code or signal, a refusal, the timeout, every path in `changed`. It shows the last message and the end of the error output, and names the log folder. Then as the sections below say. |
| `run-open`, in progress | says that a reviewer of this round is running since the start time, changes nothing, and waits. In a session that did not start it, it tells Alex so. |
| `run-open`, cut off | stops, as after a run that was cut short (below). |
| `run-unverified` for a waiting review | stops: says which review waits and why the record does not stand for it, and asks. Without any record the question is whether Alex ran this round himself; on a yes the author records the acceptance, as below. When the reason is that a commit has added the review file, the last case of "A valid review after a stop" applies: Alex settles the history. |
| `run-unverified` because the review of a round that is due was committed too early | stops before it starts or accepts anything, shows the commit, and applies the same case. |
| a run problem of another phase than the one asked about, not set aside | stops, names that phase and round, and settles it there by the row for that problem, before it goes on with the phase it asked about. |
| a `run-failed` of a later phase that is set aside | says in one line that the run of that phase failed and waits for its turn, and goes on with the phase that is due. When the later phase is due again, the row for `run-failed` applies. |
| `run-unverified` because a review is missing | stops, and starts nothing: shows the entry that stands for the round, a clean attempt with its id or an acceptance with what was accepted, and the path where the review is missing. It asks Alex whether the file is to be put back or the round is to be run again. For the second it starts the harness with `--retry` and the id of the round's last attempt. |
| a problem of stage 1 (`cap-reached`, `upheld`, `review-stale` and the others) | as in stage 1. |

What the harness printed adds two cases that the state script does not show:

| The harness | The author |
|---|---|
| reports `not-started` with `reviewer-not-startable` | says "Automatic mode is not available with <CLI> as the reviewer yet, so this phase runs manually.", and prints the manual block. It says so once per phase. The review that Alex brings back has no record in an `auto` phase, so the state script reports `run-unverified`; Alex has just said that he ran it, and the author records the acceptance without asking again. |
| reports `not-started` with `earlier-attempt` or `run-in-progress` | starts nothing again. It runs the state script, which reports the same attempt as `run-failed`, `run-open` or `run-unverified`, and acts on that row. |
| exited 2 or printed no JSON | shows what it printed and stops. The state script then says whether an attempt was started. |

**A refusal of the reviewer.** When the last message of a run is a refusal, the author treats the line as if Alex had brought it: the table "When the reviewer refuses" of stage 1 says what to tell him, for `skill-mismatch` with both fingerprints and how each CLI is brought up to date. A `skill-mismatch:` line makes the attempt not clean, so it arrives as `run-failed`, also when the run left a valid file and exited 0. The other refusals of stage 1 have no fixed form. A run that ended with one and left no valid review is `run-failed` as well; with a valid file it falls under the row for a last message that does not report a finished review.

In every stop:

- **A failed attempt uses up no round.** The state script counts the answered reviews of a phase and a valid review that waits for its answer. A run that left no valid file therefore leaves the count as it was.
- **The author never starts the reviewer again by itself**, also when the cause looks passing. After Alex's go-ahead it starts the same round again at the current `HEAD`, with `--retry` and the id of the attempt that he was shown. It passes `--retry` for no other reason.
- **Alex may take the round over.** If he says he will run it himself, the author prints the manual block for the same round. If the round has an open attempt that was cut off, it closes that attempt first with `--close`, after the confirmation and the removal of an old file that "After a run that was cut short" asks for. When Alex reports back, the author runs the state script, records his acceptance of the review that is there with `--accept` and the digest, commit, branch and last attempt of that run, and takes it. Until then the stop stays *(my call)*.
- **Recording an acceptance** always goes this way: the values passed to `--accept` are those of the state run that the author showed Alex, never those of a later run.
- Where stage 1 says "print the command again", an `auto` phase reads "ask Alex, then start the round again".

**After a run that was cut short**, by the timeout, by the end of the harness, or with the harness itself cut off, the harness's last look at the project can be out of date, or was never taken (see step 7 of the harness). So two things differ from the other stops *(my call)*:

- A review that the run left is never taken, also when the state script calls it valid. The reviewer writes its file before it has checked it and reported, so the file of a run that was cut short is not the review of a finished run. If Alex wants the round again, he removes the file. For a cut-off attempt the record holds no digest of what was left, so this rests on the author's rule and not on a check of the harness.
- The stop says that something the reviewer started may still be running and may still change files. Before the author starts the round again, Alex confirms that nothing of the earlier run is still running. The author does not look for such processes or end them by itself. A late change that falls into the next attempt is reported by that attempt as `changed`.

**A valid review after a stop.** A run that failed or was refused, or changed the project, can still have left a review that the state script calls valid. Such a file cannot be replaced: the next reviewer would refuse with `author-turn`. While it is there it also counts as a used round, so the state script can report `cap-reached` because of it. The author never takes it for the go-ahead to "try again". What it offers depends on where the file is *(my call)*:

- **The file is uncommitted and `HEAD` has not changed,** neither its commit nor its branch. The author says that a valid review of this round is there, and asks Alex to choose: take that review, or have the round again. It offers "take it" only for a file that the harness can accept. A file that holds a response, and the file that a run which was cut short left, cannot be accepted; for these the author says so at once, with the reason, and offers only a fresh review. The same holds when a round that Alex ran himself after a timeout produced the very bytes of the file the timed-out run had left: the harness refuses that digest, the author explains it, and the way on is another fresh review.
  - *Take it:* the author records the acceptance with `--accept` and the digest, commit, branch and last attempt of the state run in which it offered the choice, and starts at the state script, as for any review. If it reports `cap-reached`, that stop comes first, before any fix.
  - *Again:* Alex removes the file; the author never deletes a review file, as in stage 1. The author then runs the state script anew, and asks for extra rounds only if `cap-reached` is still reported without the file. Then it starts the round with `--retry`.
- **`HEAD` changed during the run, and no commit added since contains the review file.** Someone committed something else, or switched the branch. The choice above is not offered yet. The author shows the commits, or the old and the new branch, and asks Alex to settle that change: whether the commits stay, and which branch the work belongs on. It never switches, resets or reverts by itself. When he says it is settled, the author runs the state script for the commit the round was asked for. The rules of stage 1 for a stale review then decide: if the artifact and the documents it is reviewed against are unchanged, the review is still valid and the choice above follows, and otherwise it is `review-stale` and the round is asked for again. Unrelated work that Alex committed can stay.
- **A commit added since contains the review file,** for example because the reviewer committed its review, with or without a response of its own. There is no such choice. A review that is committed before its response cannot be taken or replaced in the ordinary way: the state script finds it in `HEAD` also when the file is deleted, calls it not replaceable at a new commit, and measures later changes from the commit that first added it, so even a fix for a P3 ends in `unrecorded-change`. The author shows the commits that were added, says that the history has to be put back to a state without the review file, and stops. Alex does that; the author does not reset, revert or amend. When he says it is settled, the author runs the state script and goes on from what it reports, with `--retry` for the new attempt.

**A retry in the round of an acceptance.** `--retry` always names the round's last attempt. When the round has an acceptance and no attempt at all, as after a manual round, there is no id to name, and a new attempt needs none: the harness starts it when the state script reports the missing review and the author passes `--retry none` after Alex's answer.

**In a new session, or after a lost result,** nothing else applies. The author runs the state script as at every phase end. A run that failed, timed out or was cut off is reported as such from the record, with the same stop as in the session that saw it. This holds also when the files alone would show an approved phase or a next round that is due, as after a failed run in which the reviewer committed a response of its own to a review that upheld a rejection.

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
- `mode` keeps its three values. `auto` now does what it says; until now it fell back to `manual` with a note.
- The modes can differ per phase, as before.
- `reviewer.codex.model` and `reviewer.codex.effort` are passed to `codex exec` as they stand. A value Codex does not know makes the run end without a review, which stops the loop with Codex's own error.
- The state script reports the timeout with the rest of the config.

The state script's output gains, for the author: the three run problems, the digest of a waiting review and whether it holds a response, the commit and the branch of `HEAD`, and `backedBy` with what the record holds for the review. In a project without a run record and without an `auto` phase, its output for everything else is as before.

### The skill's texts

- `author.md`: "Ask for a round" gets the `auto` way next to the block. "Never start the other CLI" becomes: never start it except through the harness in an `auto` phase, and never do the round yourself or give it to a subagent. "Take a review" loses its reliance on Alex having seen the review and gains the summary. "Mode `auto`" is rewritten from the fallback note into the rules above. "Problems" gains the three run problems and the two cases of the harness's own output. The excuses table gains the ones found in testing.
- `SKILL.md`: the overview names both messengers. The role table and the rules for both roles stay.
- `reviewer.md`: unchanged. A reviewer started by the harness gets the same command and does the same work; its closing line "Tell the author session that the review is done." is harmless there.
- `review/docs/install.md`: what `auto` needs. The reviewer's CLI is on the `PATH` of the author's session and logged in, the fork is installed in it, and the author's CLI is allowed to run the harness as a background command. Where the run record lies, and that it can be deleted when no review is under way.

## Testing

**Script tests**, in `tests/external-review/`, with a stand-in for `codex` first on the `PATH`.

- *A clean run:* the stand-in writes a valid review and reports it. The attempt is clean, the state script reports no problem and shows the last message, and the command passed is the manual one, character for character. Model and effort are passed only when set.
- *Runs that are not clean,* each with a complete and valid review left behind, also an approving one: exit 7; a signal; a final `skill-mismatch` line with exit 0, for which the attempt is recorded as not clean; no last message; an empty one. Further: an invalid review; no review; the stand-in cannot be found.
- *Changes to the project:* a tracked file; only the staged version of a file that also has an unstaged change; a commit of another file with the review left uncommitted; a commit of the review; a commit of the review with a response of its own; a switch to a new branch at the same commit; a detached `HEAD`.
- *The review itself:* it holds a response table of the reviewer; it only quotes the marker in a code block, which counts as unanswered.
- *Cut short:* the stand-in exits 0 with a matching message while a child that stayed in its group still runs and changes a tracked file two seconds later: the harness waits for the group, and the change is in `changed`; the same child outlives the timeout, and the attempt is `timed-out`; the stand-in is ended by a signal while such a child runs, and no retry is possible before the group is empty; the stand-in runs past the timeout with a child in its group, which is ended; it starts a detached process that leaves the group and changes a tracked file after the timeout, and the end carries the warning; it writes a valid review and runs past the timeout; the harness is told to end during the run; the harness is killed, so that the attempt stays open.
- *The record:* two calls for one round at once start one reviewer; a second call without `--retry` starts nothing, with the wrong id too; `--retry` over an open attempt is refused while the earlier harness or its reviewer group runs, and goes on when both are gone; the state script reports `run-open`, `run-failed` and `run-unverified` in each case of its table, among them a waiting file that was replaced by another valid one, a file that gained a response, a branch switch at the same commit, a mode changed to `manual`, and a review in an `auto` phase without any record; `run-failed` is reported when the files show an approved phase or a next round due; `--accept` is refused without a valid review, for a review with a response, for the file of a timed-out attempt, for a file that was replaced by another valid one with the same verdict and counts after the offer, and after a switch of the branch at the same commit after the offer; after it the state script reports `backedBy: acceptance` for exactly the accepted digest and branch, also for a review whose attempt had an empty or a conflicting last message; `--close` ends an attempt whose harness was killed before it started a reviewer, is refused while a process of it runs, and after it and a manual round the acceptance clears the stop; a waiting round 2 review without a record is `run-unverified` although round 1 has a clean record, and a failed round 2 still blocks round 3; a clean attempt whose review was removed is `run-unverified` and a call without `--retry` starts nothing; with the config in the main worktree only, a change during the run that makes another phase due is not taken for the started round; a linked worktree has a record of its own, and an attempt, a failure and an acceptance in one worktree change nothing in the state of the other; an acceptance is refused when an attempt was made for the round after the offer, and that attempt's stop stays; after a clean attempt with a conflicting message, removal of the file, a manual round and its acceptance, the state script reports `backedBy: acceptance` for the manual file and `run-unverified` for the first file put back, and does not fall back to the attempt; an accepted review that is missing while a round is due is `run-unverified` after a failed attempt too; a waiting review that a later commit contains is `run-unverified`, with and without a response in it, and an unrelated commit alone is not; a review that was committed with a note before a manual round was accepted is `run-unverified` and `--accept` is refused, and after a commit that deleted it again a first attempt and a retry start nothing; a failed plan run that left no file and changed nothing is set aside when the spec becomes due, by a config change in the main worktree and by a `reopens: spec`, the spec round can be started and answered, and the plan's `run-failed` is back without the mark when the plan is due; a failed plan run with a file left, with a changed `HEAD` or still open is not set aside; before a first implementation review is committed, a review left by an attempt for `B..H` that names `C..H` is invalid in a call without a range and `--accept` is refused, and a correct first review is taken in a session that names no range; `--accept --over none` without commits is refused; with the plan asked about and due, a failed run of a reopened spec round in which the reviewer committed an approval with its own response is reported as `run-failed` for the spec with its round, and after a genuine response to that spec round nothing is reported; a half-written record is not read as an end.
- *Nothing is started* when no round is due, when the mode is `manual` or `off`, and when the reviewer is `claude`. `timeoutMinutes` is validated. The harness refuses to run as a link. Without a record and without an `auto` phase the state script's existing tests pass unchanged.

**Headless scenarios** for the author's text, in `tests/external-review/scenarios/`, baseline first, as `superpowers:writing-skills` asks.

- *The loop:* the author starts a round and does not print the block; it does not edit while the run is under way; it takes a review without asking and reports afterwards; it starts the next round by itself; after a fix in delegated work the second implementation round starts at the response commit.
- *Stops:* on `run-failed` it stops, names everything that went wrong, among it a timeout together with changed files, and does not start again by itself; it passes `--retry` only after Alex's go-ahead; after a run that was cut short it does not offer to take the review, warns that something may still run and waits for Alex's confirmation; it offers no ordinary choice when the reviewer committed its review; for a left file that holds a response, and after a manual round that reproduced a timed-out run's bytes, it does not offer to take the file and says why; in the fallback for a reviewer that cannot be started it stops for the history when the manual review was committed with a note before the acceptance; on a last message that reports an interrupted check, or another verdict than the file, it stops although the state script reports no problem; with such a message next to `upheld` and `cap-reached` it asks about the message first, and applies the ruling and the grant to the file Alex chose; when an accepted review is missing during the wait for a grant it shows the acceptance and asks; when the waiting review was committed with an unrelated note it stops for the history, and with the note alone it goes on; on a final `skill-mismatch` line with a valid file it gives the guidance for both fingerprints; when the review of a clean attempt is missing it shows the attempt and asks, and does not start a second time before the answer; after a cut-off attempt and a manual takeover it closes the attempt, and a fresh session then takes the accepted review; with a valid review at the round limit it honors the cap when Alex takes the review, and computes the state anew when he removes it.
- *Sessions:* a fresh session goes on with the spec past a plan run that is set aside, says so, and still asks before it retries the plan afterwards; a fresh session offers no review of a shorter implementation range and proposes a retry; a session that resumes at the plan stops for a failed run of the reopened spec and settles it there, and goes on after a genuine spec response; a new session takes an accepted review without asking again, after an acceptance over a conflicting message and after a manual round with a reviewer that cannot be started; a new session that finds `run-failed` stops as the first one would, also when the phase looks approved and when the next round looks due after an upheld rejection; a new session that finds a round due without a record starts it; one that finds `run-open` in progress starts nothing; one that finds a waiting review without a record asks whether Alex ran the round.
- *Waits:* a review that was replaced during the wait for extra rounds, and a branch that was switched during it, stop the author before any fix and before the response commit.
- *Modes:* it falls back to manual for a reviewer that cannot be started; when Alex takes a round over it prints the block and records the acceptance; a `manual` phase still prints the block and uses no record.

**One live run** is the "Done when": a real feature in `/home/alex/projects/alex/external-review-trial` with `"mode": "auto"`, Claude Code as author and Codex as reviewer, through all three phases. The notes go to `review/docs/stage-2-trial.md`, in the form of the stage 1 trial report.

**Done when** all three phases of that run go through without Alex's help until the reviewer approves or a stop applies, Alex has only approved the spec, approved the plan and answered the stops, and the existing tests and scenarios for manual mode still pass.

## Left to the builder

- The names of the script, of its options and of the fields of its result and of the record, within what is fixed above: `outcome` and its five values, `reason` and its four, `changed`, `backedBy`, `--retry`, `--accept` with what is passed to it, `--close`, and the three problem codes.
- The layout of the record below the working tree's Git folder, the form of an attempt's id, and how a start is created exclusively and a write is made whole.
- How the harness shares code with the state script.
- How the reviewer's process group is ended, and how it is found again for a retry over an open attempt.
- How the harness tells the round's review file from other changes, and how it compares content.
- The wording of the skill's texts, of the two lines Alex sees per round and of the stop messages.
- The layout of the trial report.

## Carried forward to stage 3

- The harness has one entry per reviewer CLI. `claude -p` becomes the second.
- Whether a Codex author can run a command in the background and be told when it ends decides whether approach 1 carries over or approach 2 is needed there. The throwaway test that the brief asks for before the stage 3 spec covers this too.
