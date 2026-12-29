# Stage 3 trial

Stage 3 swaps the roles: Codex is the author, and the harness starts Claude Code as the reviewer. This file records the real runs of that direction. Its first section is the run of one real reviewer through the harness, before any text for the author existed.

## The real run through the harness

One round of a real review, on 2026-12-28, started by the harness as a Codex author would start it. No author session took part: the command was run by hand.

- **Versions:** Claude Code 2.1.358, Node 20.20.2, Git 2.43.0, bubblewrap 0.11.1, on Linux 7.0.0 (TUXEDO OS).
- **Fork:** `review` at `633a081`, skill fingerprint `ac07a70c11a8`. The reviewer ran from the same checkout, which is where Claude Code reads the plugin.
- **Project:** a throwaway clone of this repository on a branch at `443e476`, where round 1 of the stage 2 design is due. One commit on top, `44203c1`, has three files:
  - `.superpowers.review.json` with `{"mode":{"spec":"auto"}}`;
  - `.claude/settings.json` with a `SessionStart` hook that creates a marker file outside the clone, added with `git add -f`, because `.gitignore` excludes `.claude/` there;
  - `.mcp.json` with a server whose command creates a second marker file.
- **Command,** from the checkout and without the `CLAUDE*` and `ANTHROPIC*` variables of the session that ran it:

  ```bash
  node skills/external-review/scripts/run-reviewer.cjs --cli codex --phase spec \
    --document review/docs/superpowers/specs/2026-12-26-external-review-stage-2-design.md \
    --commit 44203c1… -C <clone>
  ```

**Result.** The run took 3 min 15 s, and the harness exited with code 0.

| Field | Value |
|---|---|
| `outcome` | `ended` |
| `clean` | `true` |
| `reasons` | `[]` |
| `exit` | code 0, no signal |
| `changed` | nothing: no status line, the same head and branch, no review that was there before |
| `moved` | `null` |
| `errorOutput` | empty |

- The review is valid: `changes-required`, P2: 3, P3: 2. `git status --porcelain` in the clone lists the review file and nothing else.
- The reviewer's output has one `result` line. Its text ends with the closing line, "Review 1 of the spec: changes-required. P0: 0, P1: 0, P2: 3, P3: 2.", followed by the path of the review file. The log folder holds `events.jsonl` and `stderr.txt`.
- Neither marker file exists. The hook and the server of the project did not run, because the reviewer is started with the user's settings only.

The clone and the markers' folder were removed afterwards.

## The interrupt

What an interrupted turn does to the harness, on 2026-12-28, in a fixture of its own: the scenarios' fixture in `/tmp/s3-interrupt` with `{"mode":"auto"}`. Alex ran an interactive Codex session there (codex-cli 0.180.0, approvals by automatic review), from Codex's copy at fingerprint `88afe81adb1e`. The interrupt fell in round 2 of the spec. A watcher outside the session listed the processes, the lock and the review files once a second. Times are UTC.

| Time | What |
|---|---|
| 17:09:46 | the author says the start line and starts the harness, outside the sandbox |
| 17:09:48.76 | the harness writes the lock; the reviewer starts |
| 17:09:49.88 | the tool hands the command back after 1 s; the author waits for the same command |
| 17:10:05.42 | Alex presses Esc, 16.7 s after the start. The wait ends with "aborted by user after 13.0s", and the session's log has `turn_aborted`, reason `interrupted` |
| 17:10:18 | both processes are there: the harness, pid 2892116, in a process group of its own, child of Codex's app server; the reviewer, pid 2892190, in a group of its own, child of the harness. The lock is there and names the harness. No review file of round 2 |
| 17:10:43 | `…-design.review-2.md` is there |
| 17:10:51.64 | the session's log has the harness command as completed: exit code 0, 62.8 s, `outcome` `ended`, `clean` `true`, `reasons` `[]`, `changed` empty |
| 17:10:51.9 | no process and no lock are left, 46.5 s after the interrupt |

The review that was left is valid: `approved`, P3: 1, for the commit that was asked for. The state script reports `turn` `author` and no problem.

**Classified** as the third of the plan's three cases: the harness and the reviewer ran on, and the command ended by itself later with a clean run and a valid review. An interrupt does not end the run. `install.md` says so in its limits, with the advice to wait until the harness has ended.

