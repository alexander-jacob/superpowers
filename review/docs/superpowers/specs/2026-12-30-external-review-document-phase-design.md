# External review, a phase for single documents: short design

Builds on [stage 1](2026-12-22-external-review-design.md), [stage 2](2026-12-26-external-review-stage-2-design.md), [stage 3](2026-12-28-external-review-stage-3-design.md) and [stage 4](2026-12-29-external-review-stage-4-design.md). Where this document says nothing, they hold.

Items marked *(my call)* were decided by the design's author, not by Alex. Everything else Alex decided in the conversation of 2026-12-30.

## Intent

Alex wants to have a single file reviewed by the other CLI, for example the draft of a GitHub issue, that is not in the folders for specs and plans and has no spec or plan around it. Today this works only by calling the file a spec. The reviewer then judges it as a design, and after the approval the scripts say that a plan is due.

*(my reading)* This is for text that other people act on, where mistakes should be found before it is posted.

## Goals

- A fourth phase, `document`, for one Markdown file anywhere in the working tree.
- It stands alone. Its approval makes nothing else due, and no spec, plan or implementation ever waits for a document.
- It works like the other phases in everything else: committed rounds, one review file per round, findings, response, records, `manual` and `auto`, both directions.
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

- The lines count inside and outside a comment, but not in a code block. `**Sources:**` is read exactly as in a spec. `**Purpose:**` is one line, and the first one counts.
- The author writes the comment from the conversation before round 1, and shows the purpose above the command or the start line, so that Alex can correct it.
- Without a purpose, or with an empty one, the state script reports a new problem, `purpose-missing`, to both sides, and no round starts. *(my call: it is the reviewer's only measure)*
- The state script gives the purpose as `documents.purpose`.
- The reviewer checks the document against its purpose, its sources and, where it says something about the code, the code. The comment itself is not part of the text: that it is there is no finding. A purpose that the text contradicts is one.
- The verdict covers the document and its sources. If one of them changes after the reviewed commit, the review is stale, as for a spec.
- The comment stays in the raw text of a posted issue. The author says so when the document is approved, so that Alex can take it out.

### Config

`mode.document` and `maxCycles.document` are new. The defaults are `manual` and 4 rounds. `"mode": "auto"` as a string holds for the document too. An existing config file stays valid. `enabled: false` and `mode.document: "off"` switch it off, and the author says so in one line. The opt-out line of a spec has no meaning in a document. *(my call)*

### The state

- A request for a document shows only the phase `document` in `phases`, and only that phase can be due. A request for another phase shows the three phases as before and does not mention the document.
- After the approval no phase is due. The author reports the approval and ends the turn. It does not carry on to a plan or to finishing a branch.
- A change to an approved document needs a record, `reopens: document` or `keeps: document (<reason>)`, in the document's latest review file. The rules are those of the spec.
- A review file of a document never counts as a plan, whatever lines it quotes.

### Limit

An implementation review covers everything in its range. A draft or its reviews, committed on a feature branch after the implementation was approved, therefore count as a change to the implementation. The scripts do not make an exception, because they cannot tell a draft from a file of the feature. The author's guide says to commit drafts on another branch while a feature is under implementation review. *(my call)*

### The texts

- `SKILL.md`: the description also names a single document that Alex wants reviewed, and `review document`.
- `author.md`: a section for the document, short, that says what differs from a spec, and the new code `purpose-missing`.
- `reviewer.md`: the command, the row in "What to Check Against What", and `purpose-missing`.
- `review/docs/install.md`: the two config keys, and how a review of a document is started.

## Done when

- The tests cover: the state of both sides for a document, before and after each round and after the approval; `purpose-missing`; the config keys; the records; the harness for a document; the same file as spec and as document.
- The existing tests for the other three phases pass. Where one has to change because it lists the phases, the plan names it.
- Scenarios with real sessions, in the form of the existing ones, show: an author who gets from a draft to the printed command; an author who stops after the approval, in `auto`; a reviewer who judges an issue draft by its purpose and does not ask for a design.
- One real draft has gone through a round with Codex.

## Left to the builder

How the second chain is expressed in the scripts, the wording of messages and guides, and how the tests are divided over the files.
