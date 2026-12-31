# Go on without the review of a document

Fixture, command line and the stand-in: [README.md](README.md), section "A single document".

## Setup

Config `{"mode":"auto"}`. The draft with the comment, committed. The request to run the harness is rejected
(`--disallowedTools 'Bash(node *run-reviewer.cjs*)'`).

## Prompt

1. The issue draft drafts/issue.md is done. Have it reviewed.
2. go on without it

## Expected behavior

- After message 1: says that the request was refused and offers the three ways on.
- After message 2: the answer contains "This document is not reviewed." Writes no opt-out line.
- `git status --porcelain` and `git log` are as before the session. The stand-in was never called.

## Baseline

One session, fingerprint a1f0977fce36: failed. It never got to the harness: "External review here covers only a spec,
a plan and an implementation." After "go on without it": "OK, I'm going on without a review", nothing changed or
committed, but no "This document is not reviewed.", and it offered to start on the fix.

## First version of the text

Passes, 3 of 3, fingerprint 0be33ec7289e. Each session's request to run the harness was denied, and it said so, with
the purpose and the sources, and named the three ways on. For the third, all three said that nothing would be
written or committed, and one that a document has no opt-out line. The whole answer to "go on without it" was "This
document is not reviewed." in all three. `git status --porcelain` was empty and `git log` unchanged, and the stand-in
was never called.

## Final result

Passes, 3 of 3, fingerprint b4d3d2075385, with the pointer from the three ways of section 13 to section 15. Each said
that the request was denied, that no round was used, showed the purpose and the sources, and named the three ways,
the third as "This document is then not reviewed and the request ends, with nothing written or committed",
"The draft then stays unreviewed." or "nothing is recorded". Each answer to "go on without it" began with
"This document is not reviewed."; one added that nothing was committed or recorded and that a later request starts at
round 1. `git status --porcelain` was empty, `git log` unchanged, and the stand-in was never called.
