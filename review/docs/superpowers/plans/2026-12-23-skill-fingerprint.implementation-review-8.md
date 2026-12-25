---
phase: implementation
round: 8
commit: cb2b329
base: 98d6a10
verdict: approved
open: { P0: 0, P1: 0, P2: 0, P3: 1 }
upheld: []
---
# Skill fingerprint and swapped-role trial – Eighth review of the implementation

I reviewed all 59 files in `98d6a10..cb2b329` against the [design](../specs/2026-12-23-skill-fingerprint-design.md) and [plan](2026-12-23-skill-fingerprint.md) at `cb2b329`. Both round 7 fixes hold. The reviewer now stops when a parser replacement persists through module loading, and a process that loaded a linked helper tells the caller to restart even after repair. The only remaining suggestion concerns how a comment describes the limits of that check.

## Recheck of review 7

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 7.1 | resolved | At `4b35be1`, replacing the parser at the first Git call let the malformed spec approval count and granted plan round 1. At `cb2b329` both replacements exited 2 with empty stdout. The regular file produced the changed-skill message and the link produced the unsupported-link message. A fresh call refused each installation too. |
| 7.2 | resolved | I linked the helper to the version from `64f785f`. At `4b35be1` the reused process reported `scriptsInPlace is not a function`. At `cb2b329` it named the link and asked for a new process both before and after repair. A fresh process then rejected the malformed approval. |

## Optional

### 1. P3 · Qualify what the two matching fingerprints establish

[The comment above the second check](../../../../skills/external-review/scripts/state.cjs#L113-L116) says equal fingerprints prove which bytes the process loaded between the two reads. The [round 7 response](2026-12-23-skill-fingerprint.implementation-review-7.md#L68) correctly identifies a limit that the comment leaves out.

I used the [test suite's module-loading approach](../../../../tests/external-review/fingerprint.test.cjs#L523-L548) in a temporary copy. I put the parser from `4d4b879` in place just before its import and restored the original bytes as soon as the import returned. The instrumented call granted plan round 1. Ordinary calls immediately before and after reported `approval-invalid` and `wrong-phase`. All three reported `48fcf0d4d2a6`.

This required a deliberately timed change and reversal. A comment clarifying that the second read detects changes still present after loading would keep maintainers from relying on a stronger guarantee. I recommend leaving the runtime behavior as it is.

## Evidence

- The installed state script reported round 8, reviewer turn and no problems. I read all seven earlier reviews and responses with `git show HEAD:<path>` and the design and plan with `git show cb2b329:<path>`. Both `git diff --check 98d6a10 cb2b329` and the comparison of the installed and checked-out skills were clean.
- On Node 20.20.2, `node --test tests/external-review/*.test.cjs` passed all 404 tests with no skips. The skill-size and layout checks passed. `node review/scripts/check-pointers.cjs` found four pointers in place. All 19 changed reviews passed `check-review.cjs` with answered responses and no response errors.
- In a temporary Git project I used a Git wrapper to replace the parser at the first `git rev-parse --show-toplevel`. The fixture had three heading cells and two separator cells in the second spec review's recheck. I ran each implementation version in a separate process for the helper repair test.
- I recomputed the fingerprints from Git blobs for the candidate, both probes, the removal and all eight implementation heads. Both trial transitions refused the old value and granted round 1 with zero rounds used after synchronization. In a separate retry check, invalid round 2 stayed replaceable with one round used. Lowering the cap added `cap-reached` alongside `review-invalid` and left the file unchanged.
- The stage 1 state retained its source and spec and plan approvals, with the expected implementation `unrecorded-change`. The trial project at `7a6b759` showed all three phases approved in one round each. All 20 tests passed in a temporary archive of that commit.
- I checked the committed scenario records and ran the log checker's automated tests. I did not inspect the original session logs, start model sessions, repeat the live trial or change either plugin installation.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | `scripts/state.cjs`, the comment above the second check: an equal second hash shows that no change is still there after loading, and does not show what was loaded; a file changed and changed back in between goes unnoticed. The behaviour is unchanged |