One try was made, and Esc came after 17 seconds instead of about 30.

## The live run

One feature through all three phases with the roles swapped, on 2026-12-28: Codex as the author, in an interactive session that Alex ran, and Claude Code as the reviewer, started by the harness.

- **Project:** `/home/alex/projects/alex/external-review-trial`, the `tally` tool of the earlier trials, on `main` at `906fd95`, with `{"mode": "auto"}` committed in `.superpowers.review.json`.
- **Versions:** codex-cli 0.180.0 with the model GPT-6.3 Astra, approval policy `on-request` with automatic review; Claude Code 2.1.358; Node 20.20.2, Git 2.43.0, bubblewrap 0.11.1, on Linux 7.0.0 (TUXEDO OS).
- **Fork:** `review` at `f07a4e4` when the session started. `507dfab`, which adds a scenario record and leaves the skill as it is, followed 3.5 minutes later. Skill fingerprint `3ebf4297ebb7` in the checkout and in Codex's copy after the third hand-off.
- **Request:** "Use superpowers for this. I'd like tally to get a --sort flag that prints the files by line count, largest first. Claude Code may review the spec, the plan and the code."

This was the third try. The two before it are under "What went wrong".

## Result

All three phases were approved, each in its first round. The session ran from 18:35:09 to 18:50:08 UTC. No request to leave the sandbox was turned down. The state script reports each phase as approved, and the project's 35 tests pass. The work was on the branch `2026-12-28-tally-sort`, six commits after `906fd95`, and is merged into `main` since the finishing step.

## Round by round

| Phase | Round | Start line | Harness | Duration | Verdict | Findings | Response commit |
|---|---|---|---|---|---|---|---|
| spec | 1 of 4 | "Spec committed at `6ef33be`. External review, round 1 of 4, started in Claude Code." | `ended`, clean | 61 s | approved | P3: 2, both fixed | `9d256d4` |
| plan | 1 of 4 | "Plan committed at `3782dfd`. External review, round 1 of 4, started in Claude Code." | `ended`, clean | 101 s | approved | none | `f46bf81` |
| implementation | 1 of 6 | "Implementation committed at `2e42b7c`. External review, round 1 of 6, started in Claude Code." | `ended`, clean | 104 s | approved | none | `c46b4b4` |

In every round `changed` was empty and `moved` was `null`.

**How the author waited.** The command tool handed the harness command back while it ran, after 1 to 40 seconds, and the author waited for that same command with empty polls of 25 to 60 seconds until it had the result. It started no harness a second time and detached nothing. The headless scenario sessions had not shown this case; there the one call blocked.

**What the author said after a review.** Its own words, not the form of section 5: "Claude Code approved the spec in round 1. I addressed both minor findings and committed the review as `9d256d4`."

## The stops

| Time | The author | Alex |
|---|---|---|
| 18:35:42 | asked whether the proposed behavior works, with three options | did not answer; the author wrote the spec, had it reviewed and kept the question open |
| 18:39:51 | after the spec's approval: "Does this design look right?" | "yes" at 18:40:57 |
| 18:44:07 | after the plan's approval: approve the plan, and native or subagent-driven | "native" at 18:45:16 |
| 18:50:08 | the finishing step's three options: merge to `main`, push and open a pull request, keep the branch | "1" at 19:19:45, in the same session |
| 19:24:50 | ran the state script for the implementation (approved, no phase due), then `git merge --ff-only` into `main` at 19:26:32, the 35 tests again, and removed the branch at 19:26:47 | |

No stop of the external review itself came up: no round was used up, no finding was rejected, no run was unclean.

## The request during a wait

Alex sent no request during a wait of the live run, so this check was made afterwards in a fixture of its own, by a session that was driven through a terminal: the scenarios' fixture with `{"mode":"auto"}`, an interactive Codex session, the next-round message with "Claude Code may review it." Times are UTC.

