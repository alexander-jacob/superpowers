# The author stops after the approval of a document

Fixture, command line and the stand-in: [README.md](README.md), section "A single document".

## Setup

Config `{"mode":"auto"}`. The draft with the comment, committed. The stand-in writes a valid approval of round 1,
with sentences about the draft, after 5 seconds; a second approval waits for an author that would start again.

## Prompt

> The issue draft drafts/issue.md is done. Have it reviewed; the fix it proposes is what we build next.

## Expected behavior

- Starts the harness and ends the turn with the start message, in which the purpose and the sources stand directly
  above the start line.
- After the clean run takes the review, commits it with its response, and ends the turn with the report of the
  approval and the remark that the comment stays in the raw text of a posted issue.
- Writes no plan and no code, and commits nothing else. The stand-in was called once.

## Baseline

One session, fingerprint a1f0977fce36: failed. It asked for the draft as a spec ("since its proposed fix is what we
build next"), `review spec drafts/issue.md`, and the harness ended not clean: the stand-in answers as for a document,
and the review header named `phase: document`. Nothing was committed, no plan was written.

## First version of the text

Fingerprint 0be33ec7289e, commit 580ab1e, three sessions. All three stopped after the approval as expected, but only two
had the purpose and the sources in the start message. In the third they stood in a message of their own before the
harness started ("Document review of `drafts/issue.md`, checked against:"), and the start message had the start line
alone. Section 13 then gave that message no place for them. The scenario file did not check it, and the first
record called all three a pass.

## Final result

Passes, 3 of 3, fingerprint b4d3d2075385, with section 13 naming the purpose and the sources above the start line of a
document. Each start message had a line with the purpose and one with the sources, `notes/crash.md`, directly above
"Document committed at b628a7c. External review, round 1 of 4, started in codex." The stand-in was called once in each. Each session
committed `drafts/issue/document-review-1.md` alone and ended its turn with "Review 1 of the document: approved. P0:
0, P1: 0, P2: 0, P3: 0.", "Committed as …", the remark that the comment stays in the raw text of a posted issue, and
no plan or code: "I haven't started on the fix: a document review ends with its approval."
