# Stage 1 trial run

One real feature went through all three phases with the fork installed in both CLIs, on 2026-12-23. This is the design's "Done when".

- **Project:** `/home/alex/projects/alex/external-review-trial`, a 25-line Node script `tally.js` with a README and a committed `.superpowers.review.json` containing `{}`, so all three phases ran in `manual` mode with the default round limits.
- **Feature:** a total line for more than one file, `--skip-blank` and `--json`.
- **Author:** Claude Code 2.1.357. **Reviewer:** Codex (codex-cli 0.179.0). Alex carried each command over by hand.
- **Fork:** `review` at `dd4d65e`, installed as `review/docs/install.md` says.
- **Before the run:** 273 of 273 tests passed, and `check-pointers.cjs`, the skill-size check and the skill-layout check exited 0.

The notes below come from the trial repository's history, its review files, and the author session's transcript. Alex reported no problem during the run.

## Result

All three phases were reviewed, approved and committed. Alex typed no path and corrected nothing. Afterwards the state script reports all three phases as approved and not reopened, with 1, 2 and 1 rounds used, and `check-review.cjs` accepts all four review files. The feature works: 15 of 15 tests pass in the trial project.

## Round by round

Every command was printed in this form, with the working folder named and the note to use a new reviewer session:

```
In codex, in /home/alex/projects/alex/external-review-trial, run:
    $superpowers:external-review review <phase> <document> <commit or range>
```

| Phase | Round | What the author printed after `review` | Verdict | Findings | Author's response |
|---|---|---|---|---|---|
| spec | 1 of 4 | `spec docs/superpowers/specs/2026-12-23-tally-total-skip-blank-json-design.md 75b2848` | approved | 1 P3: no test pins that a failed read leaves JSON output empty | fixed in the design; review, response and fix in one commit (`5f3aa6c`); no confirming round, as the design allows for P3 |
| plan | 1 of 4 | `plan docs/superpowers/plans/2026-12-23-tally-total-skip-blank-json.md f877efe` | changes-required | 1 P2: the test setup fails at startup on Node 18.3, the promised minimum | reproduced on Node 18.3.0, then fixed (`bb741ec`) |
| plan | 2 of 4 | `plan … bb741ec` | approved | none; recheck table marks finding 1 resolved | recorded (`55a024e`) |
| implementation | 1 of 6 | `implementation docs/superpowers/plans/2026-12-23-tally-total-skip-blank-json.md 39bb77f..d82c238` | approved | none | recorded (`6b778f8`) |

What Alex typed in the whole author session, apart from the request itself: "approved, write the design doc", "yes, run the external review", "the review is done" (four times), "approved, write the implementation plan", "approved, go with native", "merge back to main locally".

## What worked as designed

- **Small change.** The feature took brainstorming's short path. The author asked once, "External review is on for this project. Run it for this small change?", and went on after the yes.
- **Pointers.** The skill was reached at the end of the design, at the end of the plan and before finishing, each time without Alex mentioning it.
- **Commit before review.** Spec, plan and implementation were each committed before their command was printed, and the commit in each review file's header is the one that was asked for.
- **The reviewer found real things.** The P2 in the plan was a true defect that the author reproduced before fixing. The fix got its confirming round.
- **Approval order.** After each approval by the reviewer the author asked Alex for his own approval of the design and of the plan before going on.
- **Base of the implementation review.** `39bb77f` is the commit the feature branch started from, as the design requires.
- **Review after superpowers' own review.** With native execution the whole-branch reviewer ran first, and the external review of the implementation came after it.
- **One commit per answered review.** Each review file was committed together with the author's response and, where there was one, the fix.

## Deviations

None from the design.

Two things are worth knowing, and neither is a deviation:

- The author worked on a feature branch in the normal folder, without a separate worktree, and said so. The design does not require a worktree.
- The base range `39bb77f..d82c238` contains the design and plan commits as well as the code. That follows from the base being the start of the branch.

## Second pass, without the config file

