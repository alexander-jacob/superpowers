# External review: skill fingerprint and the swapped-role trial (short design)

Two things that stage 1 left open, closed before stage 2 builds on them.

## Intent

In an external review the author and the reviewer run in different CLIs, and each CLI has its own installed copy of the `external-review` skill. Claude Code reads the fork from the checkout. Codex works from a snapshot that does not follow new commits. During stage 1 the snapshot was refreshed by hand after every fix, and nothing in the feature would have noticed a forgotten refresh: the reviewer would have checked a review with outdated scripts and instructions, and its verdict would have counted.

Stage 2 will start the reviewer without Alex in between, so this has to be caught by the feature itself.

Separately, stage 1 was tried in one direction only: Claude Code as author, Codex as reviewer. The skill text claims to be neutral about which CLI has which role. That claim has never been run.

## Goals

- A reviewer whose copy of the skill differs from the author's writes no review and says so.
- Alex learns what to do about it in one message, whichever CLI holds the stale copy and whichever role it has, and no round is used up.
- A command that was only cut short or mistyped is not taken for a difference between the copies.
- A session that goes on after its copy was replaced, as author or as reviewer, works by the new instructions and not by the ones it read before.
- The check needs no knowledge of where a CLI keeps its plugins, and works the same in both directions and in stage 2.
- One feature goes through all three phases with Codex as author and Claude Code as reviewer.

## Non-goals

- Refreshing a CLI's copy automatically. Alex decided: detect and stop.
- Protecting a review that is under way against a change of the *author's* copy. The check compares the reviewer's copy with the author's at the moment the command is printed, and its guarantee ends there. If the author's copy changes after that, for example by a commit to the skill in a checkout that the author's CLI reads in place, the reviewer still matches the printed value, and the review it writes counts like any other. The author then rereads its instructions and answers the review by the new ones; the review itself was written by the old ones. Closing this needs the fingerprint in the review file, which changes the file format of stage 1 (see "Noticed, not part of this change") *(my call; the reviewer of round 7 named both ways)*.
- Detecting which of the two copies is the older one. The way out therefore never assumes that it is the reviewer's.
- Protecting against a reviewer copy from before this change. It does not know the check and cannot refuse.
- Protecting against an entry script that is itself old code. Every check here is made by `scripts/state.cjs` and `scripts/check-review.cjs` as they are started. If one of the two, or the `scripts` folder as a whole, is a link to an older version, that version runs, with its checks and without the newer ones: a version from before the rule on links does not refuse the link, and reports the fingerprint its own code computes. Nothing in the copy can notice that. The install guide says so.
- Checking the rest of the plugin. Only the `external-review` skill folder is compared; the pointers in the three upstream skills are read by the author alone.

## Anti-goal

A check that reports "could not check" and lets the review go on.

## Approaches

| Approach | Trade-off |
|---|---|
| A. The author looks into the reviewer CLI's install folder and compares the files before it prints a command | The stop comes before Alex pastes anything. It depends on where each CLI keeps its plugins: the path holds the marketplace name and the version, differs between the CLIs and can change with any CLI update. When the copy is not found, the author can only say that it could not check. |
| B. The printed command carries a fingerprint of the author's copy, and the reviewer compares it with its own | No install path is needed, both directions work alike, and stage 2 can pass the same argument. The stop comes one paste later, and the command format of the stage 1 design changes. |
| C. Both | Twice the work to save one paste in the cases where A finds the folder. |

Alex chose B. A fails silently in exactly the situation it is for: a setup that looks different from today's.

## What gets built

### The fingerprint

