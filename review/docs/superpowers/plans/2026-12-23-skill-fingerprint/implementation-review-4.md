---
phase: implementation
round: 4
commit: 92552ce
base: 98d6a10
verdict: changes-required
open: { P0: 0, P1: 0, P2: 2, P3: 1 }
upheld: []
---
# Skill fingerprint and swapped-role trial – Fourth review of the implementation

I reviewed the 52 files in `98d6a10..92552ce` against the [design](../../specs/2026-12-23-skill-fingerprint-design.md) and [plan](../2026-12-23-skill-fingerprint.md) at `92552ce`. Both round 3 reproductions now stop before the reviewer gets a turn. Two issues remain. A reused Node process can count an invalid review after a refresh, and the round 3 response carried the earlier approvals over a new installation rule.

## Recheck of review 3

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 3.1 | resolved | At `ff6f135` the versioned sibling changed the review path. At `92552ce` the CLI exited 2 with empty stdout and named the linked state module. The in-process call with the explicit root refused both sibling layouts. |
| 3.2 | resolved | Linking the checker to `4d4b879` now stops the state CLI before round 2. With a current checker linked to a copy containing the older parser, both commands exited 2 and named the link. |

## Before approval

### 1. P2 · After a refresh, computeState can report the new fingerprint while validating with the old parser

[`lib/state.cjs` lines 8–19](../../../../../skills/external-review/scripts/lib/state.cjs#L8-L19) load the parser and other modules once. [Lines 225–239](../../../../../skills/external-review/scripts/lib/state.cjs#L225-L239) check paths and fingerprint the files on disk on every call. Replacing the folder at the same path leaves the old functions in memory. This affects the [in-process interface](../2026-12-23-skill-fingerprint.md#L85-L96). The documented CLI starts a fresh process and gave the correct result.

1. I made a copy of `92552ce` with only `scripts/lib/review-file.cjs` taken from `4d4b879`. With one answered P2 in a temporary project, the author's first `computeState` call reported `2ea6363cb9cf` and requested round 2.
2. I replaced the entire skill folder at the same path with an ordinary copy of `92552ce`, with no links. The next call reported `21f0ded40035` and requested round 2. Only then did I write the fixture review, with three heading cells, two separator cells and a resolved row for 1.1.
3. I asked again in the same process, requiring the module again by path, and compared the result with a fresh `node scripts/state.cjs` call in that same copy.

| Author call | Fingerprint | Review valid | Rounds used | Problems |
|---|---|---|---|---|
| Reused process | `21f0ded40035` | true | 2 | none |
| Fresh CLI | `21f0ded40035` | false | 1 | `review-invalid` |

The reused reviewer also returned `author-turn` where the fresh reviewer could replace the file. The refresh happened **before** the new request, outside the [limit on reviews already under way](../../specs/2026-12-23-skill-fingerprint-design.md#L25).

Have the in-process entry point refuse to compute a state when the scripts have changed since they were loaded, with an instruction to start a fresh process, or run the calculation in a fresh process. Add a same-path replacement test that requires agreement with the CLI or a stop before a turn is granted.

### 2. P2 · The round 3 response kept both approvals after a P2 fix changed the installation rules

The [round 3 response](implementation-review-3.md#L62-L66) records `keeps` for the spec and plan. The [new design rule](../../specs/2026-12-23-skill-fingerprint-design.md#L50) changes which installations can run. I linked only `scripts/lib/state.cjs` to an identical second copy, with identical dependencies. At `ff6f135` the matching request got round 1 without a problem, as the test at that commit required. At `92552ce` it exited 2 with no JSON. The [new tests](../../../../../tests/external-review/fingerprint.test.cjs#L235-L252) require that refusal.

The [record rules](../../../../../skills/external-review/author.md#L237-L269) and [P2 scenario](../../../../../tests/external-review/scenarios/p2-reopens-spec.md#L20-L27) require reopening both phases for a substantive spec change made for a P2, even when the plan file stays unchanged. The state script currently reports both phases approved and neither reopened. The new restriction therefore went straight to implementation review.

Record `reopens: spec, plan` in this round's response. In a separate fixture I verified that this later record makes the spec due first and marks both phases reopened, without editing the earlier response. Reconcile the [plan's link handling](../2026-12-23-skill-fingerprint.md#L95) with the new precondition on the scripts when reviewing those documents.

## Optional

### 3. P3 · The link diagnostic says an internal target is outside the skill

[`scriptsInPlace`](../../../../../skills/external-review/scripts/lib/fingerprint.cjs#L24-L35) checks whether the resolved path equals the original path. With `scripts/lib/documents.cjs` pointing to `documents-v1.cjs` in that same directory, the error said the target was outside the skill. The [test](../../../../../tests/external-review/fingerprint.test.cjs#L297-L305) requires that wording. I got the same message for a link between two text files under `scripts/`.

Describe the restriction directly, for example “Links under scripts/ are unsupported”, and keep both paths. Use the same wording in both startup checks and the [install guide](../../../install.md#L101) so someone repairing a copy knows that moving the target inside the folder still leaves a link.

## Evidence

- The installed state script reported round 4, reviewer turn and no problems. I read all three earlier reviews with their responses from `HEAD` and both documents with `git show 92552ce:<path>`. `git diff --check 98d6a10 92552ce` and `diff -rq` between the installed and checked-out skills were clean.
- On Node 20.20.2, `node --test tests/external-review/*.test.cjs` passed 380 of 380 with no skips. Both skill-size and layout checks passed. `node review/scripts/check-pointers.cjs` found four pointers. All 12 changed review files passed `check-review.cjs` with answered responses and no response errors.
- The stage 1 state retained its source and spec and plan approvals, with the expected implementation `unrecorded-change`. The trial project at `7a6b759` showed all three phases approved with one round each. All 20 tests passed in a temporary archive of that commit.
- I recomputed the fingerprints from Git blobs for the candidate, both probes, the removal and all four implementation heads. Both probe transitions refused the old value and allowed round 1 with zero rounds used after synchronization. Lowering the cap in the invalid round 2 fixture added `cap-reached` alongside `review-invalid`.
- I used temporary copies and Git fixtures. I checked the committed scenario records and ran the log checker's automated tests. I did not inspect the original session logs, start new model sessions, repeat the live trial or change either plugin installation.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | `lib/state.cjs` remembers the hash of its `scripts` folder when it is loaded; `computeState` compares it with the folder as it is now, before anything else, and throws `the skill folder cannot be used: the scripts below <dir> changed since they were loaded, start a new process`. Tests in `fingerprint.test.cjs`: the folder replaced at the same path between two calls of one process (the second call throws, a new CLI call works), and a changed text file between two calls (no error, new fingerprint). The design states the rule for a process that keeps the scripts loaded |
| 2 | fixed | The records below reopen both phases. The design has the rule in full now (anything below `scripts/` that is a link is refused, wherever it leads, why, and that it is a rule about installations); the plan's line on links agrees with it, and a new section "After the implementation review" records what the review changed in the scripts. Alex granted 2 further rounds for the spec and 1 for the plan |
| 3 | fixed | The message is `the skill folder cannot be used: <file> is a link (<target>), and links below scripts/ are not supported`, in both scripts and in `lib/fingerprint.cjs`; the install guide uses it and says that the scripts have to be plain files, also when the target lies inside the folder |

reopens: spec, plan
