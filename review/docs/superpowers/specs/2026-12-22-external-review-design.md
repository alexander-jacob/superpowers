# External review, stage 1 (manual mode): design

Source brief: [`review/docs/prompts/2026-12-22-initial.md`](../../prompts/2026-12-22-initial.md).
Items marked *(my call)* were decided by the design's author, not by Alex. Everything else Alex decided, in the brief or in the brainstorming conversation.

## Intent

Alex builds software where some parts must be solid at all costs, such as the data collector in `~/projects/munoreqa/sonic`. There, a second CLI (`codex`) reviews what the first (`claude`) wrote: the spec, the plan and the implementation, each over several rounds. Wave 4 of sonic had 8 such reviews with 14 P2 findings, and 6 of the 14 only surfaced in round 2 or later.

Today Alex runs this by hand and types every path and instruction. This work makes external review an optional, fixed part of the superpowers workflow in his fork.

The work has three stages. This document designs **stage 1, manual mode**, and settles the parts all stages share: the review file, the verdict, the config file and the hook points.

| Stage | What it adds | Spec |
|---|---|---|
| 1 | Manual mode: Alex carries the review between the CLIs with one short command on each side | this document |
| 2 | Automatic mode: the author session starts the reviewer CLI through a Node harness and runs the loop | later |
| 3 | Swapped roles: `codex` writes, `claude` reviews | later |

## Goals

- With `.superpowers.review.json` in a project, each of the three phases (spec, plan, implementation) repeats external review until the reviewer approves.
- Alex types no path. The skill works out the phase, the files, the round, the commit and the earlier findings.
- Stage 1 is usable on its own for a real feature.
- The fork stays easy to rebase onto new upstream releases.

## Non-goals

- Automatic mode, the harness that starts the reviewer CLI, and swapped roles. Stage 1 must not block them, and the shared parts below are designed for them.
- Fewer or shallower review rounds. Extra time is accepted.
- Any pull request against `obra/superpowers`. Everything stays in `alexander-jacob/superpowers`, on the branch `review`.

## Anti-goals

The feature has failed, even if it works technically, when any of these happens:

- An activated review is skipped without Alex being told.
- A phase counts as approved without a valid review file whose verdict is `approved`.
- A project without the config file behaves differently from upstream superpowers.
- Upstream text is reworded, reformatted or moved.

## Constraints