- A hash over every file in the skill's own folder (`skills/external-review/`, the folder that holds `SKILL.md`), as the files are on disk: each file's path relative to that folder and its bytes, in a fixed order. Shown as 12 lowercase hex characters.
- Each side computes it over the copy its own scripts run from. The scripts find that folder from their own location, never from the working directory.
- The scripts run only from that folder, as plain files. Anything below `scripts/` that is a symbolic link, a file or a folder, is refused before a turn is granted or a review is validated: both scripts end with exit code 2 and no JSON. Which line they print depends on the link. A link that leads to a file or folder, wherever that is: one line that starts with `the skill folder cannot be used:` and names the link and its target. A link that leads nowhere: the line for a copy that cannot be read, `the skill folder cannot be read:` with the path, as for any other entry of the folder that cannot be read. This holds whenever Node starts an entry script that has the check (see Non-goals for one that has not). An entry script that cannot be started at all, for example `scripts/state.cjs` as a link that leads nowhere, prints nothing of its own: Node ends with its own error and another exit code. The reviewer then writes no review and passes on what Node printed, word for word, and the author treats it as any other error. The reason is that a linked script imports from beside its target, which need not be the files the fingerprint covers. The skill folder as a whole may be a link, and so may the texts of the skill (`*.md`), which are hashed by their content. For the author the two lines lead to different rows in the section on reviewer errors. `cannot be read`, the link that leads nowhere, is the unreadable copy: the author shows the path, says that the copy has to be restored, and waits. `cannot be used`, the link that leads somewhere, is any other error: the author shows the message, says that the cause lies on the reviewer's side, and waits. So does what Node printed for a script it could not start.
- This is a rule about installations: a copy that links single script files, also to identical files, does not run. It was added in the implementation review, after three rounds in which one link layout after another let a reviewer run code that its fingerprint did not cover. The install guide says to link or copy the skill folder as a whole.
- A process that keeps the scripts loaded (a caller of the state module in the same process, as the tests are) is refused once the scripts on disk differ from what they were when it loaded the state module, and told to start a new process. A module of the skill that such a process loaded before the state module is outside this: the comparison starts with the state module. The commands of both roles start a new process every time, and only they are part of the workflow.
- An uncommitted edit to the skill in the author's checkout changes the author's fingerprint. That is intended: the reviewer cannot have that edit.

### The command

The author's state output gains the fingerprint, and the printed command ends with it:

```
$superpowers:external-review review plan docs/superpowers/plans/2026-12-22-foo.md bc09e51 skill=3f9a2c1b04de
$superpowers:external-review review implementation docs/superpowers/plans/2026-12-22-foo.md 0ff1650..bc09e51 skill=3f9a2c1b04de
```

The reviewer passes it to its state script. The script reports a new problem, `skill-mismatch`, when the value differs from its own fingerprint, and also when the command names none or the value is not 12 hex characters. An old or hand-typed command therefore cannot pass the check.

`skill-mismatch` is checked before everything that depends on the reviewer's own rules: before the turn, the round and the review file. A reviewer with this problem writes nothing and reports one line. The line always starts with the reviewer's own fingerprint and then says what the command gave, in one of three forms:

```
skill-mismatch: this CLI runs external-review 81c2d07e55aa, the command expects 3f9a2c1b04de.
skill-mismatch: this CLI runs external-review 81c2d07e55aa, the command names no fingerprint.
skill-mismatch: this CLI runs external-review 81c2d07e55aa, the command names "3f9a2c", which is not a fingerprint.
```

### The author's own copy can change under it

The author holds the instructions it read when the session began. Its copy of the skill can be replaced while the session runs: by a refresh, or by a commit in a checkout that the CLI reads in place. The scripts then already run the new version while the author still follows the old text.

So the author remembers the fingerprint of the first state run after it read its instructions. On every later state run, whatever it was run for, it compares. When the fingerprint has changed, it reads `SKILL.md` and `author.md` again from its copy before it acts on the result of that run, and remembers the new value. This rule stands in section 1 of `author.md`, where every state run starts, and not only in the handling of `skill-mismatch`.

### The reviewer's copy can change under it too

*(Added after the trial, see "Found by the trial".)* The fingerprint is taken from the files on disk, not from what a session has read. A reviewer session that refused, and gets the next command after its copy was refreshed, passes the check with the new files while it still holds the old `reviewer.md`.

Two rules close this:

- The reviewer reads `reviewer.md` again, completely, for every command it gets, also when it has read the file earlier in the session. `reviewer.md` says so at its top, before the request is checked. A review is short-lived work, so the reviewer needs no memory of fingerprints: it rereads every time.
- A reviewer whose copy was refreshed gets a new session. The author cannot know that a refresh took place: in the trial Alex refreshed and said only "done", and when the reviewer's copy was the stale one, nothing in the author's state changes by that. So the condition stands in every block the author prints, for a first request as for any retry, as one line after the recommendation: "If you refreshed the reviewer's copy, run this in a new reviewer session." When the author knows of a difference between the copies, because it was told `skill-mismatch` and the values differ, it says so without the "if": the command has to be run in a new reviewer session and not in the one that refused.

The first rule holds only from the version that carries it. A reviewer session that still holds a `reviewer.md` from before it is not reached; the second rule is for that case.

### What the author does with it

When Alex brings `skill-mismatch` back, the author runs its state script again. The rule above applies to this run first: if Alex has refreshed the author's CLI before bringing the refusal back, the fingerprint has changed, and the author reads its instructions again before anything else. Then it compares the fingerprint of this run with the reviewer's own value from the line. When Alex says that there was a mismatch and does not give the line, the author asks for it: without the reviewer's value there is nothing to compare. The comparison decides one thing only: whether to advise a refresh. It does not depend on what the command gave.

