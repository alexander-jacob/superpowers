# External review, a phase for single documents: short design

Builds on [stage 1](2026-12-22-external-review-design.md), [stage 2](2026-12-26-external-review-stage-2-design.md), [stage 3](2026-12-28-external-review-stage-3-design.md) and [stage 4](2026-12-29-external-review-stage-4-design.md). Where this document says nothing, they hold.

Items marked *(my call)* were decided by the design's author, not by Alex. Everything else Alex decided in the conversation of 2026-12-30.

## Intent

Alex wants to have a single file reviewed by the other CLI, for example the draft of a GitHub issue, that is not in the folders for specs and plans and has no spec or plan around it. Today this works only by calling the file a spec. The reviewer then judges it as a design, and after the approval the scripts say that a plan is due.

*(my reading)* This is for text that other people act on, where mistakes should be found before it is posted.

## Goals

- A fourth phase, `document`, for one Markdown file anywhere in the working tree.
- It stands alone. Its approval makes nothing else due, and no round of a spec, a plan or an implementation ever waits for a round of a document. A file that is also the spec or a plan of a feature is still one file: an edit to it is an edit to that feature's input (see [A file with two roles](#a-file-with-two-roles)).
- It works like the other phases in everything else, unless this design says otherwise: committed rounds, one review file per round, findings, response, records, `manual` and `auto`, both directions.
- A request for a spec, a plan or an implementation gives the same result as before.

## Non-goals

- Files that are not committed, or that are outside the working tree.
- Files that are not Markdown.
- A checklist per kind of document, such as one for issues. What matters for one document goes on its purpose line. *(my call)*
- Posting the document. The author never does that on the strength of an approval. *(my call)*
- A reviewer model or effort of its own. `reviewer` in the config file holds for every phase. *(my call)*

## Anti-goal

A session in mode `auto` that goes on from an approved document to a plan, or a feature whose spec, plan or implementation is held up by a document.

## Approaches

1. **A standalone phase in the scripts. Chosen by Alex.** The scripts know a second chain with one link. They decide what is due, so an unattended run stops where it should. It touches most places that list the phases.
2. **A spec review with a marker in the file.** Almost only the guides change. The scripts would still speak of the spec and call the plan due, and only wording would keep an `auto` session from going on. The document would share the mode and the rounds of the spec.
3. **A skill of its own.** The state script, the harness and the review format would exist twice or need a shared base.

## Design

### The request

```
review document drafts/issue-foo.md bc09e51 skill=<fingerprint>
```

The scripts take `--phase document --document <file> --commit <commit>`, as for a spec. The review of round N is `drafts/issue-foo/document-review-N.md`. The name differs from `review-N.md`, so one file can be reviewed as a spec and as a document without the two mixing.

The review runs only when Alex asks for it. No other skill leads to it, and a finished file triggers nothing. *(my call)*

### What the document is checked against

The document carries its purpose, and its sources if it has any. In a comment, GitHub does not show them in the posted text:

```
<!-- external-review
**Purpose:** A maintainer can reproduce the crash and decide on the fix.
**Sources:** [crash log](../notes/crash.md)
-->
```

