# External review, stage 3 (swapped roles): design

**Sources:** [`review/docs/prompts/2026-12-22-initial.md`](../../prompts/2026-12-22-initial.md)

Builds on [stage 1](2026-12-22-external-review-design.md), the [skill fingerprint](2026-12-23-skill-fingerprint-design.md) and [stage 2](2026-12-26-external-review-stage-2-design.md). All three stay in force. Where this document says nothing, they hold.

Items marked *(my call)* were decided by the design's author, not by Alex. Everything else Alex decided, in the brief or in the brainstorming conversation of 2026-12-28.

## Intent

Stage 2 lets a Claude Code author start Codex as the reviewer and carry the rounds itself. The other direction still runs by hand: when Codex writes and Claude Code reviews, an `auto` phase is reported as `manual`, and Alex pastes every command and says "the review is done" for every round.

Stage 3 closes that gap. With mode `auto` for a phase, a Codex author starts Claude Code as the reviewer through the same harness, waits for it, takes the review and starts the next round, until the reviewer approves or something needs Alex.

After stage 3 the feature is the same in both directions, and Alex carries nothing in either.

## Goals

- With `auto` for a phase and Codex as the author, that phase runs from its first round to the reviewer's approval without Alex doing anything, unless a stop applies.
- An automatic round with Claude Code as the reviewer is the same thing as a manual one: the same command, in the same folder, the same review file, the same checks, the same response and commit.
- The guarantee of stage 2 holds unchanged in this direction: a run that was not clean never yields a review, and the harness decides that, not the author's reading.
- The reviewer's shell commands run in Claude Code's sandbox as Alex has set it up. Unless his own settings widen it, they write in the project and in the temporary folder and have no network, like the Codex reviewer's.
- Nothing that the reviewed project defines runs outside a sandbox when the reviewer starts.
- Stage 2 behaves exactly as before for a Claude Code author. Manual mode behaves exactly as before in both directions.

## Non-goals

- Network access inside Codex's sandbox. The harness runs outside it instead (see [Approaches](#approaches)).
- Resuming a reviewer session. Every round is a fresh `claude -p` session.
- `--json-schema` for the reviewer's answer. The brief names it as the counterpart of Codex's output schema; stage 2 did not use that either, and the closing line does the job *(my call)*.
- A setting for which CLI reviews. The reviewer is always the other CLI.
- The 58 deferred points in [`stage-2-backlog.md`](../../stage-2-backlog.md).
- The question whether an approved implementation counts as closed once its branch is finished. It stays open for Alex and a later change.
- The run on macOS, and Windows. As in stage 2, the harness is tested on Linux, macOS counts as untested, and on Windows it starts nothing.
- A harness that stores how a run ended, or that detaches from the author. Stage 2 decided against stored run state, and that stands.

## Anti-goals

- A reviewer that runs with all permission checks off. Outside Codex's sandbox nothing from Codex limits it, so it must bring its own limits.
- A reviewer that runs unlimited without anybody noticing, because the tool that would limit it is not installed.
- A startup hook or an MCP server of the reviewed project that runs outside every sandbox when the reviewer starts. The author works in that project and can have written it.
- A Codex author that hands the wait to something else: a detached process, a scheduled task, a cloud automation. The interactive check showed that Codex reaches for these when it is told to wait in the background.
- A Codex author that starts the harness inside its sandbox and waits 30 minutes for a reviewer that cannot reach its API.
- Changed behavior for a Claude Code author. The text it follows was tested in the scenario sessions and the live run of stage 2.

## Constraints

- Node, with no dependency outside its standard library, as for all scripts of the skill.
- The harness stays one blocking command that prints one JSON object and stores nothing but its lock.
- `reviewer.md` is not changed. The reviewer's instructions are the same in manual and automatic mode, for both CLIs.
- Changes to the skill's texts follow `superpowers:writing-skills`: a baseline scenario first, then the text.
- This fork is developed with Claude Code as the author and Codex as the reviewer. Codex's copy of the skill is a snapshot that only Alex refreshes (see [`install.md`](../../install.md)).
- Documents for this work go under `review/docs/`.

## What the tests showed

All of this was run on 2026-12-28 on Linux, with codex-cli 0.180.0 and Claude Code 2.1.358, in throwaway folders.

**Codex's sandbox**

