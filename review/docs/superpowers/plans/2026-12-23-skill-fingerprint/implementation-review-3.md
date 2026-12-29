---
phase: implementation
round: 3
commit: ff6f135
base: 98d6a10
verdict: changes-required
open: { P0: 0, P1: 0, P2: 2, P3: 0 }
upheld: []
---
# Skill fingerprint and swapped-role trial – Third review of the implementation

I reviewed the 50 files in `98d6a10..ff6f135` against the [design](../../specs/2026-12-23-skill-fingerprint-design.md) and [plan](../2026-12-23-skill-fingerprint.md) at `ff6f135`. All 375 tests passed. The reread check and one-line refusals now handle the reported cases. Two linked installations still let the reviewer and author agree on a fingerprint while disagreeing on where to write a review or whether it is valid.

## Recheck of review 2

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 2.1 | open: 1 | The CLI stops on the original differing sibling, and the helper-only link now uses the right root. A renamed dependency still gets through the CLI check. The explicit root in `computeState` also leaves the original differing sibling active. |
| 2.2 | resolved | The bare invocation before the read fails the check. A lone `cat` and an unfinished retry also fail. The [scenario record](../../../../../tests/external-review/scenarios/reviewer-reused-after-refresh.md#L61) identifies the first Bash calls in all four logs. |
| 2.3 | resolved | I passed LF, CRLF, U+0085, U+2028 and U+2029 after the correct value through the CLI. Each decoded refusal was one line, with no turn or file path. |

## Before approval

### 1. P2 · The state check can match a dependency to the wrong file

[The check at lines 101–110](../../../../../skills/external-review/scripts/state.cjs#L101-L110) takes the basename of the file Node resolved. That loses the name the importing module asked for. [The plan](../2026-12-23-skill-fingerprint.md#L95) allows links, and [the design](../../specs/2026-12-23-skill-fingerprint-design.md#L49) requires the fingerprint to describe the copy that runs.

I used three temporary copies of `ff6f135` and a project with a committed spec and config `{}`. All paths below are in `scripts/lib/`.

1. In A, B and C, add `documents-v1.cjs`, a copy of `documents.cjs` with `spec: 'review'` changed to `spec: 'spec-review'`.
2. Link B's `state.cjs` to C's identical `state.cjs`. In C alone, replace `documents.cjs` with a link to `documents-v1.cjs`.
3. Use A's printed fingerprint, `e4fbe639a1ba`, for both reviewer CLIs. Both returned that fingerprint, the reviewer turn and no problems. A requested `foo-design.review-1.md`. B requested `foo-design.spec-review-1.md`.

B checked C's resolved file against B's unused `documents-v1.cjs`. The author looks for the review at a different path. Even without the extra files, with only the original round 2 change to C's `documents.cjs`, [`computeState(project, request, B)`](../../../../../skills/external-review/scripts/lib/state.cjs#L226-L228) granted the other path with `f261c816ad13` while B's CLI stopped.

Resolve each import from the skill's logical path, or compare the resolved bytes with the file at the requested relative path. Apply the same rule to the in-process entry point. Test both calls with a versioned sibling present and require either A's path or a refusal before a turn.

### 2. P2 · A linked review checker can validate with an older parser

[The state check](../../../../../skills/external-review/scripts/state.cjs#L101-L125) only visits modules loaded by the state process. [The required validation step](../../../../../skills/external-review/reviewer.md#L190-L199) starts a separate process. [Its imports](../../../../../skills/external-review/scripts/check-review.cjs#L8-L10) resolve beside the target of a linked checker.

I extracted `skills/external-review` from `4d4b879` and linked only a fresh reviewer's `scripts/check-review.cjs` to that copy's checker. The checker itself is byte-identical at both commits. Both current state CLIs reported `f261c816ad13`, and the reviewer got round 2 with no problems after an answered round 1 with one P2.

I gave the round 2 recheck table three heading cells, two separator cells and a resolved row for 1.1. The linked checker returned `valid: true`, `verdict: approved` and no errors. The ordinary checker rejected the heading and reported the missing row. The author's state returned `review-invalid` with one round used. The reviewer can therefore announce completion for a file the author must send back.

Include the checker's imports in the verification before granting a turn, or make the checker load the same logical dependencies as the state script. Add a two-copy test linking just the checker to a copy with a different parser. Require the two validators to agree if a turn is granted.

## Evidence

- The installed state script reported round 3, reviewer turn and no problems. I read both earlier reviews and responses with `git show HEAD:<path>` and the documents with `git show ff6f135:<path>`. `git diff --check 98d6a10 ff6f135` and `diff -rq` between the checkout and installed skill were clean.
- On Node 20.20.2, `node --test tests/external-review/*.test.cjs` passed 375 of 375 with no skips. The skill-size and layout scripts passed. `node review/scripts/check-pointers.cjs` found four pointers. All eleven changed review files passed `check-review.cjs` with answered responses and no response errors.
- The stage 1 state retained its source and spec and plan approvals, with the expected implementation `unrecorded-change`. The trial project's history matched the report through `7a6b759`. Its state showed all three phases approved with one round each.
- I recomputed the fingerprints from Git blobs at the candidate, both probes, the removal and all three implementation heads. In a separate Git fixture both probe transitions refused the old value and granted round 1 with zero rounds used after synchronization. Lowering the cap in the invalid round 2 fixture added `cap-reached` alongside `review-invalid`.
- I used temporary copies and synthetic logs. I checked the committed scenario records without inspecting the original session logs, starting new model sessions, repeating the live trial or changing either plugin installation.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | The comparison of loaded modules is gone. In its place one rule: the scripts run only from their own folder. `scripts/state.cjs` checks, before it loads anything of the skill, that it and `lib/fingerprint.cjs` are at their place in the called folder; `scriptsInPlace` in `lib/fingerprint.cjs` then checks every file below `scripts`. Anything there that is a link ends the run with exit code 2, empty stdout and `the skill folder cannot be used: <file> is a link to a file outside it (<target>)`. `computeState` runs the same check for its skill folder and requires that its own module is that folder's. Tests in `fingerprint.test.cjs`: the layout of this finding through the CLI and through the in-process call, the earlier link layouts (now refused, for author and reviewer), the skill folder itself as a link (works), and a linked `reviewer.md` (works, hashed by content). The design and the install guide state the rule |
| 2 | fixed | `scripts/check-review.cjs` makes the same two checks at its start and validates nothing in a copy with a linked script; a module it cannot load is reported in one line. Test: with only the checker linked to an older copy's, the checker and the state script of that copy both end with exit code 2, so no turn is granted there. A checker linked to a version from before this rule still runs its old code; that copy's state script is what stops the round |

keeps: spec (one bullet that the scripts run only from the folder the fingerprint is taken over; a linked script file is an error)
keeps: plan (the spec gained that bullet only)
