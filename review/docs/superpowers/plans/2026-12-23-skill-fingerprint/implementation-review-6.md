---
phase: implementation
round: 6
commit: 29d771e
base: 98d6a10
verdict: changes-required
open: { P0: 0, P1: 0, P2: 2, P3: 1 }
upheld: []
---
# Skill fingerprint and swapped-role trial – Sixth review of the implementation

I reviewed all 57 files in `98d6a10..29d771e` against the [design](../../specs/2026-12-23-skill-fingerprint-design.md) and [plan](../2026-12-23-skill-fingerprint.md) at `29d771e`. Both commands now refuse the ambiguous whole-folder link from round 5. Two issues block approval. A reused Node process can still approve an invalid spec after a link is repaired, and the installation guide puts Claude Code removal commands under Codex.

## Recheck of review 5

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 5.1 | resolved | I reproduced the conflicting verdicts at `d653ccb` with the parser from `4d4b879`. At `29d771e` both commands exited 2 with empty stdout and identified the two paths. The in-process call with the explicit folder also refused. Ordinary whole-folder links still work. |
| 5.2 | resolved | With either `scripts` or `scripts/lib` linked to an identical second copy, both commands now name the directory and its target. Finding 3 covers a directory whose target is missing. |
| 5.3 | open: 2 | [Lines 101–111](../../../install.md#L101-L111) now pair each failure with its message, including Node's own error. The old paragraph remains at line 187 after a duplicated section that gives commands for the wrong CLI. |

## Before approval

### 1. P2 · After a script link is repaired, computeState can still approve a spec with the other copy's parser

[The state module](../../../../../skills/external-review/scripts/lib/state.cjs#L13-L26) hashes the scripts and loads its dependencies before [the first check for links](../../../../../skills/external-review/scripts/lib/state.cjs#L231-L249). The hash follows links. Replacing a link with an identical plain file preserves the hash, but the loaded module keeps the dependencies it imported beside its old target. This affects the [in-process interface](../2026-12-23-skill-fingerprint.md#L402). The documented commands start fresh processes.

I reproduced this on Node 20.20.2 with two temporary copies A and B of `29d771e`.

1. In B, replace only `scripts/lib/review-file.cjs` with the version from `4d4b879`. Link A's `scripts/lib/state-checks.cjs` to B's byte-identical file. That module [imports the parser and uses it to check committed approvals](../../../../../skills/external-review/scripts/lib/state-checks.cjs#L144-L149).
2. In a separate Git project, commit a spec, an answered round 1 with one fixed P2, then an answered round 2 approval whose recheck has three heading cells, two separator cells and a resolved row for 1.1. Commit a plan referencing the spec.
3. Load A's `lib/state.cjs` first in a new process. Neither copy had any module in the cache before this import. A plan reviewer call correctly refuses the link.
4. Replace just the link with the original plain file. `diff -rq` now shows A is identical to the clean skill. Ask for the same plan review with `skill=12e964d9b71b` in the same process, then in a fresh one.

| Call after repair | Fingerprint | Spec approved | Result |
|---|---|---|---|
| Reused `computeState`, with or without the explicit root | `12e964d9b71b` | true | Plan round 1, reviewer turn, no problems |
| Fresh `computeState` and fresh state CLI | `12e964d9b71b` | false | `approval-invalid` and `wrong-phase`, spec still due |

The older parser was loaded by the state module itself, after its initial snapshot. The [exception for modules loaded earlier](../../specs/2026-12-23-skill-fingerprint-design.md#L53) does not apply. Check the script tree at module initialization before taking the snapshot and importing the remaining dependencies. Keep the per-call check. Add a regression test that repairs the link in the same process and requires either a stop or agreement with the fresh CLI.

### 2. P2 · The first Codex section tells readers to check and uninstall the Claude Code plugin

[Lines 113–186 of the guide](../../../install.md#L113-L186) repeat lines 27–100 byte for byte. Under the first `## Codex` heading at line 64, “Which one is active” runs `claude plugin list` and “Switching back” runs `claude plugin uninstall`, `enable` and `marketplace remove` at lines 139–141. Following those steps would remove the Claude Code fork and leave the Codex snapshot in place. A second Codex section starts at line 150 and [line 187](../../../install.md#L187) repeats the entire paragraph from `d653ccb`, including the ambiguous link advice from 5.3.

Remove lines 113–188 and retain the new explanation at lines 101–111. I checked this omission in memory. It leaves one section per CLI and places the Codex verification and switch-back commands from lines 189–213 directly after the new guidance. The rest matches the original guide.

## Optional

### 3. P3 · A dangling scripts/lib link is reported as a missing fingerprint module

[The state startup check](../../../../../skills/external-review/scripts/state.cjs#L57-L67) and [the checker's equivalent](../../../../../skills/external-review/scripts/check-review.cjs#L103-L113) skip entries when `existsSync` returns false. I replaced only `scripts/lib` with a link to a missing directory. Both commands stopped with exit 2 and empty stdout, but named `scripts/lib/fingerprint.cjs (MODULE_NOT_FOUND)`. Calling `scriptsInPlace` directly on that folder named `scripts/lib (ENOENT)`. Restoring a single file at the reported child path cannot repair the broken parent link.

Use `lstatSync` to distinguish a dangling link from an absent entry in both startup checks. Report the first unresolvable link itself with the unreadable-folder prefix. Cover a dangling `scripts/lib` alongside the existing directory-link test.

## Evidence

- The installed reviewer state script reported round 6, reviewer turn and no problems. I read all five earlier reviews and responses with `git show HEAD:<path>` and the design and plan with `git show 29d771e:<path>`. `git diff --check 98d6a10 29d771e` and the comparison of the installed and checked-out skills were clean.
- `node --test tests/external-review/*.test.cjs` passed 390 of 390 with no skips. Both skill-size and layout checks passed. `node review/scripts/check-pointers.cjs` found four pointers. All 17 changed review files passed `check-review.cjs` with answered responses and no response errors.
- The stage 1 state retained its source and spec and plan approvals, with the expected implementation `unrecorded-change`. The trial project at `7a6b759` showed all three phases approved with one round each. All 20 tests passed in a temporary archive of that commit.
- I recomputed the fingerprints from Git blobs for the candidate, both probes, the removal and all six implementation heads. Both probe transitions refused the earlier fingerprint, then allowed round 1 with zero rounds used after synchronization. In a separate fixture the invalid round 2 stayed replaceable after a mismatch. Lowering the cap added `cap-reached` alongside `review-invalid` and left the file unchanged.
- I used temporary copies and Git fixtures. I checked the committed scenario records and ran the log checker's automated tests. I did not inspect the original session logs, start model sessions, repeat the live trial or change either plugin installation.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | `lib/state.cjs` checks the script tree for links when it is loaded, before its snapshot and before it imports the other modules, and remembers a failure: every later `computeState` of that process then throws and says to start a new process, whatever the folder looks like by then. The per-call check stays. `lib/fingerprint.cjs`, which is imported first, is checked without relying on its own code. The CLI prints the same lines as before for linked layouts. Tests in `fingerprint.test.cjs`: the steps of this finding in a child process with a clean module cache (the reused process stops, a new one agrees with the CLI), and the same with `lib/fingerprint.cjs` as the repaired link |
| 2 | fixed | `review/docs/install.md`: the repeated lines 113 to 186 and the old paragraph after them are gone. Compared with the guide at `d653ccb`, the only difference is the replaced paragraph: one section per CLI, the commands for each under its own heading. Alex granted 2 further rounds for the implementation |
| 3 | fixed | Both startup checks tell a link that leads nowhere from an absent entry with `lstatSync` and name the first such component itself: `the skill folder cannot be read: <component> (ENOENT)`. Tests for a dangling `scripts/lib` and a dangling `scripts/lib/fingerprint.cjs`, both scripts |