- No third-party dependencies. Scripts are Node (`.cjs`) using only built-in modules, like `skills/brainstorming/scripts/server.cjs`.
- New behavior lives in new files. Changes to upstream files are limited to the three pointers in [Hook points](#hook-points).
- Documents for this work go under `review/docs/` (specs in `review/docs/superpowers/specs/`, plans in `review/docs/superpowers/plans/`). Projects that use the feature keep the normal superpowers folders.
- Skill text is developed and tested with `superpowers:writing-skills`, with and without the config file.
- The skill text is neutral about which CLI is the author and which the reviewer, so that stage 3 needs no rewrite *(my call)*.

## Approaches

The question was how an author session learns, at the end of a phase, that it must run the external review.

| Approach | Trade-off |
|---|---|
| A. One pointer in `using-superpowers` | Cheapest to rebase. The agent reads it at session start and needs it hours later, often after compaction. A silent skip would come from here, and a few passing test runs cannot rule it out. |
| **B. One pointer at each phase end (chosen)** | Three one-line edits, two in files upstream rewrites often. The agent reads the pointer at the moment it applies, because a skill is re-read when it is invoked. |
| C. No pointer, only the new skill's description | No upstream change. Least reliable: the trigger is a file the agent has to look for. |
| D. Session-start hook only | Ruled out in the brief: `.codex-plugin/plugin.json` declares no hooks. |

Alex chose B. A missed review costs more than a three-line rebase, and the pointer check catches a lost pointer.

## How it works

### The cycle

| Phase | Reviewed artifact | Reviewed against | Review file, next to the document |
|---|---|---|---|
| `spec` | `specs/<date>-<topic>-design.md` at a commit | the request (see below) and the code | `specs/<date>-<topic>-design.review-N.md` |
| `plan` | `plans/<date>-<topic>.md` at a commit | the spec | `plans/<date>-<topic>.plan-review-N.md` |
| `implementation` | the feature branch from its merge base to a commit | the spec and the plan | `plans/<date>-<topic>.implementation-review-N.md` |

The reviewer never sees the brainstorming conversation. "The request" therefore means the spec's own intent section and the documents the spec links as its source. Before round 1, the author makes sure the spec links its source documents where they exist. Alex's own approval remains the check against what was said in the conversation *(my call, confirmed by Alex)*.

One round of a phase:

1. The author commits the artifact and tells Alex the exact command to run in the reviewer CLI, and in which folder.
2. Alex runs it. The reviewer writes review file N and nothing else.
3. Alex tells the author session that the review is done.
4. The author validates the review file. If the verdict is `approved`, the phase is over. Otherwise it verifies each finding, fixes or rejects it, appends its response to the review file, and commits the review, the response and the fixes together in one commit.
5. The next round starts at step 1 with that commit.

Rules:

- **Strict end.** A phase ends only on a review whose own verdict is `approved`. There is no "approved after corrections". Every fix of a P2 or worse gets a confirming round.
- **A cycle is one review.** `maxCycles.spec: 4` means at most four reviews of the spec.
- **The author does not pause** for Alex's go-ahead between reading a review and fixing. Alex has seen the review, because he triggered the step. The author stops only for the [stop conditions](#when-the-author-stops-and-asks).
- **The author verifies before changing anything.** It checks each finding against the document or the code. It may reject a finding with a reason.
- **P3 findings never block.** The author fixes or declines each one with a reason. No confirming round is needed for them.
- **Alex still approves** the spec and the plan himself, after the reviewer's approval. This is the approval step superpowers already has. If Alex asks for changes at that point, the author asks him in one line whether the changed document needs another external round.
- **A later phase can reopen an earlier one.** When the author changes an approved spec or plan because of a finding of P2 or worse in a later phase, the earlier phase is reopened: the changed document gets a new review round in its own phase, with the next round number, before the later phase continues. These rounds count against the earlier phase's cap. P3 fixes and wording changes never reopen a phase. See [the author's response](#the-review-file) for how a reopening is recorded.
- **Small changes: ask once.** `brainstorming` has a short path for small changes, where Alex approves a short design in the conversation and the document is written afterwards. On that path the author asks once: "External review is on for this project. Run it for this small change?" A yes reviews the short design document like any spec, and the later phases follow the config. A no skips external review for this change in all phases, and the author says so.
- **Nothing to review.** When a phase is due but its artifact does not exist, for example no plan or no feature branch at the finishing step, the author says what is missing and asks Alex how to proceed. It never skips silently and never invents an artifact.
- **Additional, not a replacement.** Superpowers' own reviews (builder check, plan self-review, task reviews, final whole-branch review) run as before. For the implementation, the external review starts after the final whole-branch review and before `finishing-a-development-branch` does anything.
- **A phase set to `off`** is announced in one line ("External review is off for the plan") and the workflow carries on.
- **`auto` in stage 1.** Until stage 2 exists, the author says in one line that automatic mode is not available yet and runs the phase manually *(my call)*.

What Alex sees in the author session:

```
Spec committed at bc09e51. External review, round 1 of 4.
In codex, in /home/alex/projects/foo, run:
    $superpowers:external-review review
Tell me when it's done.
```

and after the review:

```
Review 1 is valid: changes-required, P2: 3, P3: 1.
Verified 4 findings: 3 fixed, 1 rejected (reason in the review file).
Committed review and spec as 6ab1c31.
Round 2 of 4. In codex, run:
    $superpowers:external-review review
```

When the config has a `reviewer` block, the author adds one line with the configured model and effort as a reminder, because a command typed inside a running reviewer session cannot change them. It also recommends a new reviewer session for each round. Alex decides whether to follow either *(my call, confirmed by Alex)*.

The command carries the word `review`, so a session can never mistake its role *(my call)*. When more than one feature could be meant, the author appends the document's file stem, so Alex still pastes one line *(my call)*.

### When the author stops and asks

- The last allowed review of a phase still has a finding of P2 or worse, even if the author has already fixed it. Alex can grant more rounds in the session or raise the number in the config file.
- The reviewer upholds a finding of P2 or worse that the author rejected. This stops at once: a third round will not settle a disagreement that two did not, and Alex is the arbiter.
- A finding contradicts a decision Alex made (in the spec, or earlier in the conversation).
- The review file is missing or invalid, or the config file is invalid. Neither ever counts as approval, and an invalid config never counts as "off". The author says what is wrong. After Alex has re-run the reviewer, the same round number is used again.

### The config file

`.superpowers.review.json` in the project root. Without it, superpowers behaves as upstream.

```json
{
  "mode": { "spec": "manual", "plan": "manual", "implementation": "manual" },
  "maxCycles": { "spec": 4, "plan": 4, "implementation": 6 },
  "reviewer": { "model": "…", "effort": "…" }
}
```

- `mode` is either one value for all phases (`"mode": "manual"`) or one value per phase. Values: `manual`, `auto`, `off`.
- `maxCycles` defaults to 4 / 4 / 6. Under the strict rule, wave 4 in sonic would have needed at least 3 spec reviews, exactly 3 plan reviews and at least 4 implementation reviews.
- `reviewer` is optional. Without it, the reviewer CLI's own defaults apply. In manual mode the author only shows the values as a reminder.
- A missing key takes its default, and a phase missing from a per-phase `mode` is `manual` *(my call)*. An unknown key or value makes the file invalid.
- **Worktrees:** the file is looked up in the current worktree's top folder first and then in the main worktree's. Otherwise an uncommitted config file would silently switch the feature off inside a worktree *(my call)*.

### The review file

A fixed header, then free prose in the project's document language. The header keys and values are always English.

```
---
phase: plan
round: 2
commit: f427a0f
verdict: changes-required
open: { P0: 0, P1: 0, P2: 2, P3: 1 }
upheld: []
---
# … Zweites Review des Bauplans

(summary, then from round 2 on: what became of each earlier finding)

### 1. P2 · F11 – Die Schreibdauer verschiebt die Zeitgrenzen
…
```

| Field | Meaning |
|---|---|
| `phase` | `spec`, `plan` or `implementation` |
| `round` | 1, 2, … |
| `commit` | the commit the review covers. For the implementation, the head of the reviewed range. |
| `verdict` | `approved` or `changes-required`. A reviewer that cannot finish writes no file. |
| `open` | number of findings in this review per severity |
| `upheld` | earlier findings the author rejected and this reviewer still holds at P2 or worse, as `<round>.<number>`, for example `[1.3]` *(my call)* |

- Findings are numbered per review. Each has a heading of the form `### N. P<0-3> · <title>`, as in sonic, and carries evidence: a file and line, a reproduction or a counterexample.
- Severities run from P0 (worst) to P3 (optional), as used in the sonic reviews. The reviewer instructions define the four levels in one line each; the builder derives the wording from the sonic examples.
- From round 2 on, the review first states what became of each earlier finding, including the rejected ones, before it lists new findings.
- A review is **valid** when the header parses, `phase` and `round` are the expected ones, `commit` is the commit the author asked to have reviewed, `open` matches the finding headings, and `approved` goes only with zero P0 to P2 and an empty `upheld`.

**The author's response** is appended to the same review file, after a fixed marker line so that scripts can tell an answered review from an unanswered one *(the marker is my call)*:

```
<!-- author-response -->
## Antwort des Autors

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Abschnitt „Übergangsregel", Punkt 6 |
| 2 | rejected | (reason) |
| 4 | declined | (reason, P3 only) |
```

- `Decision` is one of `fixed`, `rejected`, `declined`. `declined` is for a P3 the author chooses not to act on.
- The fix commit is not written into the response, because the response is part of that commit. The next review's `commit` field names it.
- **Reopening.** When a fix changes an approved document of an earlier phase, the response carries one extra line below the table, `reopens: spec` or `reopens: plan`. The same line, in a response appended to that phase's latest review, records a round Alex asked for after his own changes. A reopening is settled by the next review of the reopened phase *(the marker is my call)*.
- Earlier review files, with their responses, are the whole history a fresh reviewer needs. The author never edits the reviewer's text above the marker.

### Working out the state

A script reports, as JSON, everything both sides need: the config, the feature's documents, the phase, the round, the commit to review, the merge base for the implementation, the earlier review files, how many rounds are left, and whose turn it is.

- A phase is approved when its latest review is `approved` and no later response reopens it. The phase under review is the first of spec, plan, implementation that is not `off` and not approved.
- It is the reviewer's turn when the latest review file of that phase has an author response, or when there is none yet. It is the author's turn when the latest review has no response.
- The author session knows its documents and passes them to the script. The reviewer side finds them from the repository: the spec and plan touched on the current branch, matched by their shared `<date>-<topic>` stem. When that is not unique, the script lists the candidates and the skill asks. The exact rules are left to the builder.
- The reviewer refuses to start when the artifact has uncommitted changes.

### The reviewer side

Invoked by Alex with `$superpowers:external-review review` (in Claude Code, `/superpowers:external-review review`). The reviewer:

- runs the state script and reviews exactly what it names;
- checks the artifact against the right reference (see the table in [The cycle](#the-cycle)), and from round 2 on reads all earlier review files of the phase first;
- may run tests and reproductions, but leaves the working tree as it found it apart from the new review file. It never changes the spec, the plan or the code;
- writes the review in the project's document language, in the structure of the sonic reviews (`~/projects/munoreqa/sonic/docs/superpowers/`, files `2026-12-22-collector-websocket*`), and ends by telling Alex the verdict and the counts.

## Hook points

One new skill folder, `skills/external-review/`:

| File | Purpose |
|---|---|
| `SKILL.md` | short: when it applies, how to tell the role, the stop conditions |
| `author.md`, `reviewer.md` | each side's instructions, so a session reads only its own *(my call)* |
| `scripts/*.cjs` | the state script and the review file check |

Three pointers in upstream files, each one inserted line that says: if `.superpowers.review.json` exists in the project root, use `superpowers:external-review` before the next step.

| File | Before which step |
|---|---|
| `skills/brainstorming/SKILL.md` | handing the written design to the human partner for approval (after the builder check). The pointer must also be reached on the short path for small changes. If one line cannot cover both paths, a second line in this file is acceptable and is listed like the others *(my call)*. |
| `skills/writing-plans/SKILL.md` | the execution handoff, where the human partner is asked to review the plan |
| `skills/finishing-a-development-branch/SKILL.md` | its first step. Both execution skills end here, so one pointer covers both. |

- The exact wording and position of each pointer is tuned with `superpowers:writing-skills`. Each carries a fixed marker phrase the pointer check can search for.
- `review/docs/pointers.md` lists each pointer with its file, its position and its reason.
- A check script under `review/` verifies that all three pointers are present. It runs after each rebase and as part of the tests.

**Rebasing.** `main` mirrors `obra/superpowers`, and `review` is rebased onto it. The fork currently has only the remote `origin`; the upstream remote has to be added. `review/docs/` documents the rebase steps.

## Installing the fork

Stage 1 includes a short guide in `review/docs/` for running both CLIs from the fork and for switching back. The builder works the commands out and verifies each by running it. Known facts:

- `claude` currently runs `superpowers@claude-plugins-official` 7.0.2. The fork's own marketplace is named `superpowers-dev` (`.claude-plugin/marketplace.json`), and `claude plugin marketplace add` accepts a local path.
- `codex` currently runs superpowers 7.1.0 from the `openai-curated` marketplace. `codex plugin marketplace add` accepts a local path or a Git source. The repo has `scripts/package-codex-plugin.sh` and `scripts/sync-to-codex-plugin.sh`.
- The fork and the official plugin share the name `superpowers`, so the guide must say how to keep the two from being active at once.

## Testing

- **Scripts:** tests with Node's built-in test runner under `tests/external-review/`, on fixture repositories: no config, each mode form, invalid config, each phase and turn, a worktree, the cap, a reopened phase, a missing artifact, each way a review file can be invalid.
- **Skill behavior,** with `superpowers:writing-skills`:
  - without the config file, a session behaves as upstream in all three phases;
  - with it, the author announces the review at each phase end, including late in a long session;
  - the reviewer writes only the review file;
  - the author stops on each stop condition and never treats an invalid review as approval;
  - on the small-change path the author asks once and follows the answer;
  - a P2 fix that changes an approved spec reopens the spec phase.
- **Pointer check:** fails when a pointer is removed.

**Done when** Alex can run a real feature through all three phases without typing a path, and a project without the config file behaves as before.

## Left to the builder

- Script names, the state script's exact rules and its JSON shape.
- The wording of the skill, of the two role files and of the three pointers, within the rules above.
- The one-line severity definitions.
- The layout of the install guide and the rebase notes.
- The commit message of a review commit follows the project's own conventions.

## Carried forward to later stages

Not part of stage 1, recorded so the shared parts stay compatible:

- Stage 2: the harness starts the reviewer in the background (`codex exec`, reviews took up to 7 minutes in sonic), validates the review file with the same check, and compares a fresh reviewer session per round with a resumed one before settling on either.
- Stage 3: the reviewer is always the other CLI. Whether the Codex sandbox can start `claude -p` needs a throwaway test first.
