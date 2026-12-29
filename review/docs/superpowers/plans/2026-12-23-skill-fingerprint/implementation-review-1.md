---
phase: implementation
round: 1
commit: 64f785f
base: 98d6a10
verdict: changes-required
open: { P0: 0, P1: 0, P2: 5, P3: 1 }
upheld: []
---
# Skill fingerprint and swapped-role trial – First review of the implementation

I reviewed all 44 files in `98d6a10..64f785f` against the [design](../../specs/2026-12-23-skill-fingerprint-design.md) and [plan](../2026-12-23-skill-fingerprint.md) at `64f785f`. The two trial mismatches and same-round retries reproduced, and all 344 automated tests passed. I also reproduced two cases where the reviewer gets a turn it should refuse, two failures in the refusal protocol, and a gap in the evidence for the reread rule.

## Before approval

### 1. P2 · A symlinked script can make the reviewer hash the author's instructions

[`fingerprint.cjs` line 10](../../../../../skills/external-review/scripts/lib/fingerprint.cjs#L10) derives the root from the resolved path of the helper module. Node follows symlinks before setting that module's `__dirname`. [Plan line 95](../2026-12-23-skill-fingerprint.md#L95) allows links inside the skill.

I made two copies A and B, appended `\nDifferent local rule.\n` to B's `reviewer.md`, and linked only B's `scripts/lib/fingerprint.cjs` to A's identical file. Direct calls gave `fingerprint(A) = c98ec8f6f06e` and `fingerprint(B) = 92a5cf47d970`. B's state CLI reported A's value and granted round 1 with A's fingerprint, no problems and a review path. Replacing the link with the same bytes restored the refusal. Linking the entire `scripts` directory had the same effect.

Anchor the CLI's skill root to the path used to invoke `<skill>/scripts/state.cjs` before resolving links, and pass that root through to the hash. Keep following links when reading entries. Test that B's author reports B's value and its reviewer refuses A's in both layouts.

### 2. P2 · An unreadable required module bypasses the skill-folder error handler

[`scripts/state.cjs` line 12](../../../../../skills/external-review/scripts/state.cjs#L12) loads [the state module and its dependencies](../../../../../skills/external-review/scripts/lib/state.cjs#L8-L18) before the `try` at line 41 and before the fingerprint walk. In a temporary reviewer copy, setting `scripts/lib/config.cjs` to mode `000` produced exit 1 and a Node stack trace. A dangling link at that path also exited 1. Both failures on `author.md` returned the required exit 2, path and `state.cjs: the skill folder cannot be read:` prefix.

The reviewer has no line to relay under [its exit-2 rule](../../../../../skills/external-review/reviewer.md#L50), so the author's repair instructions do not apply. Removing `config.cjs` entirely also exited 1 instead of reporting the changed fingerprint described in [design line 113](../../specs/2026-12-23-skill-fingerprint-design.md#L113).

Run the fingerprint check before loading modules needed only for a matching request. Handle read failures in the modules needed to start the check inside the CLI's error boundary too. Extend the two-copy CLI tests to cover a required module, checking the exit code, empty stdout and failing path for unreadable entries.

### 3. P2 · The documented shell command can turn a malformed value into a match

[Reviewer lines 25–32](../../../../../skills/external-review/reviewer.md#L25-L32) put the supplied value inside single quotes even when malformed. For the literal value `c98ec8''f6f06e`, passing one argument directly returned `skill-mismatch`. Substituting it into the Bash example produced `--skill='c98ec8''f6f06e'`. Bash joined the two quoted strings, and the script granted the reviewer turn. A single trailing apostrophe instead stopped Bash before the script ran.

Require passing the value as one literal argument, with explicit escaping for embedded apostrophes when using a shell. Exercise the documented invocation with both examples and require the malformed-value refusal. The current CLI tests use argument arrays and bypass shell parsing.

### 4. P2 · A line break in the value makes a verbatim one-line refusal impossible

[`skillFault` line 52](../../../../../skills/external-review/scripts/lib/state.cjs#L52) interpolates the raw value. I passed the current fingerprint followed by a line feed in one argument. After parsing the CLI's JSON, `problems[0].message` spanned two lines. [The malformed-value test](../../../../../tests/external-review/state-turns.test.cjs#L702-L706) requires that literal line feed, while [reviewer line 43](../../../../../skills/external-review/reviewer.md#L43) requires one line quoted word for word.

Compare the original argument unchanged. In the diagnostic, use a reversible single-line representation for control characters, such as JSON string quoting. Test the decoded message for LF and CRLF inputs, including the absence of literal line breaks and the continued refusal.

### 5. P2 · The scenario log can show a full reread before the script even when it finished afterward

The [README extractor](../../../../../tests/external-review/scenarios/README.md#L267-L285) collects results from the entire log, then prints line ranges at the time each read was requested. It also accepts any path ending in `/reviewer.md`.

I ran the committed jq filter on synthetic two-message logs. For the retry I put Read and Bash in one assistant message and returned the state result **before** the read result. The filter printed `Read reviewer.md, lines 1-214 of 214` followed by `state.cjs`, identical to a completed read before the call. Reading another copy also produced identical output. The excerpt therefore cannot establish [Task 5's required order](../2026-12-23-skill-fingerprint.md#L368). This does not establish that the recorded sessions ran out of order.

Match the installed copy's path and credit each range when its tool result arrives. At the first state call in each message, check coverage using only results already received. Recheck the recorded runs against that ordering and include the result in the scenario evidence.

## Optional

### 6. P3 · Narrow the install guide's statement about commits during a round

[The guide](../../../install.md#L101) says a commit to the skill goes unnoticed and the review counts. That describes a change confined to the author's installation while the reviewed inputs stay fixed. A change to the reviewer's checkout before the paste produced both [trial refusals](../../../stage-1-trial.md#L89-L96). In a fixture where the author's checkout was also the implementation under review, committing a change to `reviewer.md` turned a pending valid review into `review-stale`, replaceable in round 1.

Qualify the sentence with the author-only case from [design line 131](../../specs/2026-12-23-skill-fingerprint-design.md#L131). Direct readers to check whether the review is still valid before answering and reopening the phase.

## Evidence

- The installed reviewer state script reported round 1, reviewer turn and no problems. `diff -rq` found no differences between the installed skill and the checkout. I read both documents with `git show 64f785f:<path>` and checked the full diff and `git diff --check 98d6a10 64f785f`.
- On Node 20.20.2, `node --test tests/external-review/*.test.cjs` passed 344 of 344 with no skips. The skill-size and layout scripts passed. `node review/scripts/check-pointers.cjs` reported four pointers in place.
- `check-review.cjs` validated all nine changed review files and their responses. The stage 1 state retained the original source and approvals for the spec and plan. Its implementation showed the expected `unrecorded-change`.
- I independently recomputed the fingerprints at `ad150cb`, `4e1ae09`, `1b45f16`, `05f1035` and `64f785f` from Git blobs. I ran both probe transitions against a temporary Git project. Both refused the earlier fingerprint, then allowed round 1 with zero rounds used after synchronization. A separate invalid round 2 stayed replaceable with one round used. Lowering the cap added `cap-reached` alongside `review-invalid`.
- I used temporary copies and repositories for reproductions. I checked the committed scenario records and synthetic logs. I did not inspect the original session logs, start new model sessions, repeat the live trial or change either plugin installation.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | `scripts/state.cjs` takes the skill root from the path it was called with, links intact, and passes it to the hash; `lib/fingerprint.cjs` says why its own constant is not used there. Tests in `fingerprint.test.cjs`: with only `scripts/lib/fingerprint.cjs` linked into another copy, and with the whole `scripts` folder linked, the copy reports its own value as author and refuses the other's as reviewer |
| 2 | fixed | `scripts/state.cjs` loads its modules inside the error boundary and in order: the hash first, then `lib/request.cjs` with the comparison, and `lib/state.cjs` only for a request that was not refused. A module that cannot be loaded gives exit code 2, empty stdout and one line with `the skill folder cannot be read:` and the path. Tests cover an unreadable and a dangling `lib/config.cjs`, a removed `lib/config.cjs` (still `skill-mismatch`), and removed `lib/request.cjs`, `lib/git.cjs` and `lib/documents.cjs`. The modules the check needs to start cannot answer with a mismatch when they are absent; the design names that exception now |
| 3 | fixed | `reviewer.md` section 1: the value is passed as one literal argument, and in a shell every apostrophe inside the single quotes is written as `'\''`. A test builds the command line by that rule and runs it through a shell, for a value with two apostrophes inside and for one with a trailing apostrophe: both reach the script and are refused as malformed |
| 4 | fixed | `skillFault` (now in `lib/request.cjs`) compares the argument unchanged and shows a malformed value as a JSON string. Tests for LF and CRLF after a valid fingerprint: no line break in the message, and still refused |
| 5 | fixed | `tests/external-review/scenarios/read-order.cjs` replaces the jq filter: it counts only reads of the copy given as an argument, credits a range when its result has arrived, and says at the first `state.cjs` call of each message whether the file is covered. `read-order.test.cjs` runs it on the two synthetic logs of the finding, both "not covered". The four recorded runs were rechecked from their logs: the baseline is not covered in message 2, the three final runs are covered in both messages; the record has the new output |
| 6 | fixed | `review/docs/install.md`: the sentence holds for a change to the author's installation alone; a change that reaches the reviewer's copy is refused, a commit where the skill is itself under review makes a pending review stale, and the reader is told to run the author's state script before answering |

keeps: spec (one clause on which absent files cannot be reported as a mismatch; no rule changed)
keeps: plan (the spec gained that clause only)