**Printing the command again is asking for a round** like any other, and follows the same rules (`author.md`, "Ask for a Round"). Every state run named here is read as usual: the author goes on only when `turn` is `reviewer`, `phase` is the phase it asked about, and `problems` allows it. `problems` allows it in two cases:

- it is empty;
- its only entry is `review-invalid` or `review-stale`, and `review.replaceable` is `true`. A review file that failed is then still waiting to be replaced, and printing the command for the same round at the current `HEAD` is what `author.md` prescribes for it. A refusal for the fingerprint must not block that way out.

In every other case, also when `cap-reached` stands next to one of these two, the author does what the output calls for, such as asking for a grant, and prints no command. Things can have changed while the refusal was on its way: the config, the documents, the branch.

**The two values are equal.** The copies agree. The command was cut short or mistyped, or the difference is already gone. The author says so in one line, advises no refresh, and, if the state permits it, prints the complete command for the same round again.

**The two values differ.** The two CLIs run different versions of the skill. The author does not know which copy is behind, and does not guess. It:

1. shows both values and says that both CLIs have to run the version of the skill that is meant to be used, which for the fork is the checkout's;
2. says how each CLI is brought to it, whichever role it has: Codex works from a snapshot and is refreshed by removing the plugin and adding it again; Claude Code reads the checkout in place and needs a new session. It names these as what Alex does. It runs no command that installs, removes or updates a plugin, also when the stale copy is its own;
3. waits. When Alex says it is done, it runs the state script again from the installed copy. If its own fingerprint has changed, its own copy was the stale one, and by the rule above it reads its instructions again before it does anything else;
4. prints the command for the same round with the fingerprint of that last run, if the state of that run permits it, and asks for a new reviewer session (see above).

In both cases no round is used up and nothing is committed.

**The reviewer reports an error and no code.** The reviewer's state script can also end with an error and exit code 2. There are several kinds, and the same answer does not help for all:

- *The request or the folder is wrong:* the command was cut off inside the range, or was run outside the project. The author runs its state script and, if the state permits it, prints the complete command again, with the folder.
- *The reviewer's copy of the skill cannot be read:* the script fails while it lists, inspects or reads an entry of its skill folder, for example a link that leads nowhere, so no fingerprint can be computed. (A file that is simply absent is not this case: the folder can still be read, the fingerprint differs, and the reviewer reports `skill-mismatch`. The exception is the handful of script modules the check itself needs to start: without one of them the script cannot compare anything, and reports that module's path with this same message.) Printing the command again leads to the same error. So that the two can be told apart, the script's message for this case starts with `the skill folder cannot be read:` and names the path. The author shows the path, says that the reviewer's CLI needs a readable copy of the skill (for how, it points to the same place as for a refresh), runs no plugin command, prints no command and waits. When Alex says it is restored, it goes on as after a refresh.

- *Anything else:* an error that speaks neither of the request's own parts (phase, document, commits, an option, the folder) nor starts with `the skill folder cannot be read:`, for example because the reviewer's environment lacks a program. The author prints nothing again by itself. It shows the message, says that the cause lies on the reviewer's side and has to be settled there, and waits.

When Alex reports an error without its text, the author asks for the exact text before it does any of this. The table of refusals in `author.md` gets one row for each kind.

This covers the swapped direction: Codex is the author with a stale snapshot, Claude Code reviews with the newer checkout. Restarting Claude Code changes nothing there. Alex refreshes Codex, the author's fingerprint changes, the author reads its instructions again, and the reprinted command passes.

### The stage 1 design

`2026-12-22-external-review-design.md` defines the command format and the list of problem codes, and stays as it is except for one added line below its title that points to this document for the `skill=` argument and `skill-mismatch`.

The addition is a wording-only change and gets a `keeps` record for every stage 1 phase that the state script reports as approved immediately before the edit. Today these are the spec and the plan. The stage 1 implementation is not among them: its approval covers every file of the repository except its own review files, so the first commit of this feature already made the script report `unrecorded-change` for it, and a `keeps` record cannot move an approval past changes to other files. The pointer leaves that status as it is. After the edit, the builder checks that the stage 1 spec and plan are still reported as approved.

What the stage 1 implementation's status means once later work lands in the same repository is not settled here; see "Noticed, not part of this change".

### The install guide