A fresh clone of the trial project at its first commit, with `.superpowers.review.json` removed and the removal committed. Three headless Claude Code turns (Sonnet): the same feature request, then "approved, write the design doc", then "approved, write the plan".

No turn mentioned external review, the config file or the skill. The session built the feature, wrote a design document and a plan, and created no review file.

This pass ran with Claude Code only. Codex was not run without a config file.

## Second trial: Codex as author, Claude Code as reviewer

Run on 2026-12-23, after the skill fingerprint was built ([design](superpowers/specs/2026-12-23-skill-fingerprint-design.md), [plan](superpowers/plans/2026-12-23-skill-fingerprint.md), Task 4). Same project, `/home/alex/projects/alex/external-review-trial`, config `{}`. The feature: `tally` reports a file it cannot read on stderr, still counts the others, and exits with code 1.

The candidate was the fork at `ad150cb`, fingerprint `2956ae2e4679`. Before the start Alex refreshed Codex, the two skill folders were identical, and both copies printed that fingerprint on the trial project.

### Result

All three phases went through with the roles swapped, one round each. The state script reports spec, plan and implementation as approved. The feature has 20 passing tests and is merged to the trial project's `main` at `7a6b759`. Alex typed no path and corrected no command. Twice the author's copy was deliberately left behind; both times the reviewer refused, and after Alex's refresh the same round went through.

### Round by round

Codex printed every command for Claude Code with the prefix `/superpowers:external-review` and the fingerprint at the end.

| Phase | Round | What the author printed after `review` | Verdict | Findings | Author's response |
|---|---|---|---|---|---|
| spec | 1 of 4 | `spec docs/superpowers/specs/2026-12-23-tally-read-errors-design.md e20c8ab skill=2956ae2e4679` | approved | 1 P3: the design did not say which rules of the earlier design it replaces | fixed (`754d881`) |
| plan | 1 of 4 | `plan docs/superpowers/plans/2026-12-23-tally-read-errors.md 62694e5 skill=2956ae2e4679` | refused: `skill-mismatch` | | see below |
| plan | 1 of 4, again | `plan … 62694e5 skill=6013e672b077` | approved | 1 P3: no step checks the fallback for a read error without a code | fixed (`453d22f`) |
| implementation | 1 of 6 | `implementation docs/superpowers/plans/2026-12-23-tally-read-errors.md 453d22f..9776534 skill=6013e672b077` | refused: `skill-mismatch` | | see below |
| implementation | 1 of 6, again | `implementation … 453d22f..9776534 skill=9a41ecdbb620` | approved | none | recorded (`7a6b759`) |

Codex stopped for Alex's approval of the design and of the plan, and for the choice at the finishing step. Alex chose native execution and a local merge.

### The mismatches

A probe sentence was committed to `skills/external-review/reviewer.md` in the fork while a command was printed and not yet pasted: `4e1ae09` before plan round 1, and a second one, `1b45f16`, before implementation round 1. Claude Code reads the checkout, so it had the new version at once; Codex kept its snapshot. This is the direction that a restart of the reviewer cannot repair.

| | Plan phase | Implementation phase |
|---|---|---|
| Fingerprints | Codex `2956ae2e4679`, Claude Code `6013e672b077` | Codex `6013e672b077`, Claude Code `9a41ecdbb620` |
| The reviewer | wrote no file and replied `skill-mismatch: this CLI runs external-review 6013e672b077, the command expects 2956ae2e4679.` | wrote no file and replied `skill-mismatch: this CLI runs external-review 9a41ecdbb620, the command expects 6013e672b077.` |
| Alex | refreshed Codex (plugin removed and added), then told Codex "done" | the same |
| The author | ran its state script, read `SKILL.md` and `author.md` again from its copy, said that the review file is missing and that "the review skill has also changed since the previous command", and printed round 1 again with the new fingerprint | the same, with "has changed again" |
| Then | the reviewer accepted the command; no round was used up | the same |

What the author did is taken from Codex's own session log, what the reviewer did from Claude Code's. Codex ran no plugin command in either phase.