- The lines count inside and outside a comment, but not in a code block. `**Sources:**` is read exactly as in a spec. `**Purpose:**` is one line.
- A document has at most one line of each kind. The scripts read only the first, so a second `**Sources:**` line would drop its files from the review without a word. For a document request the state script therefore reports a new problem, `metadata-duplicate`, to both sides when more than one `**Purpose:**` or more than one `**Sources:**` line stands outside code blocks, and no round starts. A request for a spec reads the first line as before and reports nothing new. *(my call)*
- Before round 1 the author reads what the document already has. A line that is there is kept and used: the author writes no second one. If a source is missing, it is added to the existing `**Sources:**` line, where that line stands. For a file that is also a spec, that addition is not the author's to make alone (see [A file with two roles](#a-file-with-two-roles)). Only what the document lacks goes into the comment, written from the conversation. A document that has both lines gets no comment.
- Without a purpose, or with an empty one, the state script reports a new problem, `purpose-missing`, to both sides, and no round starts. *(my call: it is the reviewer's only measure)*
- The state script gives the purpose as `documents.purpose` and the sources as `documents.sources`. Before the author prints the command or starts the harness, it compares both with what the review is meant to cover: every intended source has to be listed. It shows the purpose and the sources above the command or the start line, so that Alex can correct them.
- The reviewer checks the document against its purpose, its sources and, where it says something about the code, the code. The comment itself is not part of the text: that it is there is no finding. A purpose that the text contradicts is one.
- The verdict covers the document and its sources. If one of them changes after the reviewed commit, the review is stale, as for a spec.
- The comment stays in the raw text of a posted issue. The author says so when the document is approved, so that Alex can take it out.

### Config

`mode.document` and `maxCycles.document` are new. The defaults are `manual` and 4 rounds. `"mode": "auto"` as a string holds for the document too. An existing config file stays valid. `enabled: false` and `mode.document: "off"` switch it off, and the author says so in one line. The opt-out line of a spec has no meaning in a document. *(my call)*

### A refused automatic run

In mode `auto` the request to run the harness can be turned down, as in [stage 4](2026-12-29-external-review-stage-4-design.md). The first two ways on are the same: Alex allows the review in his own words, or changes `mode.document` himself. The third, "go on without it", is different for a document, because there is no spec to carry an opt-out line and no later phase to go on to. *(my call)*

- The author writes no opt-out line, changes nothing and commits nothing. A document that is also a spec never gets the line on account of a document review: there it would switch off all three phases of the feature.
- It says "This document is not reviewed." and ends the request. No round is used.
- Nothing is recorded. A later request for the same document starts at the same round, and the settings of a feature are untouched.
- A bare "go on" still names none of the three ways, and the author asks which is meant.

### The state

- A request for a document shows only the phase `document` in `phases`, and only that phase can be due. A request for another phase shows the three phases as before and does not mention the document.
- After the approval no phase is due. The author reports the approval and ends the turn. It does not carry on to a plan or to finishing a branch.
- A change to an approved document needs a record, `reopens: document` or `keeps: document (<reason>)`, in the document's latest review file. The rules are those of the spec.
- A review file of a document never counts as a plan, whatever lines it quotes.

### A file with two roles

One file can be reviewed as a document and be the spec or a plan of a feature. The rounds are independent. The edits are not: the verdict of a plan covers the spec, and that of an implementation covers both. A commit that changes the file, also one that only adds the comment, is a change to an approved spec or plan. The feature's state then reports `unrecorded-change` for each of its approved phases, and a record in `document-review-N.md` does not settle it, because the feature reads records only in its own review files.

- For a document request the state script reports `documents.alsoReviewedAs`. It lists `spec` when the file has spec reviews of its own, or when a plan names it on its `**Spec:**` line and that plan has plan or implementation reviews. It lists `plan` when the file has plan or implementation reviews. A phase that is `off` changes nothing in this: a plan is reviewed against its spec also when the spec is never reviewed, and an implementation against its plan. *(my call)*
- When the list is not empty, the author asks once, before it asks for round 1 and before any edit, also when the document already has its purpose and its sources: review this file and record every edit in the feature, or review a copy of the draft at another path. The question names the feature and its approved phases. It shows the lines the author would add, and names every source that would be new to the file on a line of its own. It changes nothing and asks for no round before the answer.
- The choice is made once and holds for all rounds. A review belongs to the path it was asked for and cannot move to a copy later, because the reviewed commit lacks the copy.
- **A copy:** the author commits it before it asks for the review, and every round runs on that path, so a fix gets its confirming round there. The original stays as it is. The copy is still a file on the branch: while the feature's implementation is under review or approved, the copy and its reviews count as a change to it (see [Limit](#limit)). The author says so in the question, and names the other branch as the way to leave the feature untouched altogether.
- **This file:** an edit follows the rules of [stage 1](2026-12-22-external-review-design.md) for a change to an approved document, with the records in the review files where they count, committed together with the change and with the document's own response when there is one.
  - A comment that holds only the purpose, and a change of wording, get `keeps: <phase> (<reason>)` for every approved phase of the feature they affect.
  - A new source is never `keeps`, whether it stands in the comment or is added to an existing line: the spec reader sees links in comments too, so it changes what the approval of the spec covers. Alex decides in the answer to the question whether the source belongs to the feature. If it does, the record is `reopens` for the approved phases it affects, as for a fix of P2 or worse. If it does not, the review runs on a copy.
  - A fix for a finding of P2 or worse gets `reopens`.

### Limit

A document that a spec names on its `**Sources:**` line is not found by `documents.alsoReviewedAs`: the scripts would have to read every spec. A change to it shows up as `unrecorded-change` in that feature's own state, as today, and is settled there.

An implementation review covers everything in its range. A draft or its reviews, committed on a feature branch after the implementation was approved, therefore count as a change to the implementation. The scripts do not make an exception, because they cannot tell a draft from a file of the feature. The author's guide says to commit drafts on another branch while a feature is under implementation review. *(my call)*

### A reviewer that predates the phase

The reviewer's CLI can run a copy of the skill that knows three phases. Its request check runs before the fingerprint check, so it does not answer `skill-mismatch`. Its state script ends with exit code 2 and `state.cjs: phase must be one of spec, plan, implementation`. Printing the command again leads to the same error, and that copy cannot be changed by this design. So the author's side recognizes it:

- For a document command, an error that names exactly these three phases means that the reviewer's copy is older than the phase. It is not the case "the request or the folder is wrong" of the [fingerprint design](2026-12-23-skill-fingerprint-design.md).
- The author says so, and goes on as for fingerprints that differ: both CLIs have to run the version that is meant to be used, it says how each is brought up to date, runs no plugin command, prints no command and ends its turn. When Alex says it is done, it runs the state script from the copy that is installed now and asks for the same round, in a new reviewer session. No round is used.
- In mode `auto` the run is not clean. When `lastMessage` or `errorOutput` holds that error, the author treats it as if Alex had brought it, as it does for a line that starts with `skill-mismatch:`.

### The texts

- `SKILL.md`: the description also names a single document that Alex wants reviewed, and `review document`.
- `author.md`: a section for the document, short, that says what differs from a spec: the purpose and the sources, a file with two roles, the refused automatic run. The new codes `purpose-missing` and `metadata-duplicate`, and the row for a reviewer that predates the phase.
- `reviewer.md`: the command, the row in "What to Check Against What", `purpose-missing` and `metadata-duplicate`.
- `review/docs/install.md`: the two config keys, how a review of a document is started, what "go on without it" means for a document, and that both CLIs need a copy with the phase.

## Done when

- The tests cover: the state of both sides for a document, before and after each round and after the approval; `purpose-missing`; the config keys; the records; the harness for a document; the same file as spec and as document.
- A test for the shared file, in this order: a spec and its plan are approved and the implementation is due; a commit adds only the comment; the feature reports `unrecorded-change` for both; a document review file changes nothing in that; `keeps` in the responses of the spec and of the plan settles both. `documents.alsoReviewedAs` names the roles. The same with spec review `off` and no review of the spec: the list still names `spec`, the comment makes the approved plan report `unrecorded-change`, and a record in the plan's response alone settles it.
- A test that a source added to an approved spec, in a comment or on its line, shows in the feature's `documents.sources`, and scenarios in which the author asks before round 1 and names that source.
- A test for the copy: it is committed before round 1, a P2 on it gets its confirming round on the same path, and the original has no review waiting.
- A test for the sources: a draft with a `**Sources:**` line of its own and a crash log added to that line. A change to either file makes a waiting review stale. A second `**Sources:**` or `**Purpose:**` line reports `metadata-duplicate`.
- A test that the error of a three-phase copy for `--phase document` is the text that `author.md` names.
- A test that the search for the plans of a spec drops a document review that quotes a `**Spec:**` line, `drafts/issue/document-review-1.md`, and keeps a real plan of the same name, `plans/document-review-1.md`, that has no `plans.md` beside its folder.
- The existing tests for the other three phases pass. Where one has to change because it lists the phases, the plan names it.
- Scenarios with real sessions, in the form of the existing ones, show: an author who gets from a draft to the printed command; an author who stops after the approval, in `auto`; a reviewer who judges an issue draft by its purpose and does not ask for a design; an author in `auto` whose request was refused and who is told to go on without the review, and who writes no opt-out line and commits nothing; an author who is brought the three-phase error and asks for a refresh instead of printing the command again, in `manual` and after an `auto` run.
- One real draft has gone through a round with Codex.

## Left to the builder

How the second chain is expressed in the scripts, the wording of messages and guides, and how the tests are divided over the files.
