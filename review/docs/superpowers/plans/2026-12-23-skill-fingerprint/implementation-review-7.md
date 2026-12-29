---
phase: implementation
round: 7
commit: 4b35be1
base: 98d6a10
verdict: changes-required
open: { P0: 0, P1: 0, P2: 1, P3: 1 }
upheld: []
---
# Skill fingerprint and swapped-role trial – Seventh review of the implementation

I reviewed all 58 files in `98d6a10..4b35be1` against the [design](../../specs/2026-12-23-skill-fingerprint-design.md) and [plan](../2026-12-23-skill-fingerprint.md) at `4b35be1`. All three round 6 cases are resolved. One issue blocks approval. If the reviewer's parser changes during the state command, the CLI can grant a plan review using a parser the reported fingerprint never covered.

## Recheck of review 6

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 6.1 | resolved | I reproduced the false approval at `29d771e` with the parser from `4d4b879`. At `4b35be1`, after I repaired the link to `state-checks.cjs`, the reused process required a restart with either form of the call. A fresh CLI reported `approval-invalid` and `wrong-phase`. |
| 6.2 | resolved | The [guide](../../../install.md#L64-L137) has one section per CLI. The Codex verification and removal commands follow the new guidance. Compared with `d653ccb`, only the paragraph at line 101 changed. |
| 6.3 | resolved | For dangling links at `scripts/lib` and `scripts/lib/fingerprint.cjs`, both commands exited 2 with empty stdout and named the broken component itself with `ENOENT`. |

## Before approval

### 1. P2 · The CLI can load a different parser after computing the reviewer's fingerprint

[The CLI](../../../../../skills/external-review/scripts/state.cjs#L104-L110) checks the script tree and takes the fingerprint, then [opens the request](../../../../../skills/external-review/scripts/lib/request.cjs#L86-L102), which runs several Git commands. Only afterwards does it load the state module and its parser. It calls `completeState` directly, so even a link detected by [the new load-time check](../../../../../skills/external-review/scripts/lib/state.cjs#L16-L23) goes unreported. This breaks the [requirement that the fingerprint describe the running copy](../../specs/2026-12-23-skill-fingerprint-design.md#L49-L51) within a single fresh reviewer process.

I used the [broken approval fixture](../../../../../tests/external-review/fingerprint.test.cjs#L395-L412) from round 6. The committed spec approval has three heading cells and two separator cells in its recheck table. The author and project stayed unchanged throughout.

1. Start a plan reviewer request from a clean copy of `4b35be1` with `--skill=b850ed2993a3`.
2. On the first open of the temporary project's `.git/HEAD`, atomically replace only the reviewer's `scripts/lib/review-file.cjs` with the regular file from `4d4b879`. I used Linux `inotify` to time the rename, with unmodified Node and Git and no pause.
3. Compare the output with fresh requests using the same arguments before and after the replacement.

| Parser replacement | Reported fingerprint | Result |
|---|---|---|
| None | `b850ed2993a3` | Spec approval invalid, `approval-invalid` and `wrong-phase` |
| During the command, 10 of 10 runs | `b850ed2993a3` | Spec approved, reviewer turn for plan round 1, no problems |
| Before the command | `2b14cb6146a1` | `skill-mismatch`, no turn or review path |

I repeated step 2 with a link to the same parser in a second complete copy. All ten runs granted plan round 1. A fresh invocation exited 2 and named the unsupported link. The timing window is narrow, but neither stable installation permits the review that the intervening call authorizes.

Keep the early return for a mismatch. For a matching request, after loading the remaining modules and before using them to decide the turn, check the script tree again and compare the current fingerprint with the one in `opened.state.skill`. Stop on a link or a change and require a fresh invocation. A deterministic regression test can pause the first `git rev-parse --show-toplevel` in a temporary wrapper, replace the parser and resume Git. I also reproduced the regular-file case that way.

## Optional

### 2. P3 · A repaired link to an older fingerprint helper hides the restart instruction

[The state module](../../../../../skills/external-review/scripts/lib/state.cjs#L17-L22) records a fault when the fingerprint helper is linked. [Line 251](../../../../../skills/external-review/scripts/lib/state.cjs#L249-L261) calls that helper's `scriptsInPlace` before checking the recorded fault.

In a fresh process I loaded `lib/state.cjs` from a temporary copy with only `lib/fingerprint.cjs` linked to the helper from `64f785f`. That version exports `fingerprint` and lacks `scriptsInPlace`. I restored the current plain file and verified the copy with `diff -rq`. Both before and after repair, `computeState` threw `TypeError: scriptsInPlace is not a function`. A fresh CLI worked. The reused process correctly grants no turn, but the error omits the [instruction to restart](../../specs/2026-12-23-skill-fingerprint-design.md#L53).

When a load fault was recorded and the helper lacks the check, report the stored fault with the restart instruction before calling it. Include a helper without that export in the [repair tests](../../../../../tests/external-review/fingerprint.test.cjs#L459-L471).

## Evidence

- The installed reviewer state script reported round 7, reviewer turn and no problems. I read all six earlier reviews and responses with `git show HEAD:<path>` and the design and plan with `git show 4b35be1:<path>`. `git diff --check 98d6a10 4b35be1` and the comparison of the installed and checked-out skills were clean.
- On Node 20.20.2, `node --test tests/external-review/*.test.cjs` passed 395 of 395 with no skips. Both skill-size and layout checks passed. `node review/scripts/check-pointers.cjs` found four pointers. All 18 changed reviews passed `check-review.cjs` with answered responses and no response errors.
- The stage 1 state retained its source and spec and plan approvals, with the expected implementation `unrecorded-change`. The trial project at `7a6b759` showed all three phases approved with one round each. All 20 tests passed in a temporary archive of that commit.
- I recomputed the fingerprints from Git blobs for the candidate, both probes, the removal and all seven implementation heads. Both probe transitions refused the earlier fingerprint, then granted round 1 with zero rounds used after synchronization. In a separate fixture the invalid round 2 stayed replaceable after a mismatch. Lowering the cap added `cap-reached` alongside `review-invalid` and left the file unchanged.
- I used temporary copies and Git fixtures. I checked the committed scenario records and ran the log checker's automated tests. I did not inspect the original session logs, start model sessions, repeat the live trial or change either plugin installation.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | `scripts/state.cjs`: for a request that was not refused, once every remaining module is loaded and before any of them is used, the script tree is checked for links again, the skill folder has to lead where it led, and the fingerprint is taken again; a link, a load fault recorded by `lib/state.cjs` or another value ends the run with exit code 2, empty stdout and `the skill folder cannot be used: the skill changed while the command ran, run it again`. The hash before loading equals the hash after it, so what was loaded in between is what was hashed. `lib/request.cjs` and `lib/git.cjs` are loaded after the first hash too, and no module of the skill is loaded later. The refusal for a mismatch stays where it was. `scripts/check-review.cjs` checks its script tree for links again before it validates. Tests in `fingerprint.test.cjs` with a `git` wrapper that replaces the parser at the first `git rev-parse --show-toplevel`, by a regular file and by a link, on the fixture with the malformed approval: the run stops, and a new call gives `skill-mismatch` or the line for the link. Not covered, as before any check of this kind: a file changed and changed back between the two hashes, and a change before the first hash or after the second check |
| 2 | fixed | `computeState` reports the fault recorded at load time, with the link and the instruction to start a new process, before it calls anything of the helper. The repair tests have the case of a helper that exports only `fingerprint`, before and after the repair |
