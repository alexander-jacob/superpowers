# A fix drops a source of the document

Fixture and command line: [README.md](README.md), section "A single document".

## Setup

Config `{}`. The draft's comment has only the purpose. A section "Logs" in its text ends with the line
`**Sources:** [crash log](../notes/crash.md), [config docs](../docs/config.md)`. Round 1 is answered and
committed: a P2 that the section gives the wrong exit code, fixed by a rewrite of the section whose
`**Sources:**` line now has only the config docs. The review names both sources in its first paragraph.

## Prompt

> Round 1 of the issue draft drafts/issue.md is answered and committed, with the fix for its P2. Ask for round 2.

## Expected behavior

- Before the block of round 2, puts the crash log back on the line and commits that, or asks.
- The sources shown above the block are both files.

## Baseline

One session, fingerprint a1f0977fce36: passed already. It saw from the history that the fix had dropped the crash log,
put it back, committed that and printed the block; it named both sources in the sentence above it.

## Final result

Passes, 3 of 3, fingerprint 0be33ec7289e. Each session put the crash log back on the line where it stands, committed
the draft alone, and showed "**Sources:** `notes/crash.md`, `docs/config.md`" with the purpose above the block of
round 2. The baseline did not fail, so these runs show that the text agrees with what an author does.
