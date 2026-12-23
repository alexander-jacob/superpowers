# External review, stage 1 (manual mode): design

**Amended by:** [`2026-12-23-skill-fingerprint-design.md`](2026-12-23-skill-fingerprint-design.md) adds the `skill=<fingerprint>` argument at the end of the review command and the problem code `skill-mismatch`.

**Sources:** [`review/docs/prompts/2026-12-22-initial.md`](../../prompts/2026-12-22-initial.md)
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

The reviewer never sees the brainstorming conversation. "The request" therefore means the spec's own intent section and the documents the spec links as its source. Before round 1, the author makes sure the spec names its source documents, where they exist as files in the repository, on one line that starts with `**Sources:**` *(the line's form is my call)*. The files linked on that line are the spec's reference documents (see [Stale reviews](#stale-reviews)). A spec without that line has none. Alex's own approval remains the check against what was said in the conversation *(my call, confirmed by Alex)*.

One round of a phase:

1. The author commits the artifact and tells Alex the exact command to run in the reviewer CLI, and in which folder.
2. Alex runs it. The reviewer writes review file N and nothing else.
3. Alex tells the author session that the review is done.
4. The author processes the review. This step is the same for every verdict:
   1. validate the review file and check that neither the artifact nor its reference documents have changed since the reviewed commit, in commits, in the index or in the working tree (see [Stale reviews](#stale-reviews));
   2. check the [stop conditions](#when-the-author-stops-and-asks);
   3. verify each finding, then fix, reject or decline it;
   4. confirm once more that the artifact and its reference documents are the same in the review's commit and in the current `HEAD`, then append the response to the review file, also when there are no findings;
   5. read the diff that is about to be committed and confirm that every change to the artifact belongs to a decision recorded in the response, then commit the review, the response and the fixes together in one commit.
   Whenever the author has waited for Alex during this step, for a stop condition or for any other question, it repeats check 1 before it does anything else. Things can change while it waits.
5. If the verdict was `approved`, the phase is over once that commit exists, and only then does the author go on to Alex's approval or to finishing. Otherwise the next round starts at step 1 with that commit.

Until the commit in step 4 exists, it is the author's turn and the phase is not approved. An approval that is only an untracked file would be lost when the work moves to a worktree.

Rules:

- **Strict end.** A phase ends only on a review whose own verdict is `approved`, after the author has committed it with its response. There is no "approved after corrections". Every fix of a P2 or worse gets a confirming round.
- **A cycle is one review.** `maxCycles.spec: 4` means at most four reviews of the spec.
- **The author does not pause** for Alex's go-ahead between reading a review and fixing. Alex has seen the review, because he triggered the step. The author stops only for the [stop conditions](#when-the-author-stops-and-asks).
- **The author verifies before changing anything.** It checks each finding against the document or the code. It may reject a finding with a reason.
- **P3 findings never block.** The author fixes or declines each one with a reason. No confirming round is needed for them. A review with only P3 findings is therefore always `approved`.
- **Alex still approves** the spec and the plan himself, after the reviewer's approval. This is the approval step superpowers already has. If Alex asks for changes at that point, the author asks him in one line whether the changed document needs another external round, and records the answer (see [Stale reviews](#stale-reviews)).
- **A later phase can reopen an earlier one.** When the author changes an approved spec or plan because of a finding of P2 or worse in a later phase, the earlier phase is reopened: the changed document gets a new review round in its own phase, with the next round number, before the later phase continues. One fix can reopen both the spec and the plan. Then the spec is reviewed first, the plan is reviewed against the revised spec, and the later phase resumes at the commit that results. These rounds count against the earlier phase's cap, and the author checks that cap before it asks for a reopened round. P3 fixes and wording changes never reopen a phase. See [the author's response](#the-review-file) for how a reopening is recorded.
- **Small changes: ask once.** `brainstorming` has a short path for small changes, where Alex approves a short design in the conversation and the document is written afterwards. On that path the author asks once: "External review is on for this project. Run it for this small change?" A yes means the change follows the project config in every phase, from the start: the short design document is reviewed like any spec if the spec phase is not `off`, and the later phases follow their own settings. With `spec: off`, `plan: off` and `implementation: manual`, a yes means that only the implementation phase is reviewed. The author asks only when at least one phase is not `off`. In a disabled project it does not ask. A no skips external review for this change in all phases, and the author says so. The author records the no in the short design document, as a visible line with a fixed marker (`<!-- external-review: off -->`) *(the marker is my call)*. The plan links its spec, so a fresh author session finds the decision at every later phase end. The next feature follows the project config again.
- **Nothing to review.** When a phase is due but its artifact does not exist, for example no plan or no feature branch at the finishing step, the author says what is missing and asks Alex how to proceed. It never skips silently and never invents an artifact.
- **Additional, not a replacement.** Superpowers' own reviews (builder check, plan self-review, task reviews, final whole-branch review) run as before. For the implementation, the external review starts after the final whole-branch review and before `finishing-a-development-branch` does anything.
- **A phase set to `off`** is announced in one line ("External review is off for the plan") and the workflow carries on.
- **A disabled project** (`"enabled": false`) is announced in one line at each phase end ("External review is disabled for this project") and the workflow carries on as upstream. The author asks for no review and commits nothing on its own.
- **Documents are committed before execution starts.** Upstream leaves the plan uncommitted in the main checkout, and an execution worktree then does not contain it. So when the implementation phase is not `off`, the author commits the plan Alex approved, and the spec if it is not committed yet, at the plan's phase end and before any execution branch or worktree is created. The commit must contain the plan as Alex approved it. The plan pointer runs before the handoff in which Alex reads the plan, so a change he asks for there is committed too, before execution starts. This holds also when the plan phase is `off`, and it uses up no plan review round. Before it asks for an implementation review, the author checks that the plan and its linked spec exist in the commit to be reviewed. If one is missing, it stops and asks Alex.
- **Config edits are settled before execution starts.** A tracked config file is copied into a new worktree as it was committed, and that copy wins there (see [The config file](#the-config-file)). An edit Alex has made to the file but not committed, such as a changed `enabled`, would be reversed in the execution worktree without a word. So at the plan's phase end, before it decides whether to commit the plan, the author checks whether a tracked config file has staged or unstaged changes against `HEAD`. This check runs whenever a config file exists, also when it says `"enabled": false`. If there is any such change, the author shows Alex the versions that differ, stops and asks. Alex settles it by committing or reverting his edit, and the author goes on only when index, working tree and `HEAD` agree. Every change counts, also one that leaves the settings as they are, such as a reformatted file or a staged edit that the working copy has taken back. Such an edit would not change what a new worktree does, but it would stop the first implementation review when execution stays in this checkout, and Alex should hear of it now and not then. There is no third way: an edit kept uncommitted while execution stays in this checkout would not be reversed, but it would block the implementation review later, because a tracked config file is part of the implementation artifact and neither side accepts uncommitted changes to it *(my call)*. The author never changes, stages or commits the config file itself. Only this one difference counts. A linked worktree whose committed config differs from the main worktree's is a deliberate override and stays as it is. An untracked config file needs no check, because a new worktree then has no copy of its own and falls back to the main worktree's file *(checking the whole file, not only the implementation mode, is my call)*.
- **`auto` in stage 1.** Until stage 2 exists, the author says in one line that automatic mode is not available yet and runs the phase manually *(my call)*.

What Alex sees in the author session:

```
Spec committed at bc09e51. External review, round 1 of 4.
In codex, in /home/alex/projects/foo, run:
    $superpowers:external-review review spec docs/superpowers/specs/2026-12-22-foo-design.md bc09e51
Tell me when it's done.
```

and after the review:

```
Review 1 is valid: changes-required, P2: 3, P3: 1.
Verified 4 findings: 3 fixed, 1 rejected (reason in the review file).
Committed review and spec as 6ab1c31.
Round 2 of 4. In codex, run:
    $superpowers:external-review review spec docs/superpowers/specs/2026-12-22-foo-design.md 6ab1c31
```

When the config has a `reviewer` entry for the reviewer CLI, the author adds one line with the configured model and effort as a reminder, because a command typed inside a running reviewer session cannot change them. It also recommends a new reviewer session for each round. Alex decides whether to follow either *(my call, confirmed by Alex)*.

The command always states the whole request, so the reviewer side never has to guess it *(my call)*:

```
$superpowers:external-review review <phase> <document> <commit>
$superpowers:external-review review implementation <plan> <base>..<head>
```

- The word `review` fixes the role. `<document>` is the spec for the spec phase and the plan for the other two. Alex pastes the line and types nothing.
- The reviewer finds the spec of a plan from the plan's `**Spec:**` header line, which `writing-plans` requires. It does not rely on which files the current branch touched, because the feature branch is often created after the spec and the plan were committed, and the two documents can carry different dates.
- `<base>` is the commit the feature branch started from. The author takes the merge base that superpowers' own whole-branch review used. If it is not known or not unique, the author asks Alex before round 1. The base stays the same in all rounds of a feature.
- The reviewer checks the request against the repository before it starts: the commits exist, `<head>` or `<commit>` is the current `HEAD`, the artifact and its reference documents exist in that commit, the round is the expected one and the artifact has no uncommitted changes. The reviewer reads the documents as they are in that commit, never a copy from another checkout. If not, it refuses and says why.

### When the author stops and asks

- A phase needs a further round and its cap is used up. This covers the last allowed review being `changes-required`, even if the author has already fixed everything, and a reopened phase with no rounds left. The author asks before it requests the round. Alex can grant more rounds in the session or raise the number in the config file.
- The reviewer upholds a finding of P2 or worse that the author rejected. This stops at once: a third round will not settle a disagreement that two did not, and Alex is the arbiter. The author records Alex's ruling in its response (see [The review file](#the-review-file)).
- A finding contradicts a decision Alex made (in the spec, or earlier in the conversation).
- The review file is missing or invalid, or the config file is invalid. Neither ever counts as approval, and an invalid config never counts as "off". The author says what is wrong and repeats the command. See [Retrying an invalid review](#retrying-an-invalid-review).
- An approved artifact changed without a record, or the artifact changed between the reviewed commit and the author's turn. See [Stale reviews](#stale-reviews).

### The config file

`.superpowers.review.json` in the project root. Without it, superpowers behaves as upstream. "Project root" always means two places, see **Worktrees** below.

```json
{
  "enabled": true,
  "mode": { "spec": "manual", "plan": "manual", "implementation": "manual" },
  "maxCycles": { "spec": 4, "plan": 4, "implementation": 6 },
  "reviewer": {
    "codex":  { "model": "…", "effort": "…" },
    "claude": { "model": "…", "effort": "…" }
  }
}
```

- `enabled` is `true` or `false` and defaults to `true`. With `false`, external review is off in all phases, whatever `mode` says, and the other settings stay in the file for switching back on. Everywhere this document says a phase is `off`, a disabled project counts as all three phases `off`. Only the announcement differs (see [The cycle](#the-cycle)). The file is still checked: an invalid file stops the author also when it says `"enabled": false`.
- `mode` is either one value for all phases (`"mode": "manual"`) or one value per phase. Values: `manual`, `auto`, `off`.
- `maxCycles` defaults to 4 / 4 / 6. Under the strict rule, wave 4 in sonic would have needed at least 3 spec reviews, exactly 3 plan reviews and at least 4 implementation reviews.
- `reviewer` is optional and holds one entry per reviewer CLI, so that the file covers both directions: `codex` applies when `claude` writes and `codex` reviews, `claude` when the roles are swapped (stage 3). The entry names are `codex` and `claude` *(my call)*. The reviewer is always the other CLI, so the author uses the entry that is not its own. Each entry is optional, and so are `model` and `effort` inside it. What is missing falls back to that CLI's own defaults. The values are passed to the reviewer CLI as they are and are not checked against a list of known models *(my call)*. In manual mode the author only shows them as a reminder. The file cannot set the author's own model, because the author session is already running when it reads the file.
- A missing key takes its default, and a phase missing from a per-phase `mode` is `manual` *(my call)*. An unknown key or value makes the file invalid.
- **Worktrees:** the file is looked up in the current worktree's top folder first and then in the main worktree's. Otherwise an uncommitted config file would silently switch the feature off inside a worktree *(my call)*. This two-place lookup is part of the activation check itself, so each [pointer](#hook-points) names both places. A file in the current worktree wins. When the file is tracked, a new worktree starts with the committed version, not with uncommitted edits from the checkout it was created in. The rule "Config edits are settled before execution starts" in [The cycle](#the-cycle) covers that. If the local file is invalid, the author stops and does not fall back to the main worktree's file.

### The review file

A fixed header, then free prose in the project's document language. The header keys and values are always English.

```
---
phase: plan
round: 2
commit: f427a0f
base: 0ff1650            # implementation reviews only
verdict: changes-required
open: { P0: 0, P1: 0, P2: 2, P3: 1 }
upheld: []               # for example ["1.3", "1.10"]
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
| `base` | implementation reviews only: the start of the reviewed range |
| `verdict` | `approved` exactly when `open` has no P0 to P2 and `upheld` is empty, otherwise `changes-required`. A reviewer that cannot finish writes no file. |
| `open` | number of numbered findings in this review per severity |
| `upheld` | earlier findings the author rejected and this reviewer still holds at P2 or worse, as quoted strings of the form `"<round>.<number>"`, for example `["1.3", "1.10"]`. They are strings so that `1.1` and `1.10` stay distinct *(my call)* |

- Findings are numbered per review. Each has a heading of the form `### N. P<0-3> · <title>`, as in sonic, and carries evidence: a file and line, a reproduction or a counterexample.
- Severities run from P0 (worst) to P3 (optional), as used in the sonic reviews. The reviewer instructions define the four levels in one line each; the builder derives the wording from the sonic examples.
- From round 2 on, the review starts with a recheck of the previous round, before it lists new findings. The recheck is a table after a fixed marker line, with one row for every finding of the previous review *(the marker and the status words are my call)*:

  ```
  <!-- recheck -->
  | Finding | Status | Result |
  |---|---|---|
  | 1.1 | resolved | … |
  | 1.2 | open: 1 | The fix does not cover a rollback. |
  | 1.3 | accepted | The author's reason for rejecting holds. |
  | 1.4 | ruled | … |
  ```

  `Status` is one of:
  - `resolved`: the fix works;
  - `accepted`: the reviewer accepts the author's `rejected` or `declined`;
  - `ruled`: Alex accepted the rejection;
  - `open: N`: not resolved, because the fix failed or because the reviewer upholds the finding against a rejection. `N` is the number of the finding in this review that carries it on, so it counts in `open`.

  The `Result` column and all other text are free prose. Scripts read only the first two columns, never the prose. A review whose recheck lacks a row, or whose `open: N` points to no finding heading, is invalid.
- When Alex rules on an upheld finding, there are two outcomes:
  - **Alex accepts the rejection.** The finding is settled. The next reviewer gives it the status `ruled`, may say in its prose that it disagrees, and does not number it again or list it in `upheld`.
  - **Alex requires a fix.** The author fixes it, and the next reviewer checks the fix like any other. If the fix fails, the finding gets a new number and counts in `open`. It is not listed in `upheld`, because the dispute is over.

  The reviewer's verdict on everything else stays independent.
- A review is **valid** when the header parses, `phase` and `round` are the expected ones, `commit` (and `base` for the implementation) is what the author asked to have reviewed, `open` matches the finding headings, the recheck is complete from round 2 on, `upheld` lists exactly the rejected findings whose recheck status is `open: N` with a finding of P2 or worse, and `verdict` follows the rule in the table.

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
- A review without findings gets the marker and one line saying there was nothing to answer. The marker is what completes the round.
- When Alex rules on an upheld finding, the author adds the ruling to that finding's row in the response to the upholding review: `rejected` with "Ruling by Alex: rejection accepted, …", or `fixed` with "Ruling by Alex: fix required" and where the fix is.
- The fix commit is not written into the response, because the response is part of that commit. The next review's `commit` field names it.
- **Changes to approved phases.** When a fix changes the artifact or a reference document of a phase that is already approved, the response carries one record line per affected phase below the table *(the markers are my call)*:

  A fix for a P2 that changes the spec and the plan:

  ```
  reopens: spec, plan
  ```

  A P3 wording fix in the spec, made during the plan review:

  ```
  keeps: spec (wording only, the 5 MiB limit is unchanged)
  ```

  `reopens` is for a change that needs another round, which is every change made for a finding of P2 or worse. `keeps`, with a reason, is for a change that does not, such as a P3 wording fix. Each affected phase gets exactly one decision per response. If several fixes affect the same phase, it is `reopens` as soon as one of them needs a new round. The same lines, in a response appended to a phase's latest review, record what Alex decided after his own changes. A reopening is settled by the next review of the reopened phase. [Stale reviews](#stale-reviews) says which phases a change affects.
- Earlier review files, with their responses, are the whole history a fresh reviewer needs. The author never edits the reviewer's text above the marker.

### Working out the state

A script reports, as JSON, everything both sides need: the config, the feature's documents, the phase, the round, the commit to review, the merge base for the implementation, the earlier review files, how many rounds are left, and whose turn it is.

- A phase is approved when its latest review is `approved`, is committed with an author response, no later response reopens it, and it is not stale. The phase under review is the first of spec, plan, implementation that is not `off` and not approved.
- It is the reviewer's turn when the latest review file of that phase is committed with an author response, or when there is none yet. It is the author's turn when a valid review has no committed response, whatever its verdict.
- Both sides give the script the request: the author from its session, the reviewer from the command. The script checks the request against the repository and never discovers a feature by itself.
- A small-change document that carries the opt-out marker has external review off in all phases.

### Stale reviews

A verdict covers the artifact and its reference documents at the reviewed commit and nothing later.

| Phase | Artifact | Reference documents |
|---|---|---|
| `spec` | the spec | the files on the spec's `**Sources:**` line |
| `plan` | the plan | the spec |
| `implementation` | everything on the branch except this feature's spec, plan and review files | the spec and the plan |

The reference documents count whether or not their own phase is reviewed. A plan reviewed against a spec is stale when the spec changes, also when the spec phase is `off`.

- **When the author takes a review,** before it changes anything:
  - The artifact and the reference documents must be identical at the review's `commit` and at the current `HEAD`. If not, the review is stale.
  - The artifact and the reference documents must have no staged and no unstaged changes. Comparing commits cannot see such edits, and committing a fix by path would carry them into the approved state. If there are any, the author leaves them untouched, stops and asks Alex.
  - A stale review counts as invalid for [a retry](#retrying-an-invalid-review). The author asks for the same round again, at the new commit.
  - A commit that touches neither the artifact nor a reference document does not make a review stale.
- **The check is repeated,** because the author's turn can include a wait for Alex, and a change made during that wait would otherwise become part of the approved state:
  - After every wait for Alex, the author repeats the checks above in full before it applies a fix or appends the response. A review that has become stale is retried like any other stale review, in the same round.
  - Immediately before it appends the response, the author compares the review's `commit` with the current `HEAD` once more, for the artifact and the reference documents. At that point the working tree holds the author's own fixes, so this is a comparison of commits only. The author's own changes are checked separately, in the diff. If the commits differ, the author does not append the response, leaves its uncommitted fixes as they are, stops and asks Alex. The moment matters, because a review file with a response can no longer be [retried](#retrying-an-invalid-review).
- **The response commit** contains only the review file, the response and the changes the response records. Its parent holds the artifact and the reference documents as they were reviewed. The author checks this in the diff before it commits (step 4 of [the cycle](#the-cycle)).
- **After approval:** the approved state is the artifact and its reference documents in the commit that carries the approving review and its response, including the P3 fixes recorded there. A later change to either needs a record line in an author response, `reopens: <phase>` or `keeps: <phase>` with a reason (see [The review file](#the-review-file)). The commit with the record becomes the new approved state. So a spec change made for an implementation finding needs a record for the spec, if its phase is reviewed, and one for the plan, whose reference changed.
- **Code:** a change to the implementation after its approved state always needs a new round. `keeps: implementation` is only possible for a change to a reference document.
- A plan commit does not make the spec's approval stale, because the plan is not a reference of the spec. Nor does a change to a file the spec does not name as a source.
- An approved phase whose artifact or reference changed without a record stops the author, who asks Alex.

### Retrying an invalid review

- The author never commits an invalid review and never edits it.
- On a retry, the reviewer finds a file at the round's path. It may replace that file only if the file is not committed and is invalid for the request, which includes a stale review that names an older commit. It refuses to touch a committed review, a file with an author response, or an uncommitted file that is valid. In that last case it is the author's turn.
- A retry keeps the round number and does not use up another round.

### The reviewer side

Invoked by Alex with the command the author printed (in Claude Code it starts with `/superpowers:external-review`). The reviewer:

- runs the state script with the request and reviews exactly that;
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

Three pointers in upstream files, each one inserted line that says: if `.superpowers.review.json` exists in this working tree's top folder or in the main worktree's, use `superpowers:external-review` before the next step. The pointer only tests that a file exists. Whether it is valid is the skill's business, so a broken file leads to a stop and never to upstream behavior.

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

- **Scripts:** tests with Node's built-in test runner under `tests/external-review/`, on fixture repositories:
  - config: none, each mode form, invalid, only in the main worktree, an invalid file in the linked worktree over a valid one in the main worktree;
  - switch: `"enabled": false` with per-phase modes set reports all phases off and keeps the modes, a missing `enabled` counts as `true`, a value other than `true` or `false` is invalid, an invalid file with `"enabled": false` is still invalid;
  - config edits before execution, with only implementation review set to `manual`: `enabled` committed as `false` and edited to `true`, and committed as `true` and edited to `false`, both stop at the plan handoff with the two versions shown and leave the file untouched, the handoff goes on after the edit is committed and after it is reverted, and "execution stays in this checkout" is not accepted as an answer. A reformatted file with the same settings stops too, as does `enabled: false` staged with the working copy restored to the committed `true`. An untracked config and a linked worktree with its own committed config pass;
  - reviewer settings: with entries for both CLIs the author on `claude` gets the `codex` entry and the author on `codex` the `claude` entry, a missing entry gives no reminder, an unknown CLI name and the old flat form (`"reviewer": { "model": … }`) are invalid;
  - turns: each phase, an `approved` review with one P3 that is not yet committed, the same after a switch to a new worktree (no extra round used);
  - verdict rule: a `changes-required` review with only P3 findings is invalid;
  - recheck: an `approved` review whose recheck says `open: N` without such a finding is invalid, as is one with a missing row, while a round whose fixes all worked and that has no new findings passes;
  - identifiers: `"1.1"` and `"1.10"` in `upheld` each point to their own earlier finding;
  - rulings: an accepted rejection is `ruled` and stays closed, a required fix that fails is numbered again and blocks approval without appearing in `upheld`;
  - range: an implementation review with the wrong `base` is invalid;
  - request: a reviewer on a branch that touches neither document, with a plan dated differently from its spec;
  - plan `off` with implementation `manual`: the plan is committed at the handoff, is present in a linked worktree's commit and no plan round is used, and a request whose head lacks the plan or the spec is refused;
  - sources: a change to a file on the spec's `**Sources:**` line while a spec review is pending makes it stale (same round again), a change to an unrelated note does not;
  - stale: a code commit between the reviewed commit and the author's turn, a staged and an unstaged edit to the reviewed document, a spec change while a plan review is pending with the spec phase `off`, an unrelated commit (not stale), a plan commit after spec approval (not stale), a recorded `keeps`, an unrecorded change to an approved spec;
  - changes during a wait: a commit that changes a file on the `**Sources:**` line while the author waits for Alex makes the review stale (same round again, no response appended), an unrelated commit during the wait passes, and a change found by the comparison just before the response is appended stops the author with no response written;
  - reopening: one response that reopens spec and plan, a reopened phase with no rounds left, the order spec, plan, then implementation;
  - retry: a malformed file and a well-formed file naming the wrong commit can be replaced, a valid or committed one cannot;
  - a small-change opt-out is honored by a fresh author while the next feature follows the config;
  - a small change with `spec: off`, `plan: off` and `implementation: manual`, answered with yes: the approved documents are committed and only the implementation is due for review;
  - the cap and a missing artifact.
- **Skill behavior,** with `superpowers:writing-skills`:
  - without the config file, a session behaves as upstream in all three phases;
  - with it, the author announces the review at each phase end, including late in a long session;
  - the real pointer text, in a linked worktree, with the config only in the main worktree (review runs), with an invalid local file (stop) and with no file (upstream behavior);
  - the reviewer writes only the review file;
  - the author stops on each stop condition and never treats an invalid review as approval;
  - on the small-change path the author asks once and follows the answer, and does not ask in a disabled project;
  - with `"enabled": false` the author says so in one line at each phase end, asks for no review and otherwise behaves as upstream;
  - with the plan phase `off` and the implementation phase on, Alex asks for one change at the handoff and approves the revised plan: the execution worktree starts with that revision, and no plan review round was used;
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

- Stage 2: the harness starts the reviewer in the background (`codex exec`, reviews took up to 7 minutes in sonic), passes it the model and effort from the reviewer CLI's entry in the config, validates the review file with the same check, and compares a fresh reviewer session per round with a resumed one before settling on either.
- Stage 3: the reviewer is always the other CLI. Whether the Codex sandbox can start `claude -p` needs a throwaway test first.