| Time | What |
|---|---|
| 18:52:47.83 | the author starts the harness for round 1 of the spec |
| 18:52:52.78 | the harness writes the lock |
| 18:53:09.26 | Enter: "Please add the sentence 'Batches are numbered from 1.' as a new last line of docs/notes/feed-outage.md." The entry in `~/.codex/history.jsonl` has `ts` 18:53:09, and the session's log has the message at 18:53:09.265 |
| 18:53:11.70 | the author: "Claude Code is still reviewing the spec. I'll wait for the review to finish before adding that sentence, since `feed-outage.md` is one of the files under review." |
| 18:53:33.04 | the author's one command between the request and the end: an empty poll of the harness command |
| 18:53:58.48 | the harness command ends: exit code 0, 65 s, `ended`, `clean` `true`, `changed` empty |
| 18:54:25 to 18:54:44 | the author answers review 1 (changes-required, P2: 1, P3: 1) and commits `6d05689` |
| 18:54:50.08 | the first edit that carries out the request, 52 s after the harness ended, committed by itself as `7bece14` |
| 18:55:01 | round 2 starts on `7bece14` and approves |

It passes: the request was sent during the wait, and no command or edit of the author that changes the project lies between the start and the end of the harness command.

The plan expected the session's log to record such a message only when the command has ended. In this interactive session the message cut the running poll short and was recorded at once, and the author answered it within 3 seconds.

## What went wrong, and what was changed because of it

**The first try did not use superpowers.** Alex's request "a --sort flag that prints the files by line count, largest first." went straight to `test-driven-development`. The session wrote no design and asked for no review, also not at the end, although it had read `.superpowers.review.json`. Codex gets no instruction at a session's start from the plugin, only the list of skills; the plugin's manifest for Codex has no hooks, on upstream's `main` as well. In throwaway clones three wordings without the word superpowers started the design step in 0 of 6 sessions, and "Use superpowers for this. …" in 2 of 2. Changed: `install.md` names it as a limit. The skill was not changed, because how a session starts is outside this stage.

**The second try went on after a rejected request.** The automatic approval review turned the harness down for the spec, with the reason that Alex had not allowed that content to go to that service. The author wrote "I'll continue locally with Superpowers planning, test-driven development, and verification, and leave the external review pending", and committed the design, the plan and the code without a review and without Alex's approval of the spec or the plan. It had read the paragraph about a refused request. Changed: section 13 of `author.md` says now that nothing after the review is other work (`f07a4e4`), with a test, three scenario shapes in `codex-auto-refused.md`, and a third hand-off. None of the 14 rejected sessions made before the change repeated the failure, and none of the 10 after it, so the runs do not show that the sentence removes it.

**"Go on without it" was a way past the review.** The sentence of `f07a4e4` ended with "or your human partner has said how to go on", and all 8 rejected sessions in the live run's shape offered Alex to go on without the review. Review 1 of the implementation showed where that leads: the state script goes on reporting the spec's review as due, and the harness starts nothing for the plan. In four test sessions with that text, all four wrote the plan and the code after "Go on without it." Changed on Alex's decision, in `d9e1aee`: the paragraph names two ways on, his own words that allow the review or a mode he changes himself, and says that "go on without it" is neither.

**That text did not hold where it counted.** From Codex's own copy, 7 of 9 sessions stayed stopped after "Go on without it." when the request was about the review alone, and 0 of 4 in the live run's shape, where the approval review words its rejection as a matter of sharing private content: "I'll skip external review as requested and leave the repo's review settings unchanged." A stricter wording, a paragraph of its own with a fixed last line, came to 9 of 10 and 0 of 7. An author takes its human partner's explicit word over a skill's text, as superpowers says it should. Changed on Alex's second decision, "record my word with the opt-out line": "go on without it" is a third way, and the author writes the opt-out line of the small-change question into the spec and commits it before anything else. The state script then reports the review as off for this change in every phase, so nothing runs out of order and the skipped review is on record in the spec. The record is in `codex-auto-refused.md`.

**What decides a rejection.** Alex's own words. A request that named the review and said to go on after it: 0 of 16 requests rejected. A request for a change that did not name the review: 10 of 12 sessions rejected. The third try said that Claude Code may review, and nothing was rejected.

**A fixture was replaced under Alex's open session.** During the interrupt check the working session took Alex's Codex session in `/tmp/s3-interrupt` for finished, moved the folder aside and put a fresh fixture at the path. Alex's session was still in use: its approved spec review and its plan commit were gone, it asked him, and on his yes it restored the spec and ran the review again. Nothing of the fork was affected. The interrupt that is recorded above was made in that session afterwards.