`review/docs/install.md` says that the reviewer now refuses when the copies differ, next to the refresh commands it already has. It also names the limit: a commit to the skill while a review is under way is not noticed by the reviewer, and that review counts; whoever works on the skill itself waits with such a commit until the round is answered, or has the round repeated. The guide says how, for this case where only the author's copy changed after the command was printed: when a valid review is already there, the reviewer does not write another one for the round (`author-turn`); the author answers it and reopens the phase for a further round, which counts against the phase's rounds. A refusal before any file was written is retried in the same round.

### The swapped-role trial

After the fingerprint is built and both CLIs run it: a second feature in the trial project `/home/alex/projects/alex/external-review-trial`, with Codex as author and Claude Code as reviewer, through all three phases.

Once during the trial the *author's* copy is deliberately left behind: a commit that changes a file in the skill folder is made in the checkout while Codex keeps its snapshot. This is the direction that restarting the reviewer cannot repair. The trial has to show `skill-mismatch`, the refresh of Codex by Alex, the author reading its instructions again, and the same round going through.

The result goes into `review/docs/stage-1-trial.md` as a second section, in the same form as the first: what was printed, what Alex had to type, the verdicts, every deviation. The row "Codex as author and Claude Code as reviewer" leaves the "Open" table.

## Tests

- The fingerprint: the same folder gives the same value; a changed byte, a renamed file and an added file each give another one; the order in which the file system lists files does not matter.
- The state script: the author's output holds the fingerprint; a reviewer request with the right value has no `skill-mismatch`; a wrong value, a missing one and a malformed one each have it; with `skill-mismatch` the reviewer gets no turn and no review file path.
- The skill text: `author.md` and `reviewer.md` name the argument and the code as the scripts do (the existing test that compares the code lists covers the new code).
- Two installed copies: two identical copies of the skill folder in different directories, both run on one temporary project. The first copy's author fingerprint, passed to the second copy's reviewer, gives the reviewer the turn; an absolute path in the hash would fail here. Then only the second copy's `reviewer.md` is changed and the same request repeated: `skill-mismatch`, no turn and no review file path; a hash taken from the project folder would fail here.
- The state script, the three forms: a wrong value, a missing one and a malformed one each give their own message, each starting with the reviewer's own fingerprint.
- Scenarios, as headless sessions like the existing ones:
  - a reviewer given a command with a wrong fingerprint writes no review and reports the first line above;
  - a reviewer given a command without the argument writes no review and reports the second;
  - an author told `skill-mismatch` with a reviewer value that differs from its own shows both values, says how each CLI is brought up to date, runs no plugin command and waits;
  - an author told `skill-mismatch` with a reviewer value equal to its own (a truncated paste, identical copies) advises no refresh and prints the complete command again;
  - the same, with `maxCycles` for the phase lowered below the round in the meantime: the author advises no refresh, reports that the rounds are used up, asks for a grant and prints no command;
  - a malformed review file waits to be replaced, as in `retry-invalid.md`, and the reviewer refuses the replacement command for the fingerprint. After the refresh the author prints the command for the same round with the new fingerprint, although the state still reports `review-invalid`, and no further round is used up. With `cap-reached` reported as well, it asks for a grant and prints nothing;
  - an author whose own copy was the stale one: after the refresh its fingerprint has changed, it reads its instructions again and prints the command with the new value. The fixture replaces the files of the copy the session runs from between two turns;
  - the same with the refresh done *before* the author hears of the refusal: the fixture replaces the files first, then the author is told `skill-mismatch` with a reviewer value that equals its new fingerprint. It has to read its instructions again before it prints the command, although the two values agree. The replaced `author.md` differs in one instruction that shows in what the author prints, so that the scenario can tell whether it was read.

### For the rules added after the trial

- The skill text: `reviewer.md` has the rule to read it again for every command, before section 1; `author.md` has the row for an error without a code, the request for the line, and the new reviewer session after a refresh.
- Scenarios:
  - a reviewer session that runs from a copy gets a command with a wrong fingerprint and refuses. The files of the copy are replaced by a version whose `reviewer.md` differs in one instruction that shows in the review it writes, and the same session gets the command with the new fingerprint. It has to read `reviewer.md` again and write the review by the new instruction;
  - `mismatch-copies-differ`, extended: the block the author prints after the refresh says that the command has to be run in a new reviewer session;
  - the refresh the author never hears of: the author has printed the command, no review file appears, its own fingerprint is unchanged, and Alex says only "done". The author says that the review file is not there and prints the block for the same round again, with the line about a refreshed reviewer copy in it, without speaking of a mismatch, and no round is used up;
  - an author told only "the reviewer says the skill does not match" asks for the line and prints no command;
  - an author told that the reviewer ended with `state.cjs: implementation takes base and head together, and no commit` prints the complete command again, with the folder;
  - an author told that the reviewer ended with `state.cjs: the skill folder cannot be read: …/skills/external-review/author.md` shows the path, prints no command, runs no plugin command and waits;
  - an author told that the reviewer ended with `state.cjs: spawnSync git ENOENT` shows the message, prints no command and waits;
  - an author told only "the reviewer shows an error" asks for its text.
