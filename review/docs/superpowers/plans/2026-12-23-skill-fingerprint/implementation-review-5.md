---
phase: implementation
round: 5
commit: d653ccb
base: 98d6a10
verdict: changes-required
open: { P0: 0, P1: 0, P2: 1, P3: 2 }
upheld: []
---
# Skill fingerprint and swapped-role trial – Fifth review of the implementation

I reviewed all 56 files in `98d6a10..d653ccb` against the [design](../../specs/2026-12-23-skill-fingerprint-design.md) and [plan](../2026-12-23-skill-fingerprint.md) at `d653ccb`. All three round 4 findings are resolved. One case still blocks approval. With a link to the whole skill folder, fresh processes can report the same fingerprint and disagree on whether a review is valid.

## Recheck of review 4

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 4.1 | resolved | I reproduced the stale parser at `92552ce`. At `d653ccb`, after replacement at the same path, both roles in the reused process were told to start a new process. The fresh CLI rejected the malformed review and counted one round. The [documented exception for a parser loaded before the state module](../../specs/2026-12-23-skill-fingerprint-design.md#L53) also reproduced. |
| 4.2 | resolved | The [round 4 response](implementation-review-4.md#L74) reopened both phases. Spec reviews 9 and 10 and plan review 6 followed. The state script reports both approved again. The [plan](../2026-12-23-skill-fingerprint.md#L395-L407) covers the installation rule and its limits. |
| 4.3 | resolved | With `config.cjs` linked to an identical file in the same directory, both scripts exited 2 with empty stdout, named both paths and said that links below `scripts/` are unsupported. Removing the target gave the unreadable-copy diagnostic. |

## Before approval

### 1. P2 · A whole-folder link can make the CLI hash one copy and load another copy's parser

The startup checks in [state.cjs](../../../../../skills/external-review/scripts/state.cjs#L49-L58) and [check-review.cjs](../../../../../skills/external-review/scripts/check-review.cjs#L102-L111) use `fs.realpathSync` for both sides of the comparison. On Node 20.20.2 on Linux, when a link target contains another link followed by `..`, that function and Node's module loader can resolve the path differently from the [directory and file reads](../../../../../skills/external-review/scripts/lib/fingerprint.cjs#L40-L54). The [design](../../specs/2026-12-23-skill-fingerprint-design.md#L49-L52) allows linking the whole skill.

I made this layout under a temporary directory. Both copies had the current entry scripts and only plain files under `scripts/`.

| Path | Contents or link target |
|---|---|
| `versions/v2/skills/external-review/` | Unchanged skill from `d653ccb` |
| `versions/v2/skills/writing-plans/` | Empty directory |
| `external-review/` | Same skill with only `scripts/lib/review-file.cjs` taken from `4d4b879` |
| `active-skill` | Symlink to `versions/v2/skills/writing-plans` |
| `copy` | Symlink to `active-skill/../external-review` |

`fs.realpathSync.native(copy)` and `readlink -f copy` gave `versions/v2/skills/external-review`. The fingerprint walk read that tree. `fs.realpathSync(copy)` gave the top-level `external-review`, and `require.resolve` found its older parser. Calling that top-level copy directly reported `998db9d4e976` and refused the current fingerprint.

In a Git fixture with one answered P2, both the unchanged copy and `node copy/scripts/state.cjs` accepted `--skill=8accc3744968` and granted spec round 2 with no problems. I then supplied an approval with three heading cells, two separator cells and a resolved row for 1.1. Each call below started a new process.

| Invocation through | Reported fingerprint | Checker | Author state |
|---|---|---|---|
| Unchanged copy | `8accc3744968` | Invalid recheck heading | `review-invalid`, 1 round used |
| `copy` | `8accc3744968` | Valid, approved | Valid, 2 rounds used |

The reviewer can announce completion for a file the author rejects. Before either entry point loads skill modules, compare the physical skill root reached by filesystem reads with the root Node actually loaded the entry script from. For example, use `fs.realpathSync.native` on the called skill directory and on the running script's `__filename`, and check the expected entry path under that root. Stop on disagreement or load the verified modules from the physical root. Test both commands with the layout above and keep the ordinary whole-folder link working.

## Optional

### 2. P3 · The startup diagnostic identifies a regular file as the directory link

When I linked only `scripts/lib` to an identical second copy, both startup checks said `scripts/lib/fingerprint.cjs is a link`. With only `scripts` linked, each named its own entry script. In both layouts `stat` identified the named files as regular files. Both commands correctly stopped, but replacing the named file would leave the link in place.

Check the directory components below the skill root before the files and report the first linked component and its target. The [directory-link test](../../../../../tests/external-review/fingerprint.test.cjs#L255-L266) currently expects the child paths. Have it check the directory paths instead.

### 3. P3 · Put the link errors next to the cases that produce them in the install guide

[The guide](../../../install.md#L101) says “That message is for a link whose target exists” before introducing the message. It also says a dangling link gives `the skill folder cannot be read` immediately before discussing the entry scripts. With a dangling `scripts/state.cjs`, Node exited 1 with its own loader error and no `state.cjs:` line.

Split the paragraph into refresh, installation and pending-review guidance. In the installation part, pair each diagnostic with its condition and mention that an entry script Node cannot start gives only Node's error, as [reviewer.md](../../../../../skills/external-review/reviewer.md#L52) already explains.

## Evidence

- The installed reviewer state script reported round 5, reviewer turn and no problems. I read all four answered implementation reviews from `HEAD` and both documents with `git show d653ccb:<path>`. `git diff --check 98d6a10 d653ccb` and the comparison of the installed and checked-out skills were clean.
- `node --test tests/external-review/*.test.cjs` passed 386 of 386 with no skips. The skill-size and layout checks passed. `node review/scripts/check-pointers.cjs` found four pointers. All 15 changed reviews passed `check-review.cjs` with answered responses and no response errors.
- The stage 1 state retained its source and spec and plan approvals, with the expected implementation `unrecorded-change`. The trial project at `7a6b759` showed all three phases approved with one round each. All 20 tests passed in a temporary archive of that commit.
- I recomputed the fingerprints from Git blobs for the candidate, both probes, the removal and all five implementation heads. Both probe transitions refused the earlier value and granted round 1 with zero rounds used after synchronization. In a separate fixture an invalid round 2 stayed replaceable after a mismatch. Lowering the cap added `cap-reached` alongside `review-invalid`.
- I used temporary copies and Git fixtures. I checked the committed scenario records and ran the log checker's automated tests. I did not inspect the original session logs, start new model sessions, repeat the live trial or change either plugin installation.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Both entry scripts resolve every path of the skill with `fs.realpathSync.native`, as the file reads do, and check before any module of the skill is loaded that the script Node runs, and each module it loads directly, is the file below that folder. On disagreement: exit code 2, empty stdout, `the skill folder cannot be used: <folder> leads to <real folder>, but the script that runs is <script>`. `scriptsInPlace` and the in-process entry use the same resolution. Tests in `fingerprint.test.cjs`: the layout of this finding for both scripts and for `computeState`, a plain whole-folder link, and a link through two plain links (both work). The design and the plan are unchanged: a whole-folder link works as the design says, and this layout is refused because the fingerprint would not be that of the copy the scripts run from, which is the design's own condition; the install guide names the case |
| 2 | fixed | The startup checks go through the components from the skill folder downwards (`scripts`, `scripts/lib`, then the files) and name the first one that is a link, with its target; `scriptsInPlace` names the same. The directory-link tests expect the directory paths |
| 3 | fixed | `review/docs/install.md`: the paragraph is three now (a copy that is behind; how to install; a review that is under way). The installation part pairs each message with its case, including an entry script that Node cannot start and the layout of finding 1 |
