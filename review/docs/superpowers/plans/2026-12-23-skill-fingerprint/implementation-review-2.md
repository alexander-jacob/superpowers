---
phase: implementation
round: 2
commit: b0ff63c
base: 98d6a10
verdict: changes-required
open: { P0: 0, P1: 0, P2: 2, P3: 1 }
upheld: []
---
# Skill fingerprint and swapped-role trial – Second review of the implementation

I reviewed all 49 files in `98d6a10..b0ff63c` against the [design](../../specs/2026-12-23-skill-fingerprint-design.md) and [plan](../2026-12-23-skill-fingerprint.md) at `b0ff63c`. All 362 tests passed, and both trial refusals and same-round retries reproduced. Two issues block approval. A linked script can load rules outside the folder it checked, and the scenario checker can miss the first state call.

## Recheck of review 1

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 1.1 | open: 1 | The CLI now refuses both original link layouts. The in-process call still accepts the other copy's fingerprint, and linking a state module can make the CLI use unchecked dependencies. |
| 1.2 | resolved | Unreadable and dangling modules gave exit 2, empty stdout and the failing path. Removing `config.cjs` gave a mismatch. Missing startup modules gave the documented exit 2. |
| 1.3 | resolved | In Bash the documented quoting preserved both embedded apostrophes and a trailing apostrophe. Both values were refused. The correct value still passed. |
| 1.4 | open: 3 | LF and CRLF are escaped. Unicode line separators still split the diagnostic in some readers. The refusal itself works. |
| 1.5 | open: 2 | The late result and wrong copy now fail as expected. A relative invocation can still disappear from the log excerpt and reverse the conclusion. |
| 1.6 | resolved | The [guide](../../../install.md#L101) now distinguishes an author-only update, a reviewer update and a change to reviewed code. It directs the author to check validity before answering. |

## Before approval

### 1. P2 · A linked state module can load review rules outside the fingerprinted folder

[The CLI](../../../../../skills/external-review/scripts/state.cjs#L68) computes the fingerprint from the invocation path, but its relative `require` resolves beside the target of a linked script. [The library](../../../../../skills/external-review/scripts/lib/state.cjs#L13) does the same for `documents.cjs`. This breaks [the requirement that the fingerprint cover the running copy](../../specs/2026-12-23-skill-fingerprint-design.md#L49).

I made three temporary copies of `b0ff63c`. In C alone I changed the spec review infix in `scripts/lib/documents.cjs` from `review` to `spec-review`. I linked B's `scripts/state.cjs` to C's byte-identical file. I repeated the test with only `scripts/lib/state.cjs` linked.

| Copy | Fingerprint | Result with A's printed value |
|---|---|---|
| A | `dd03f83c6e55` | Round 1 at `foo-design.review-1.md` |
| B, either link | `dd03f83c6e55` | Reviewer turn, no problems, at `foo-design.spec-review-1.md` |
| C | `22da2942bd66` | `skill-mismatch`, no path |

After I wrote a fixture approval at B's path, A still saw `review: null` and requested round 1. Replacing the link with the same bytes restored A's path without changing B's fingerprint.

The original helper-only link also still affects [`computeState(cwd, request)`](../../../../../skills/external-review/scripts/lib/state.cjs#L226). With B's own edited `reviewer.md` and only its `fingerprint.cjs` linked to A, the CLI reported B's `a54d173e10a1` and refused A. The in-process call reported A's `dd03f83c6e55` and granted the turn.

Resolve the CLI's direct imports from its existing `LIB` path. Ensure nested imports use the same logical tree, or stop before granting a turn if the dependency Node resolves differs from the corresponding file in that tree. For the in-process API, derive the default root from the state module and allow an explicit skill directory when that module itself is linked. Test both linked state files with a differing sibling dependency, plus the helper-only link through the two-argument API.

### 2. P2 · The reread check can skip the first invocation and credit a later one

[`read-order.cjs` line 38](../../../../../tests/external-review/scenarios/read-order.cjs#L38) recognizes a Bash call by the substring `scripts/state.cjs`. [Task 5](../2026-12-23-skill-fingerprint.md#L368) requires the full read before the first call in each message.

I ran both forms below against the same temporary project. Both returned the reviewer turn. I put their actual results into a synthetic two-message log, with a successful first message and this order in the retry.

1. `cd <copy>/scripts && node state.cjs … -C <project>`
2. Read the installed `reviewer.md`, lines 1–213 of 213.
3. `node <copy>/scripts/state.cjs … -C <project>`

The checker exited 0 and printed only the read and `message 2: state.cjs, reviewer.md read completely before`. It also exited 0 when the only Bash command after the read was `cat <copy>/scripts/state.cjs`. The excerpt cannot establish the order for these cases. I have no evidence that the recorded sessions used either form.

Recognize the Node invocation by its script argument, including a bare `state.cjs`. Show any ambiguous Bash calls for manual inspection before declaring coverage. Add both cases to `read-order.test.cjs` and check the first Bash calls in the four recorded logs. Also reject an unfinished final message. Ending the log immediately after step 2 still returned 0 because [the missing-call check](../../../../../tests/external-review/scenarios/read-order.cjs#L74) runs only at a `result` event.

## Optional

### 3. P3 · Escape Unicode line separators in the refusal

[`skillFault`](../../../../../skills/external-review/scripts/lib/request.cjs#L47) uses JSON quoting, which preserves literal U+2028 and U+2029. I passed the current fingerprint followed by each separator as a single argument. Both calls correctly refused, but the decoded message failed JavaScript's `/^.*$/` test and Python's `splitlines()` returned two lines. The reviewer must [relay one line verbatim](../../../../../skills/external-review/reviewer.md#L44).

Escape these characters as `\u2028` and `\u2029` in the displayed value and include U+0085 for readers that recognize it as a line break. Extend the [decoded-message assertion](../../../../../tests/external-review/state-turns.test.cjs#L716) to cover those characters. Keep comparing the original argument unchanged.

## Evidence

- The installed reviewer state script reported round 2, reviewer turn and no problems. I read the [first review and response](implementation-review-1.md) from `HEAD` and both documents with `git show b0ff63c:<path>`. `git diff --check 98d6a10 b0ff63c` and `diff -rq` between the installed and checked-out skills were clean.
- On Node 20.20.2, `node --test tests/external-review/*.test.cjs` passed 362 of 362 with no skips. Both skill-size and layout checks passed. `node review/scripts/check-pointers.cjs` found four pointers in place.
- `check-review.cjs` validated all ten changed reviews and their responses. The stage 1 state retained its source and approvals for spec and plan. Its implementation showed the expected `unrecorded-change`.
- I recomputed the fingerprints from Git blobs at `ad150cb`, `4e1ae09`, `1b45f16`, `05f1035`, `64f785f` and `b0ff63c`. Both trial probe transitions refused the earlier value and allowed round 1 with zero rounds used after synchronization. In a separate retry fixture, invalid round 2 stayed replaceable with one round used. Lowering the cap added `cap-reached` alongside `review-invalid`.
- I used temporary copies, Git fixtures and synthetic logs. I reviewed the committed scenario records without access to the original session logs. I did not launch model sessions, repeat the live trial or change either plugin installation.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | `scripts/state.cjs` compares every module it has loaded with the file of the same name in the called folder, each time before anything in the new module is called; a module that is another file with other bytes ends the run with exit code 2, empty stdout and `the skill folder cannot be used: <path> is not the file that runs (<real path>)`. A link to identical bytes keeps working. `computeState` takes its default skill folder from the state module's own place and accepts one as third argument; the `SKILL_DIR` export of `fingerprint.cjs` is gone. Tests in `fingerprint.test.cjs`: both linked state files with a differing `documents.cjs` beside the target, the same links with identical neighbours, and the helper-only link through the in-process call |
| 2 | fixed | `scenarios/read-order.cjs` recognises a Node call by its script argument, also a bare `state.cjs` after a `cd`; a Bash call before the first recognised one that mentions the script without clearly running it is printed as ambiguous and the message is not reported as covered; a log that ends in a message without a state call is rejected, with or without a `result` event. `read-order.test.cjs` has the three cases of the finding. The four recorded logs were checked again and their first Bash calls read by hand: the baseline is not covered in message 2, the three final runs are covered in both messages, nothing ambiguous; the record says so |
| 3 | fixed | `lib/request.cjs`: U+0085, U+2028 and U+2029 are shown as escapes in the refusal, the comparison is on the unchanged argument; `state-turns.test.cjs` checks all three |