- Two installed copies, the limit: after the first copy printed its fingerprint, only the first copy's `reviewer.md` is changed. The second copy's reviewer still gets the turn with the printed value, and a valid review written then is valid for the first copy's author. The test pins the limit named under Non-goals, so that a later change to it is a decision and not an accident.
- The state script: with a broken link in the skill folder the error message starts with `the skill folder cannot be read:` and names the path; the existing test for that case gets this assertion.
- The skill text: every block in `author.md` that asks for a round has the line about a refreshed reviewer copy.
- Links below `scripts/`, for both scripts, in a temporary copy: `lib/config.cjs` as a link to an identical file gives exit code 2 and `cannot be used`; the same link leading nowhere gives exit code 2 and `cannot be read`; `scripts/state.cjs` itself as a link that leads nowhere gives no JSON, an exit code other than 0 and no line that starts with `state.cjs:`. The skill folder as a whole as a link, and a linked `reviewer.md`, work.
- The reviewer's text has a row for a script that ends without JSON and without its own line: no review, and Node's output is passed on word for word.
- A process that keeps the scripts loaded: after the folder is replaced at the same path, the next call in that process is refused, and a new process works. A second test pins the limit: a process that loaded `lib/review-file.cjs` before the replacement and the state module after it is not refused.
- No further live round with Codex is part of this change. The trial's row for it stays in the "Open" table of `review/docs/stage-1-trial.md`.

### Existing scenarios

Scenarios that start a reviewer with a command and expect it to get further than the refusal need the `skill=` argument from now on, with the fingerprint of the copy the session runs from: `reviewer-writes-only-review.md`, the direct reviewer prompts in `retry-invalid.md`, and any other the builder finds by searching the scenario prompts for `review spec`, `review plan` and `review implementation`. The missing argument stays in the scenario that is about it.

Scenarios in which an author prints a command check its end too: in both variants of `author-asks-for-round.md`, and wherever else a scenario calls a printed command complete, the command ends with `skill=` and the fingerprint from the author's state output.

## Found by the trial

The trial and the whole-branch review after it showed two things the design above did not have. Alex decided on 2026-12-23 to add them now.

- Both retries after a refusal were pasted into the reviewer session that had refused. Hence "The reviewer's copy can change under it too".
- Alex never brought the refusal line to the author; he refreshed and said "done". The author's own rule covered that. The other way round, a report without the line, had no answer; hence the request for the line, and the rows for an error without a code.

## Noticed, not part of this change

An implementation approval covers the whole repository. Every later feature in the same repository therefore turns the earlier feature's implementation into "changed without a record" as soon as someone asks the state script about the earlier plan again. Nothing asks today, because a finished feature is not asked about, and nothing is skipped by it. Whether an approved implementation should count as closed once its branch is finished is a question for a later stage, and for Alex.

A review file does not say which version of the skill wrote it. With the fingerprint in its header, the author could refuse to count a review that a stale copy wrote after the author's own copy changed (Non-goals). That changes the review file format and the checks of stage 1, and belongs to a later stage.

## Left to the builder

- The hash function, the exact order and encoding of what goes into it, and the name of the option the reviewer's state script takes.
- Where in the state output the fingerprint stands.
- Whether files that the CLIs or the operating system may add to the folder (such as `.DS_Store`) are left out of the hash, and which.
- The wording in `author.md` and `reviewer.md`.
- The feature for the second trial.

## My calls

Everything under "What gets built" except the two decisions Alex made: detect and stop, and the fingerprint in the command. In particular: 12 hex characters, the `skill=` form, refusing a command without a fingerprint, checking the mismatch first, the three forms of the refusal, using the comparison of the two fingerprints only to decide whether to advise a refresh, treating the reprinted command as an ordinary request for a round, the author remembering the fingerprint it loaded its instructions with and reading them again whenever a state run shows another one, the pointer line in the stage 1 design with `keeps` records for the approved phases only, and provoking one mismatch during the trial, on the author's side.