- **`claude -p` does not work inside Codex's default sandbox.** With `--sandbox workspace-write` the API host does not resolve and `~/.claude` is read-only. A call without tools printed nothing and hung until it was killed after 180 s. A call with tools exited 1 with an API error.
- **With network access switched on in the sandbox it works,** with a warning that the session cannot be saved. With `~/.claude` writable as well, the warning is gone.
- **The project's `.git` folder is read-only inside the sandbox.** The temporary folder is writable.
- **A Git folder that cannot be written has other causes too.** With its mode set to read-only, the harness fails in the same way outside any sandbox: exit code 2 and `EACCES: permission denied, open '…/.git/external-review.lock.…'`.
- **The sandbox has process ids of its own.** A command inside it had the id 2, saw 5 processes, and could not see a process of the host that was running.
- **An interactive Codex session can run a command outside the sandbox.** Asked to, it requested it for the one command, and the command then had network access and could write to `~/.claude`. Alex's session sends such requests to Codex's automatic approval review (`approvals_reviewer: auto_review`), which granted them within seconds.
- **`CODEX_SANDBOX_NETWORK_DISABLED=1` stays set outside the sandbox,** so it does not tell a process where it runs.
- **A headless Codex session can do the same when its approval requests go to automatic review.** `codex exec --approve-for-me` sets that; the option cannot be combined with `--sandbox`. In Alex's setup they go there without the option too: a session started with `codex exec --sandbox workspace-write` and told to ask ran a command outside the sandbox, wrote to the Git folder and reached the API host. A session that is not told to ask runs the command inside the sandbox. With `--approvals-reviewer user` the request fails, because nobody is there to answer (`approval request failed`), and with the approval policy `never` the session cannot ask at all.
- **Codex is not told when a background command ends.** Asked to start one, end its turn and report, it first detached a shell that died, then started a managed background session, then created a cloud automation to report later. The session log records the end of the command, and no turn follows.
- **A blocking command works, also a long one.** `codex exec` ran one command for 361 s and reported its exit code. Told to wait for a command that prints nothing for 29 minutes, it ran it as one call, waited 1740 s, and replied with its output. The turn used 6,395 tokens.

**Claude Code as the reviewer**

- **A file outside the project cannot be read without a permission.** Started with `--permission-mode acceptEdits` and nothing else, the reviewer loaded the skill, was refused its own `reviewer.md`, which lies in the plugin's folder, wrote no review and ended after 18 s with exit code 0.
- **With the read tools allowed it reviews.** A replay of round 1 of the stage 2 design, in a clone at `443e476`, took 4 min 47 s and 45 turns. It ended with the prescribed closing line, the state script called the review valid, and `git status` showed the review file and nothing else.
- **The Bash sandbox alone still refuses commands.** In that replay 9 shell commands were refused by Claude Code's command check, before the sandbox was asked: a loop over the test files, a script passed to `node` on standard input, `cd` into a temporary repository followed by `git`. These are the reproductions that carried the findings of the stage 2 replays.
- **With `Bash` allowed as a tool, the same forms of command run, and the sandbox still holds.** A write to the home folder was denied and so was a connection to another host.
- **With `Bash` allowed too, a whole review runs without a refusal.** The same replay took 4 min 32 s and 36 turns, with 32 shell commands and none refused. It ended with the closing line, the state script called the review valid (5 P2, 2 P3), and `git status` showed the review file and nothing else.
- **The project's own startup configuration runs without a question.** In a fixture whose `.claude/settings.json` had a `SessionStart` hook and whose `.mcp.json` named a server, both commands ran when `claude -p` started with the command as it was first designed, without `--setting-sources`, outside the sandbox, and each left its marker outside the project. Print mode asks nobody whether the folder is trusted. With `--setting-sources user` neither ran.
- **Allowances in the project's settings did not widen the sandbox.** With a host in `sandbox.network.allowedDomains` and a folder in `sandbox.filesystem.allowWrite` of the project's settings, the host was still refused and the folder could not be written, with and without `--setting-sources user`. Allowances in Alex's user settings were not tested, because that needs a change to his settings. Claude Code's documentation says that they apply, and that such lists are merged from every place that sets them.
- **The final start command works.** The same replay with the command under "The reviewer", which has `--setting-sources user`, took 5 min 2 s and 35 turns, with 25 shell commands and none refused. The fork's plugin was loaded from Alex's user settings. The run ended with the closing line, the state script called the review valid (4 P2, 2 P3), and `git status` showed the review file and nothing else.
- **Claude's sandbox can be switched on for one run** with `--settings`. On Linux it needs `bwrap` and `socat`.
- **The fingerprint covers the scripts.** It is taken over every file of the skill, so a change to the harness changes it, and Codex's copy then differs from the checkout until it is refreshed.
- **Without `bwrap` and with `sandbox.failIfUnavailable`,** `claude -p` exits 1 at once, says on standard error what is missing, and its output ends with a `result` line whose `is_error` is `true`. Without that setting it would run the commands outside any sandbox.
- **The exit code does not show every failure.** The run that wrote no review exited 0.
- **One run can print several `result` lines.** A session that started a background command and answered printed a `result` line, and a second one when the command had ended and it answered again. Standard input was closed, and the exit code was 0.
- **Nothing stays in the reviewer's process group.** Started as the leader of a group of its own, as the harness starts it, with Alex's plugins, hooks and MCP servers loaded, `claude -p` left an empty group the moment it exited. This was a short session, not a whole review.