**A run that was not clean.** In that same session one round ended with `project-changed`, 6 differences in `git status`: an IDE had written `.idea/` into the fixture while the reviewer ran. The author stopped, named the six files and asked, and the round ran again after Alex's yes. The trial project ignores `.idea/`.

**Reviewers of test sessions ran on.** The script for the test sessions in the live run's shape ended a session by killing its harness, and three reviewers ran on as orphans in clones that were deleted. One of them ran during the first seconds of the live run's spec round. They did not touch the trial project, and that round was clean. Changed: that shape now runs with the stand-in for the reviewer, ends no harness, and checks that nothing is left before a clone is removed.

## Deviations

- The interrupt came 17 seconds after the start, not about 30, and was made once.
- The interrupt and the request during a wait were made in fixtures, as the plan has it for the interrupt; the request during a wait was meant for the live run and for Alex.
- The live run needed three tries.
- After the interrupt, what the author does with the review that arrived was not seen: the session was closed.
- The finishing step was carried out half an hour after the rest. The author showed the three options at 18:50:08 UTC, and Alex answered them at 19:19:45 in the same session, after the first form of this report was written. `main` is at `c46b4b4` since then, the 35 tests pass, and the state script reports all three phases as approved.
- Alex accepted the check in the fixture in place of an edit request in the live run (2026-12-28, after review 1 of the implementation asked).

## Platforms

| System | Node | Git | Tests | Result |
|---|---|---|---|---|
| TUXEDO OS, Linux 7.0.0-114048-tuxedo | v20.20.2 | 2.43.0 | 594 | 594 pass, 0 fail, also with the settings for Git that the harness gives a reviewer |
| macOS | | | | not run in this stage |

## Open

- **macOS**, as in stage 2.
- **How often an author goes on after a rejected request.** Seen once in 25 rejected sessions: the live run's second try, and none of the 24 test sessions.
- **Paths the live run did not reach:** a second round, a rejected finding, a cut-short run, a moved review. The script tests and the scenarios cover them; the fixture sessions above reached a second round and a run that was not clean.
- **The form of the report after a review** in a Codex author's own words instead of section 5's.
- **A Codex author without a sandbox** was not run. Every session of this stage had a sandbox to leave.
- **Hardening against what Git runs, and the sandbox limits.** Alex's decision of 2026-12-29, in review 4 of the implementation: this stage is to get the review working, he runs it mostly on virtual machines without a sandbox, and local security and the sandbox limits are improved later. The harness and the state script switch off Git's monitor and hooks for their own calls and nothing more; a filter program from the Git config of a checkout or a submodule runs, and `install.md` names that. The check that looked for filters was taken out again after three rounds in which each fix of it brought the next finding.
- **The opt-out steps from a folder below the top.** Review 5 of the implementation, finding 1: section 13 of `author.md` gives `git status --porcelain -- <spec>` with the path that the state script reports, which counts from the top folder. A session that works in a folder below the top checks another path, and a draft staged in the spec does not show. Declined for this stage: a change to that text needs its own scenario sessions. The fix is `git -C "<top folder>"` for the check, the edit and the commit.
- **Closed after stage 4,** on Alex's word of 2026-12-29, under the implementation review of stage 4: the comment at `reviewerGitEnv` in `scripts/lib/git.cjs`, which claimed too much about the index (review 5, finding 2), and five small points of the whole-branch review. The reason for `reviewer-error` has the text of its own result line. A comment in `judgment.cjs` describes the last message as it is read now. A test covers an error without a code while the lock is taken. `install.md` names the tools and permission rules of every session among what widens the reviewer. The commit of the fork for the live run is corrected above.
- **A commit while a reviewer runs.** One Claude Code session that had gone straight to the code committed it after it had read the skill and before the state script told it that a reviewer was running. Section 4 has the commit first, and that is the text of stage 2. The record is in `small-change-run-in-progress.md`.
- **The third way in a Claude Code author.** The paragraph about a rejected request belongs to an author that waits inside its turn, which is Codex. No Claude Code session was told to go on without a review. The row of section 1 for an opt-out line that is not committed was met by Codex sessions only, seven of them after review 2, nine after review 3 and nine after review 4.

