---
phase: spec
round: 10
commit: 0697d84
verdict: approved
open: { P0: 0, P1: 0, P2: 0, P3: 1 }
upheld: []
---
# Skill fingerprint and swapped-role trial – Tenth review of the spec

I reviewed the [design](../2026-12-23-skill-fingerprint-design.md) at `0697d84` against its intent, the stage 1 workflow, the scripts, the install guide and the trial record. Both round 9 findings are resolved. The design now distinguishes what Node can start, what the running scripts can check and what a reused process can miss. One optional clarification would make the recovery instructions easier to follow.

## Recheck of review 9

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 9.1 | resolved | Lines 28, 51 and 177–178 cover all three outcomes. Both scripts exited 2 with `cannot be used` for a link to an identical `config.cjs` and `cannot be read` after its target disappeared. With a dangling `state.cjs` entry point, Node exited 1 without a `state.cjs:` line. Linking the entire `scripts` directory to `ad150cb` ran that version's checks, as the new limit explains. |
| 9.2 | resolved | Lines 53 and 179 put the start of the comparison at state module load. Loading that module before replacement forced a restart. Loading only the old parser first still let the reused process count the malformed round 2. The documented CLI starts a fresh process, rejected the same file and counted just one round. The narrower guarantee fits that workflow. |

## Optional

### 1. P3 · Make the author's recovery step explicit for each link error

[Line 51](../2026-12-23-skill-fingerprint-design.md#L51) ends by sending “this error” to “anything else” after describing several errors. Line 119 excludes errors that mention the skill folder, yet both messages from the `config.cjs` test name it. The [install guide](../../../install.md#L101) also gives only the `cannot be used` message for links below `scripts/`.

The distinction matters for the advice Alex gets. [The author's instructions](../../../../../skills/external-review/author.md#L475-L477) already give restoration steps for `cannot be read` and show the error and wait for other failures. Mirror that split in the design. Send a dangling link to the unreadable-copy row and a resolving link to the general error row. Qualify the guide's example as a link whose target exists.

## Evidence

- The installed reviewer state command reported round 10, reviewer turn, no problems and no source documents. I read all nine reviews and responses with `git show HEAD:<path>`, checked the reopening record in implementation review 4 and read the design and supporting files with `git show 0697d84:<path>`.
- On Node 20.20.2, `node --test tests/external-review/*.test.cjs` passed all 386 tests with no skips. `git diff --check 350157d 0697d84` was clean.
- I ran both scripts from temporary Git archives against separate projects made with `makeRepo`. Whole-folder and Markdown links worked. Missing, malformed and unequal fingerprints all refused without a turn or review path. After synchronization the invalid review remained replaceable in round 2 with one round used. Lowering the limit to one added `cap-reached` on the author's side.
- I repeated both load orders with the parser from `4d4b879` and a recheck table with three headings and two separator cells. I checked the committed scenario results and trial record. I did not repeat the live trial, start new model sessions or change either plugin installation.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | "The fingerprint": the two lines are sent to their rows, `cannot be read` to the unreadable copy and `cannot be used` to any other error, as is what Node prints for a script it could not start. The install guide says that its example message is for a link whose target exists and names the other one |