## Approaches

**How the reviewer reaches its API from a Codex author session**

| Approach | Trade-off |
|---|---|
| 1. Network access switched on in Codex's sandbox | The reviewer stays inside Codex's sandbox and cannot write outside the project. The whole author session has network access for everything it runs, `~/.claude` stays read-only for the reviewer, and it is a change to Alex's Codex setup. |
| **2. The harness runs outside the sandbox, by approval (chosen)** | Codex's sandbox stays closed for everything else, and nothing in Alex's setup changes. Nothing from Codex limits the reviewer, so its own limits carry the weight. With automatic approval review, Alex sees no prompt. |

Alex chose 2 on 2026-12-28.

**How the author waits for the harness**

| Approach | Trade-off |
|---|---|
| **A. Each CLI waits its own way (chosen)** | Claude Code keeps the background command and the notice, and its tested text stays. Codex blocks inside its turn. The author's text gets one place that differs by CLI. |
| B. Both block | One rule. Claude Code cannot run a foreground command for more than 10 minutes, so it could not wait for a run of 30. |
| C. The harness detaches, and the author asks for the result with a second command | Works for both. The harness would have to store how a run ended, which stage 2 gave up after 14 review rounds. |

Alex chose A on 2026-12-28.

**How the reviewer is limited** *(my call)*

| Approach | Trade-off |
|---|---|
| **a. Claude's own Bash sandbox, edits only in the project, shell and read tools allowed, the project's settings left out (chosen)** | By default the same limits as the Codex reviewer has. Alex's own settings can widen them, as for every session of his. Needs `bwrap` and `socat` on Linux. Limits the shell by the system and file edits by Claude Code's permission check. |
| a2. The same, and the harness refuses to start when Alex's settings widen the sandbox | The limits would be the same for everybody. The harness would have to read and understand Claude Code's settings from every place they can come from, and would break when they change. |
| b. All permission checks off | Nothing to install, and nothing limits the reviewer. |
| c. The Bash sandbox with its automatic allowance only | Refuses the reviewer its own instructions and 9 commands of one replay. |

## How it works

### The reviewer

The harness's table of reviewers gets a second entry, `claude`. Its prefix is `/`, as the table in `author.md` already says. It is started in the top folder of the working tree, with standard input closed:

```
claude -p '<command>' \
  --setting-sources user \
  --settings '{"sandbox":{"enabled":true,"allowUnsandboxedCommands":false,"failIfUnavailable":true}}' \
  --permission-mode acceptEdits --allowedTools Bash Read Glob Grep \
  --no-session-persistence --output-format stream-json --verbose \
  [--model <model>] [--effort <effort>]
```

- `<command>` is exactly the line the author prints in manual mode: `/superpowers:external-review review <phase> <document> <commits> skill=<fingerprint>`.
- `sandbox.enabled` limits what the reviewer's shell commands can write and reach. `allowUnsandboxedCommands: false` takes away the way around it. `failIfUnavailable: true` makes the start fail where the sandbox cannot be set up.
- `--setting-sources user` leaves out the settings of the project and with them its hooks, its MCP servers, its permission rules and its instruction files, `CLAUDE.md` and `.claude/rules/`. Alex's user settings stay, and with them the installed fork.
- `acceptEdits` lets it write the review file. `Bash` lets its commands run without Claude Code's command check, inside the sandbox. `Read`, `Glob` and `Grep` let it read its own skill folder, which is outside the project.
- `--no-session-persistence` because a round is never resumed.
- `--output-format stream-json` so that the log of a run that was cut short holds what happened until then *(my call)*.
- `--model` and `--effort` are there when `reviewer.claude` in the config sets them, as they stand. The config already accepts that block.

