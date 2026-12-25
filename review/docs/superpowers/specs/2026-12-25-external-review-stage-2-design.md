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
- A reviewer run that survives the author session, or a record of running reviews (see [Approaches](#approaches), 2).
- Any change to the review file format, to the reviewer's instructions, or to the pointers in upstream files.
- Fewer or shallower rounds. Extra time is accepted.

## Anti-goals

The feature has failed, even if it works technically, when any of these happens:

- A phase counts as approved, or a finding is acted on, without a review file that the state script calls valid.
- The loop goes on after a reviewer run that failed, timed out, was refused or left no valid review.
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
| **1. One blocking harness command, which the author runs in the background (chosen)** | One new script and no stored state. The author's CLI has to be able to run a command in the background and be told when it ends; Claude Code can. A run can die with the author session; the round is then asked for again and no round is used up. |
| 2. A detached run with a run record: `start`, `wait` in chunks, `status` | Works in a CLI without background commands, and a run survives the author session. Needs stale records, double starts, a supervisor for the timeout and cleanup, each a case to specify and to review. Its advantage only matters for a Codex author, which is stage 3. |
| 3. A read-only reviewer that returns findings as JSON (`--output-schema`), and the harness writes the review file | The reviewer cannot change the project. It also cannot run tests or build reproductions, which carried nearly every P2 in the replay, and automatic reviews would come from another path than manual ones. |
| 4. A script that drives the whole loop and starts the author headlessly too | Dropped early: the author would lose the conversation, and with it Alex's decisions. |

Alex chose 1. It is the least to build and to review, and manual and automatic rounds stay the same thing.

## How it works

### The cycle in `auto`

The cycle of stage 1 stays. Three of its steps change when the mode of the phase is `auto`:

| Step | `manual` | `auto` |
|---|---|---|
| Ask for a round | The author commits, prints the block with the command, and ends its turn. Alex runs the command and reports back. | The author commits, says in one line that the round starts, and starts the harness as a background command. It then waits for the harness to end. It starts by itself only a round that it has prepared in this session (see "Rounds the author did not prepare"). |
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

**After every harness run the author starts again at "Ask the state script first"**, as it does in stage 1 after every "the review is done". What the harness printed tells the author why there may be no review. It never replaces the state script's word on whether there is a valid one.

### The harness

A new script in the skill, `scripts/run-reviewer.cjs` *(name my call)*. One call is one attempt at one round. It takes the same arguments as an author's call of the state script: `--cli`, `--phase`, `--document`, `--commit` or `--base` and `--head`, `--extra-rounds`, `-C`.

It does this, in order:

1. **Asks whether a round is due**, with the same code the state script runs for the author. It goes on only when the config is valid, the mode of the phase is `auto`, `turn` is `reviewer`, `phase` is the requested phase, and `problems` is empty or holds a single `review-invalid` or `review-stale` with `review.replaceable` `true`. That is the condition under which the author may print the command in stage 1. In every other case it starts nothing and reports `not-started` with the state.
2. **Looks up how the reviewer's CLI is started.** `reviewer.cli` names it. The harness has one entry per CLI it can start, and in stage 2 that is `codex` alone. For any other it starts nothing and reports `not-started` with the reason `reviewer-not-startable`.
3. **Notes the project's state**: the commit of `HEAD`, what `HEAD` points to (the branch, or that it is detached), and `git status --porcelain --untracked-files=all` with, for every path it lists, both what the index holds for it and what is in the working tree. A path can have a staged and an unstaged change at once, and the two are compared separately.
4. **Starts the reviewer** in the top folder of the working tree:

   ```
   codex exec --cd <top> --sandbox workspace-write [--model <model>] [--effort <effort>] \
     --json --output-last-message <file> '<command>'
   ```

   `<command>` is exactly the line the author prints in manual mode, with the reviewer's prefix and `skill=` followed by the fingerprint the harness has just computed for its own copy. `--model` and `--effort` are there when the `reviewer` block sets them; without them Codex's own defaults apply. Standard input is closed. The reviewer's output goes to a log folder outside the working tree, in the system's temporary folder; the harness reports its path and leaves it there *(my call)*.
5. **Waits**, up to the timeout. When the time is up it ends the reviewer's process group: the reviewer's CLI and what it started, as far as that stayed in the group. When the harness itself is ended, it does the same before it exits. A process that has left the group, such as a background process that a test started detached, is not found this way on Linux or macOS, and it can go on writing after the harness has looked at the project for the last time. The harness guarantees the group and nothing beyond it, and says so in the result of every run that it ended.
6. **Looks at the project again**, and asks for the author's state once more, at the same commit.
7. **Prints one JSON object** and exits 0. On a wrong call or an unreadable skill folder it prints an error line and exits 2, like the state script.

The result has an `outcome`:

| `outcome` | Means | Also in the result |
|---|---|---|
| `not-started` | No reviewer was started. | `reason`: `no-round-due` or `reviewer-not-startable`; the state |
| `start-failed` | The reviewer's CLI could not be started, for example because `codex` is not on the `PATH`. | the error |
| `timed-out` | The time was up and the reviewer's process group was ended. | the timeout, and that processes outside the group may still run; then as for `ended` |
| `ended` | The reviewer's CLI exited by itself. | its exit code, its last message, the end of its error output, what was started (phase, round, review file), the commit and the branch of `HEAD` at the start (or that it was detached), the state after the run, and `changed` |

`changed` lists what differs from the note of step 3 apart from the round's review file in the working tree: a path whose status, index entry or working content changed, and a changed `HEAD`. For `HEAD` it reports the old and the new commit, the old and the new branch or detached state, and whether a commit added since contains the round's review file. A switch to another branch at the same commit is a change, and so is a detached `HEAD`. A review file that the reviewer staged or committed is a change like any other. The exit code, the last message and `changed` are evidence for the author and for Alex. None of them makes a review valid.

**The digest of a review.** The state script reports, for a review that waits for its answer, a digest of the file's bytes, in the harness's result and in every run of the author *(my call: in the state script's output, so that the author needs no second tool)*. It names the review that a run left behind, so that another file at the same path is not taken for it. Next to the digest the state script reports whether that file already holds a response, which is the marker `<!-- author-response -->` alone on a line outside a code block, as the scripts read it today. The review file's format does not change, and nothing is stored.

The check of step 6 has a limit: it sees tracked and untracked files, not ignored ones, so a change to an ignored file goes unnoticed *(my call: accepted)*.

The harness does not write, repair or delete a review file, and it changes nothing in the project. A file that a failed run left behind is judged by the state script like any other: an invalid, uncommitted one may be replaced by the next run.

### What the author does with the result

After the harness has ended, the author runs the state script (see above) and then acts by the first row that fits. The state script cannot tell how a reviewer run ended: a run that failed, was refused or timed out can leave a complete review file, even one with the verdict `approved`, and the state then looks as after a good run. So the result of the harness decides whether the author may take what the state script calls valid:

| Situation | The author |
|---|---|
| `ended` with exit code 0, `changed` is empty, the last message is there, is not empty and reports a finished review of this round, and the run and the state agree (see "The run and the state have to agree") | takes the review. This is the only way the loop goes on, and all of these have to hold. |
| `changed` is not empty, whatever else holds | stops: shows the paths, changes nothing, reverts nothing, and asks. A review that was written counts for nothing until Alex has ruled. |
| `ended`, and the last message is a refusal of the reviewer (`skill-mismatch: …`, or one of the other refusals of stage 1), with or without a review file | stops, and treats the line as if Alex had brought it: the table "When the reviewer refuses" of stage 1 says what to tell him. |
| `ended` with another exit code than 0 or by a signal, with or without a review file | stops: says how the reviewer ended, shows the last message and the end of the error output, names the log folder, and asks. |
| `ended` in any other way, with or without a review file: no valid review; no last message or an empty one; a last message that says the review could not be finished or was interrupted, or that leaves open whether it was | stops in the same way, and applies "A valid review after a stop" when a valid review is there. |
| `timed-out`, with or without a review file | stops: says after how many minutes, names the log folder, says that something the reviewer started may still be running and may still change files, and asks whether to try again or to raise the timeout. See "After a timeout". |
| no result at all: the harness exited 2, printed no JSON, was ended, or its result did not reach the author | stops, see "A run whose result the author has not seen" below. |
| `start-failed` | stops: shows the error, says that the reviewer's CLI has to be startable from the author's session, and asks. |
| `not-started` with `reviewer-not-startable` | says "Automatic mode is not available with <CLI> as the reviewer yet, so this phase runs manually.", and prints the manual block. It says so once per phase. |
| `not-started` with `no-round-due` | acts on the state by the table of stage 1, as after any run of the state script. A review that waits there is one whose run the author has not seen, see below. |

**The run and the state have to agree.** A review is taken on the strength of one run, so it has to be the review of that run, for the round that was started. All of this holds, or the author stops:

- The harness's state after the run and the author's own fresh state both report the phase, the round and the review file that the harness started, with `turn` `author` and a valid review, and the mode of that phase is still `auto` in both. The config can change during a run, also in the main worktree, which the harness's note of the project does not cover. Another phase can then be due, or the phase can have become `manual`.
- The digest of the review is the same in both.
- The review holds no response yet, in both. A review that arrives with a response was not left as the reviewer has to leave it. The scripts read the first response table after the marker, so a response that the reviewer wrote would stand before the author's and hide it: a finding marked `fixed` there keeps a rejection by the author from being seen, and an upheld rejection would no longer stop for Alex's ruling. The author shows the response it found, appends nothing, fixes nothing, and asks. A marker that is only quoted in a code block is no response.
- The verdict and the counts in the last message are those of the checked review.

On a difference the author shows both sides, takes nothing from the run as evidence for another review, and asks. It then follows what the current state reports: a review of another phase that waits there is one whose run the author has not seen (below), and a phase that is `manual` now is handled as in manual mode, where Alex sees the review first.

**The digest is compared again after every wait.** When the author has waited for Alex while it takes a review, for a ruling or for extra rounds, it starts again at the state script, as in stage 1. The digest then has to be the one of the harness's result still. If it is not, the file was replaced during the wait: the author stops, says so, and asks.

**The branch is compared with the digest.** The state script and the digest do not show which branch is checked out, so a switch at the same commit during a wait would put the response commit onto another branch, or onto none. When the author takes a review, after every wait, and immediately before the response commit, the commit and the branch of `HEAD` have to be those of the harness's result, apart from the author's own commits on that branch. On a difference the author fixes nothing, commits nothing and asks Alex which branch the work belongs on, as for a branch that changed during the run.

**A review taken without a harness result** has no such digest: a review left by a run whose result was lost, or one that Alex chose to take after a stop. The digest that counts is then the one of the state run with which the author named the file to Alex when it offered the choice. The author remembers it together with the commit and the branch of `HEAD` at that moment, compares all three when Alex accepts and after every further wait, and stops on a difference with a question about the file that is there now. The rule that the review holds no response applies to such a review as well.

In every stop of this table:

- **A failed attempt uses up no round.** The state script counts the answered reviews of a phase and a valid review that waits for its answer. A run that left no valid file therefore leaves the count as it was.
- **The author never starts the reviewer again by itself**, also when the cause looks passing. After Alex's go-ahead it starts the same round again, at the current `HEAD`.
- **Alex may take the round over.** If he says he will run it himself, the author prints the manual block for the same round, and the review he brings back counts like any other *(my call)*.
- Where stage 1 says "print the command again", an `auto` phase reads "ask Alex, then start the round again".

**After a timeout** the run was cut off, and the harness's last look at the project can be out of date (see step 5 of the harness). So two things differ from the other stops *(my call)*:

- A review that the run left is never taken, also when the state script calls it valid. The reviewer writes its file before it has checked it and reported, so the file of a run that was cut off is not the review of a finished run. If Alex wants the round again, he removes the file.
- Before the author starts the round again, Alex confirms that nothing of the earlier run is still running. The author asks for this with the question about trying again, and it does not look for such processes or end them by itself. A late change that falls into the next run is reported by that run as `changed`.

**A valid review after a stop.** A run that failed, was refused or changed the project can still have left a review that the state script calls valid. Such a file cannot be replaced: the next reviewer would refuse with `author-turn`, and the harness would report `no-round-due`. While it is there it also counts as a used round, so the state script can report `cap-reached` because of it. The author therefore never takes it for the go-ahead to "try again". What it offers depends on where the file is *(my call)*:

- **The file is uncommitted and `HEAD` has not changed,** neither its commit nor its branch. The author says that a valid review of this round is there, and asks Alex to choose: take that review, or have the round again.
  - *Take it:* the author starts at the state script, as for any review. If it reports `cap-reached`, that stop comes first, before any fix.
  - *Again:* Alex removes the file; the author never deletes a review file, as in stage 1. The author then runs the state script anew and acts on that run. It asks for extra rounds only if `cap-reached` is still reported without the file.
- **`HEAD` changed during the run, and no commit added since contains the review file.** Someone committed something else, or switched the branch. The choice above is not offered yet. The author shows the commits, or the old and the new branch, and asks Alex to settle that change: whether the commits stay, and which branch the work belongs on. It never switches, resets or reverts by itself. When he says it is settled, the author runs the state script for the commit the round was asked for. The rules of stage 1 for a stale review then decide: if the artifact and the documents it is reviewed against are unchanged, the review is still valid and the choice above follows, and otherwise it is `review-stale` and the round is asked for again. Unrelated work that Alex committed can stay.
- **A commit added since contains the review file,** for example because the reviewer committed its review. There is no such choice. A review that is committed before its response cannot be taken or replaced in the ordinary way: the state script finds it in `HEAD` also when the file is deleted, calls it not replaceable at a new commit, and measures later changes from the commit that first added it, so even a fix for a P3 ends in `unrecorded-change`. The author shows the commits that were added, says that the history has to be put back to a state without the review file, and stops. Alex does that; the author does not reset, revert or amend. When he says it is settled, the author runs the state script and goes on from what it reports.

The stops of stage 1 need no new rule: `cap-reached`, `upheld`, a finding against one of Alex's decisions, a stale review and the others are reported by the state script or found while the review is taken, and they stop the author in `auto` as in `manual`.

**A run whose result the author has not seen.** The author takes a review in an `auto` phase only when it has itself seen the result of the harness run that produced it, in this session. In every other case it stops, because the state alone cannot show that the run went well:

- The harness exited 2, printed no JSON or was ended. The author shows what it printed and asks.
- The author's session ended during a run, or lost the result, for example by a compaction. The harness then went with the session or finished unseen.
- A new session finds a review of the current round that waits for its answer in an `auto` phase, uncommitted, and Alex has not said that he ran the round himself.

**An approval the author cannot account for.** A session can also find a phase in `auto` already approved, by a review whose response commit it did not make and cannot place: a new session, or one that lost a harness result. The state script reads a committed review with a response as answered, whoever wrote the response. A failed run in which the reviewer committed an approving review with a response of its own would so look like a finished phase to a session that never saw the run's result. Before the author goes on from such an approval, to Alex's own approval of the document, to the next phase or to finishing the branch, it shows the response commit of the approving review and asks once per phase:

> The <phase> is approved by review <n>, answered in <commit>. I did not make that commit in this session. Is it the author's response?

On a yes it goes on. On a no, the commit is one that a run added with the review file in it, and the last case of "A valid review after a stop" applies: Alex settles the history *(my call)*.

In each of these the author says what it knows, asks Alex to make sure that no reviewer of this round is still running, and offers the choice of "A valid review after a stop" when a valid review is there. Without one it starts the round again after his go-ahead. When Alex says that he ran the round himself, the review counts like any other.

**Rounds the author did not prepare.** The author starts a reviewer by itself only for a round that it prepared in this session: the commit that the round reviews was made in this session, by the author itself or by an agent that it dispatched and whose work it checked, and the session can account for every start of a reviewer for that round: it has started none yet, or has seen the result of every one it started. The commit is the artifact's for a first round and the response commit before a later one. For the first round of the implementation it is the head that the session's own final review covered, so subagent-driven execution in one session needs no question. A later round of the implementation reviews the response commit like any other later round, with the base unchanged. In every other case the state alone does not show whether a reviewer of this round was started before and is still running, also when no review file is there. That is so for a new session that finds a round due at a commit it did not make, and for a session that no longer knows what it started, for example after a compaction. The author then asks once, and waits:

> External review of the <phase>, round <n>, is due at <commit>, and I can't tell whether a reviewer was already started for it. If none is running, I'll start it.

Two reviewers of one round are worse than a lost run. Both get the reviewer's turn for the same file, and the one that ends well can have its file overwritten by the other one, which failed. The state script sees one valid review and nothing of the exchange, and a good result of the second run would then carry the first run's review.

**The limit of this rule.** Nothing is stored about a run, so the rule rests on what the author's session knows and on Alex's answer. A session that wrongly believes it prepared the round, or an answer given while a reviewer still runs, leads to the two reviewers described above. Nothing in the harness or the scripts would notice *(my call: accepted, it is the price of approach 1; see Approaches, 2)*.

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
- The modes can differ per phase, as before. A phase in `manual` is untouched by all of this.
- `reviewer.codex.model` and `reviewer.codex.effort` are passed to `codex exec` as they stand. A value Codex does not know makes the run end without a review, which stops the loop with Codex's own error.
- The state script reports the timeout with the rest of the config.
- The state script's output gains the digest of a waiting review and whether it holds a response (see "The harness"). Nothing else in it changes, and manual mode does not use the digest.

### The skill's texts

- `author.md`: "Ask for a round" gets the `auto` way next to the block. "Never start the other CLI" becomes: never start it except through the harness in an `auto` phase, and never do the round yourself or give it to a subagent. "Take a review" loses its reliance on Alex having seen the review and gains the summary. "Mode `auto`" is rewritten from the fallback note into the rules above. "Problems" gains the harness outcomes. The excuses table gains the ones found in testing.
- `SKILL.md`: the overview names both messengers. The role table and the rules for both roles stay.
- `reviewer.md`: unchanged. A reviewer started by the harness gets the same command and does the same work; its closing line "Tell the author session that the review is done." is harmless there.
- `review/docs/install.md`: what `auto` needs. The reviewer's CLI is on the `PATH` of the author's session and logged in, the fork is installed in it, and the author's CLI is allowed to run the harness as a background command.

## Testing

- **Script tests**, in `tests/external-review/`, with a stand-in for `codex` first on the `PATH` that plays one case each: writes a valid review; writes an invalid one; refuses with `skill-mismatch`; exits non-zero; runs past the timeout and leaves a child process in its group, which is ended; starts a detached process that leaves the group and changes a tracked file after the timeout, for which the result carries the warning; changes a tracked file; changes only the staged version of a file that also has an unstaged change; commits its review; commits another file and leaves the review uncommitted; switches to a new branch at the same commit; detaches `HEAD`; writes a valid review, exits 0 and leaves no last message; reports `changes-required` in its last message and writes an approval; writes a review with a response table of its own; writes a review that only quotes the response marker in a code block, which counts as unanswered; the digest in the result is that of the file the run left; writes a complete `approved` review and exits 7; writes a complete review and ends with a `skill-mismatch` line; writes a valid review and runs past the timeout; cannot be found. Further: nothing is started when no round is due, when the mode is `manual` or `off`, and when the reviewer is `claude`; the command passed is the manual one, character for character; model and effort are passed only when set; `timeoutMinutes` is validated; the harness refuses to run as a link.
- **Headless scenarios** for the author's text, in `tests/external-review/scenarios/`, baseline first, as `superpowers:writing-skills` asks: the author starts a round and does not print the block; it does not edit while the run is under way; it takes a review without asking and reports afterwards; it starts the next round by itself; it stops on a timeout, on a refusal, on `changed` and on a run without a review, and does not start again by itself; it does not take a valid, even approving, review after a non-zero exit, a refusal or a timeout; with such a review at the round limit it honors the cap when Alex takes the review, and computes the state anew when he removes it; it offers no ordinary choice when the reviewer committed its review; a new session that finds an unanswered review in an `auto` phase stops and asks; a harness that printed no JSON stops it; after a timeout it does not offer to take the review that was left, warns that something may still run, and waits for Alex's confirmation before it starts again; a switch of the branch or a detached `HEAD` during the wait for extra rounds stops it before any fix and before the response commit; a new session that finds an `auto` phase approved by a response commit it did not make asks once, goes on after a yes, and stops for the history after a no; a review that was replaced by another valid one after the harness's check, or during a wait for extra rounds, is not taken; a last message whose verdict differs from the file's stops it; a delivered review that already holds a response stops it before any fix or append; a review taken after a lost result at the round limit is taken when the file is unchanged after the grant of a round, and not when it was replaced meanwhile; after a fix in delegated work the second implementation round starts at the response commit; with the config in the main worktree only, a change during the run that makes another phase due, or that turns the phase to `manual`, stops it; a new session that finds a round due at a commit it did not make, without a review file, asks before it starts, and a session that made the commit starts by itself, and so does one whose dispatched implementer made it; a valid approval with exit 0 and a last message that reports an interrupted check, or with no last message, is not taken; after a branch switch during the run it does not answer; after an unrelated commit during the run it asks, and keeps the commit when Alex says so; it falls back to manual for a reviewer that cannot be started; a `manual` phase still prints the block.
- **One live run** is the "Done when": a real feature in `/home/alex/projects/alex/external-review-trial` with `"mode": "auto"`, Claude Code as author and Codex as reviewer, through all three phases. The notes go to `review/docs/stage-2-trial.md`, in the form of the stage 1 trial report.

**Done when** all three phases of that run go through without Alex's help until the reviewer approves or a stop applies, Alex has only approved the spec, approved the plan and answered the stops, and the existing tests and scenarios for manual mode still pass.

## Left to the builder

- The names of the script, of its options and of the fields of its result, within what is fixed above (`outcome` and its four values, `reason`, `changed`).
- How the harness shares code with the state script.
- How the reviewer and its child processes are ended at the timeout.
- How the harness tells the round's review file from other changes, and how it compares content.
- The wording of the skill's texts, of the two lines Alex sees per round and of the stop messages.
- The layout of the trial report.

## Carried forward to stage 3

- The harness has one entry per reviewer CLI. `claude -p` becomes the second.
- Whether a Codex author can run a command in the background and be told when it ends decides whether approach 1 carries over or approach 2 is needed there. The throwaway test that the brief asks for before the stage 3 spec covers this too.