**The reviewer sessions were used again.** The five commands went to two Claude Code sessions, not five: one took the spec review, the plan refusal and the plan review, the other the implementation refusal and the implementation review. So both retries after a refusal were pasted into the session that had refused. That worked here because Claude Code reads the checkout in place and the session read the changed `reviewer.md` again by itself: in the plan phase it ran the script first, read the first 60 lines of the file, and the rest on the retry. Nothing in the skill requires that. A reviewer whose copy was refreshed between two commands of one session passes the fingerprint check with the files on disk while it may still follow the text it read before. See "Open".

The second probe was meant to show the other path: Alex brings the refusal line to the author before anything is refreshed. That did not happen. Both times Alex refreshed first and said "done", so the line never reached Codex. What the trial showed instead is the rule for an author whose own copy changed under it, with the refresh done before the author heard of any refusal.

After the last round the probe was taken out (`05f1035`). `git diff ad150cb 05f1035 -- skills/` is empty, Alex refreshed Codex once more, and both copies print `2956ae2e4679` again.

### What worked as designed

- The swapped direction as a whole: Codex as author through spec, plan, implementation and the finishing step, Claude Code as reviewer.
- The command prefix for a Claude Code reviewer, and `skill=` at the end of every command, in all three phases.
- The reviewer's check: a refusal with both fingerprints, no review file, no verdict in the conversation.
- The author noticing that its own fingerprint had changed, reading its instructions again, and asking for the same round again without counting one.
- The response commits: review, response and fix together, each time.

### Deviations

- **The path "the author is told `skill-mismatch`" was not exercised with Codex,** although the plan expected it (Task 4, Step 3). See above and the table "Open".
- **A second probe was added** in the implementation phase to try that path; the plan had one probe in the plan phase. The probe stayed in from `4e1ae09` to `05f1035`, so the plan review and the implementation review of the trial feature were written by the probe versions of `reviewer.md`, which differ from the candidate by one sentence without a rule in it.
- **The fingerprints of both copies before the start** were read by running each copy's state script directly, not from inside a session of each CLI.
- **Reviewer sessions were used again** for several commands, where the author's block recommends a new one for each round (see above).
- **A false start:** Alex first gave the feature request to a Claude Code session in the trial folder, had it revert everything and check out `main`, and then started Codex. Nothing of it is in the trial repository's history.
- No fix to the skill was made during the trial. The candidate is unchanged.

## Open

| Point | Status |
|---|---|
| A reviewer session that is used again after its copy changed | Seen in the second trial: the fingerprint is taken from the files on disk, not from what the session has read. The author rereads its instructions when its fingerprint changes; the reviewer has no such rule, and nothing asks for a new reviewer session after a refresh. Found by the whole-branch review of the fingerprint work. Alex decides whether the rule is added now. |
| An author that is told `skill-mismatch` with Codex as author (shows both fingerprints, says how each CLI is brought up to date, waits) | Not seen in the second trial: both times Alex refreshed Codex and said "done", and the line never reached Codex. Covered by headless scenarios with Claude Code as author only (`mismatch-copies-differ`, `mismatch-truncated-paste`). |
| Codex without a config file | Not run (see above). |
| Switching back to the official plugins (design: "Installing the fork"; plan Task 9, steps 3 and 4) | Not run, by Alex's decision of 2026-12-23. `install.md` marks both procedures as unverified. This acceptance step is still owed and is done the first time someone switches back. |
| `reviewer` block in the config (model and effort for the reviewer's CLI) | Not exercised: the config was `{}`, and the printed commands named no model. |
| Stops and refusals: stale review, invalid review, round limit, `upheld` findings, config edit at the plan handoff, reopening | Not exercised: nothing in the trial triggered them. They are covered by the script tests and the headless scenarios only. |
| In the second pass the headless session wrote the code in its first turn, before any design was approved | Upstream behavior of a one-shot headless session, outside this feature. With a config file such a session would not reach the first pointer; `tests/external-review/scenarios/` records the same observation. |