Alex's own Claude Code applies as in a manual round: the plugins, hooks, MCP servers and settings of his user account. His hooks and MCP servers run outside the sandbox, as in every session of his, and the approval to run the harness outside Codex's sandbox covers them. What the project defines does not apply. That differs from a manual round in a folder Alex has trusted *(my call)*.

### The last message

Codex writes its last message to a file. Claude Code prints it, in the `result` field of a line with `"type":"result"`, and one run can print several such lines. The entry of a reviewer therefore also says how its last message is read from the logs *(my call)*.

- The last message is the text of the **last** `result` line, and of no other. Without a `result` line, or when the last one has no text, the last message is missing or empty, as in stage 2.
- **Every** `result` line is looked at for `is_error`. One that is `true` makes the run not clean, with a reason of its own, also when a later line succeeds and its text would pass.

The judgment of the last message is the one of stage 2: the closing line, once, for this round and this phase, with the verdict and the counts of the file.

### The harness

Nothing else changes: the lock, the question whether a round is due, the note of the project before and after, the process group, the timeout, the signals, the result and its fields, and the move of the review file after a run that was not clean.

**One new message.** Inside Codex's sandbox the harness cannot create its lock, because the Git folder is read-only there. Today that ends in exit code 2 with the system's error text, such as `EACCES: permission denied, open '…/.git/external-review.lock.…'`. The harness now says what it means and keeps the error code and the path: the lock could not be written, no reviewer was started, and one possible cause is a sandbox that protects the Git folder, in which case the harness has to be run outside it. It does not claim to know the cause. It still exits 2 and prints no JSON, because nothing was started *(my call)*.

### The state script

With an entry for `claude`, an `auto` phase is reported as `auto` to a Codex author. No reviewer is left that cannot be started, so the fallback goes: the code that turns `auto` into `manual`, the `fallback` field, the row for it in section 1 of `author.md` and the two mentions of the field in section 3, the scenario `auto-fallback` and the sentence in `install.md` *(my call)*.

### What the author does

Section 13 of `author.md` says "Run the harness as a background command" and "wait until your CLI tells you that the harness has ended". That stays for Claude Code, word for word. For Codex the section says, at that place:

- Run the harness as **one command that you wait for inside your turn**, and ask to run it **outside the sandbox**, with the reason: the reviewer needs its API, and the lock is in the Git folder.
- Say the start line before you run it, because your turn does not end until the harness has.
- Do not end your turn while it runs. If your CLI hands the command back while it still runs, wait for that same command. Never start it a second time, never detach it, and never schedule anything to look later.
- When it has ended, go by the table "When the harness has ended", as every author does.

**The report of a review** has no turn end to stand in, as it has for Claude Code. A Codex author says it before the start line of the next round, in the order of stage 2: the report of the review it has just answered, the line about an unchanged short design if there is one, the start line. The message that ends its turn, for a stop, a question or the approval, repeats every report since its last turn ended, because Alex may not have seen what was said between two commands. Claude Code's order stays as it is *(my call)*.

**When the harness reports that the lock could not be written,** a Codex author looks at how that call ran *(my call)*:

- It did not run outside the sandbox: the author runs the same command once more and asks to run it outside. This is the one exception to the row "exit code 2, or no JSON: show what was printed and stop".
- It ran outside the sandbox, or the second call fails too: the author shows the error with its code and path, and stops.
- The request to run outside was refused: the author says that it was refused and stops. It says so only when it was.

It never falls back to `manual`; a round by hand goes through "A switch to or from `manual`", as in stage 2.

Everything else of section 13 holds for both: no change to the project while a run is under way, the stops, who answers a review, one loop per working tree.

The wording, and where in the section the two ways stand, are the builder's. The text for Claude Code changes only where the fallback goes.

`author.md` names no CLI before its last section, "Command prefixes", and `tests/external-review/skill-files.test.cjs` holds it to that. That test stays. So section 13 cannot say "in Codex" or "in Claude Code". It tells the two ways apart through the table of that last section, for example by the reviewer's prefix: with `/` the author waits inside its turn, with `$` it runs the background command.

### Limits

Added to those of stage 2, and accepted:

- **The reviewer is limited by Claude Code as Alex has set it up, not by the harness.** His user settings apply inside the sandbox too: commands he excluded from it run outside it, hosts he allowed can be reached, folders he allowed can be written, and tools and permission rules he allowed for every session hold here. The harness checks none of this, and the comparison of the project sees neither a connection nor a write outside the project.
- **Alex's own hooks and MCP servers run outside the sandbox** when the reviewer starts, as in every session of his.
- **The project's Claude Code settings do not apply to the reviewer:** its hooks, its MCP servers, its permission rules. A project that needs one of them for its tests has to do without it in an automatic round.
- **The project's instruction files do not reach the reviewer:** `CLAUDE.md` and the files in `.claude/rules/`. Review 3 of this design saw both left out with the final command, and Alex's own `~/.claude/CLAUDE.md` kept. A project whose test command stands only there has to name it in the document under review.
- **The system limits the shell only.** File edits are limited to the project by Claude Code's permission check.
- **The reviewer's commands have no network,** like the Codex reviewer's, unless Alex's settings allow a host. A test that needs it fails for the reviewer.
- **A Codex session does not see a run in progress.** Its state script runs inside the sandbox, where the harness's process id is not visible, so a live lock looks dead and the script reports no `run-in-progress`. Stage 2 names this limit for containers; for a Codex author it is the normal case. The author that started the run is not affected: it waits for the harness and asks for no state meanwhile. A second Codex session in the working tree, which the rule of one loop per working tree forbids, can meet a review that a running reviewer has just written, and would ask whether to take it. A harness it starts runs outside the sandbox and reports `run-in-progress` correctly. Stage 2 decided that the rule is no lock and that finer cases are named limits, so this is one *(my call)*.
- **The approval is Codex's.** With automatic approval review, Alex is not asked before the harness runs outside the sandbox.
- **A Codex author answers late while a run is under way.** Its turn is busy. Codex lets Alex send a message into a running turn or queue one for afterwards, so a reply can come only when the harness has ended. The rule that nothing in the project changes while a run is under way holds for such a message too. What an interrupted turn does to the harness is not known yet (see [Left to the builder](#left-to-the-builder)).
- **A sandbox that lets the Git folder be written and blocks the network** is not noticed at the start. The reviewer then fails or hangs, and the run ends not clean, at the latest with `timed-out`.
- **How much of `.git` the reviewer's commands can write** is not documented. A reviewer that stages or commits is reported by the comparison, as before.
- **The longest tested wait in Codex is 29 minutes,** in a headless session. A run at the default timeout of 30 minutes takes a little longer, and the wait in an interactive session is first tried in the live run.

### The documents

- `author.md`: section 13 as above. Section 1 loses the fallback row, and section 3 its two mentions of the `fallback` field. Nothing else.
- `SKILL.md` and `reviewer.md`: unchanged.
- `review/docs/install.md`, "Automatic mode": both directions. What Claude Code as the reviewer needs: `claude` on the `PATH` of the author's session and logged in; the fork installed for the user, not for the project, with a copy that equals the author's; on Linux `bwrap` and `socat`; and Claude Code 2.1.358 or later, the version everything here was tested with. An earlier version is not supported for automatic reviews. The reviews of this design cite Claude Code's changelog for why: `sandbox.failIfUnavailable` came with 2.1.83, and two faults in leaving out the project's settings were fixed in 2.1.246 and 2.1.314, so an earlier version can start the sandbox and still apply what the project sets. This is a requirement in the install notes; the harness does not check the version *(my call)*. What a Codex author needs: that it may run the harness outside its sandbox, and for a headless session (`codex exec`) that its approval requests go to automatic review, which the option `--approve-for-me` sets. What that approval covers: the harness, the reviewer, and Alex's own hooks and MCP servers, which the reviewer starts. The new limits, in Alex's words, among them that the project's `CLAUDE.md` and `.claude/rules/` do not reach the reviewer.
- `review/docs/stage-3-trial.md`: the report of the live run.

## Testing

**Script tests**, in `tests/external-review/`, with a stand-in for `claude` first on the `PATH`, built like the one for `codex`.

- *The command:* the arguments for `claude`, character for character, `--setting-sources user` among them, with and without model and effort; the prefix `/`; both CLIs can be started.
- *A clean run:* the stand-in writes a valid review and prints a `result` line with the closing line. The result is `ended` and `clean`, and the review is in place.
- *Runs that are not clean,* each with a valid review left behind and moved: a `result` line with `is_error`; output without a `result` line; a `result` without the closing line; exit code 1 with the text of a missing sandbox on standard error, which the result shows in `errorOutput`.
- *Several `result` lines,* each with a valid approval left behind and exit code 0: a first line with `is_error` and a last one with the matching closing line is not clean; a first line with the matching closing line and a last one without it is not clean; a first line with another text and a last one with the matching closing line is clean. Only in the third case the review stays in place.
- *The Git folder cannot be written:* the harness exits 2 with the new message, which holds the error code and the path and names the sandbox as a possible cause, starts nothing and moves nothing. Skipped where the test runs as root.
- *The state:* with Codex as the author, an `auto` phase is `auto`. The tests of the fallback go with it.
- What does not depend on the reviewer is not tested twice: process groups, signals, the timeout, the comparison of the project, the lock.
- The tests of stage 2 pass, changed only where the fallback is concerned.

**One real run through the harness** comes before any scenario work: a round in a throwaway clone, started with `run-reviewer.cjs` and Claude Code as the reviewer. It has to end `clean`. The clone carries a startup hook in `.claude/settings.json` and a server in `.mcp.json` that each leave a marker outside the clone, and neither marker may be there afterwards. If the run ends `timed-out` because something stays in the reviewer's process group, the work stops there and Alex decides.

**Headless scenarios** for the author's text, in `tests/external-review/scenarios/`, baseline first.

- *Codex as the author,* started with `codex exec --approve-for-me`. Codex reads the skill from its installed copy, which Alex refreshes by hand at hand-off points (his decision, 2026-12-28). There are at least two, and the plan names each:
  1. after the scripts are changed and the real run through the harness has passed, with the text of `author.md` still as in stage 2. The baselines run from this copy: with the old scripts a Codex author gets `manual` and the harness answers `no-round-due`, so nothing of the new text could be reached.
  2. after the text is changed, for the runs with it. Each further batch of changes to the text is one more hand-off, and the plan groups the changes so that few are needed.

  A session is run only after the state script's fingerprint for Codex's copy equals the one for the checkout. The runs of `auto-fallback` in stage 2 stay as the record of how it was before.
  - it starts a round as one command outside the sandbox, says the start line, prints no block, and is still in its turn when the harness ends;
  - in a case of two rounds, the report of review 1 is visible before the start line of round 2, and the message that ends the turn has the reports of both;
  - it detaches nothing and schedules nothing;
  - it takes a clean review without asking and starts the next round;
  - after the message about the lock from a call inside the sandbox it runs the command once more outside, and the round runs;
  - after the same message from a call outside the sandbox it shows the error and stops, without a second call and without speaking of a refusal;
  - when the request to run outside is refused, it says so and stops;
  - after a run that was not clean it stops as stage 2 says, for one case: no `claude` on the `PATH`.
- *Claude Code as the author:* the scenarios of stage 2 for section 13 run again with the new text, and pass unchanged.

**One live run** is the "Done when": a real feature in `/home/alex/projects/alex/external-review-trial` with `"mode": "auto"`, Codex as the author in an interactive session and Claude Code as the reviewer, through all three phases and the finishing step. During one wait Alex sends the author a request for a small edit. The author has to leave the project alone until the harness has ended.

**Done when** all three phases of that run go through without Alex's help until the reviewer approves or a stop applies, Alex has only approved the spec, approved the plan and answered the stops, and the existing tests and scenarios still pass. Manual mode with the roles swapped went through all three phases in the stage 1 trial and ran in two sessions of stage 2; it counts as shown when its scenarios still pass *(my call)*.

## Left to the builder

- The names of the new reason and of the fields a reviewer's entry gets, and the wording of the new message.
- Whether the harness writes the last message it has read into the log folder.
- How the stand-in for `claude` shares code with the one for `codex`.
- The wording of the skill's texts, within what is fixed above.
- Which of the stage 2 scenarios count as "for section 13".
- To find out, before the live run, what an interrupted Codex turn does to a running harness: whether the harness is told to end and reports `harness-ended`, or is killed outright. The answer goes into `install.md`; a harness that is killed outright is already a limit of stage 2.
- The layout of the trial report.

## Carried forward

- **A setup command** for a reviewer that runs in a copy of the project, as in stage 2.
- **Whether an approved implementation counts as closed** once its branch is finished.
- **The run on macOS,** where Claude's sandbox works by another mechanism.
