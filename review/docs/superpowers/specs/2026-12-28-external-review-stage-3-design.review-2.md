---
phase: spec
round: 2
commit: 426cddf
verdict: changes-required
open: { P0: 0, P1: 0, P2: 2, P3: 1 }
upheld: []
---
# External review, stage 3 – Second review of the spec

I reviewed [the revised design](2026-12-28-external-review-stage-3-design.md) at `426cddf` against its intent, [the brief](../../prompts/2026-12-22-initial.md), the inherited designs and the existing harness. The six changes address [review 1](2026-12-28-external-review-stage-3-design.review-1.md). Two decisions remain before the plan. Claude can emit several results in a single run, and the proposed version requirement admits releases with known problems excluding project settings.

## Recheck of review 1

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 1.1 | resolved | Lines 22 and 189 qualify the sandbox limits. In a temporary home the same cache write failed by default and succeeded with a user allowance. |
| 1.2 | resolved | On 2.1.358 the flag at line 126 suppressed both project markers and retained the user hook. Line 220 checks both markers in the real run. |
| 1.3 | resolved | Lines 224–228 put the new scripts in the baseline snapshot and require another refresh after the text changes. |
| 1.4 | resolved | Lines 156 and 173–177 preserve the filesystem error and limit the retry to a first call inside the sandbox. Lines 233–235 distinguish refusal from a failed write outside. |
| 1.5 | resolved | Lines 171 and 230 put the report before the next start and require both reports at turn end in the two-round test. |
| 1.6 | resolved | Line 205 names the tested version. The [2.1.83 changelog](https://code.claude.com/docs/en/changelog#2-1-83) confirms when the startup check was added. |

## Before the plan

### 1. P2 · Reading only the final Claude result can hide a failed turn

Lines 145–150 describe one result line. [Claude Code can take another turn after a result](https://code.claude.com/docs/en/headless#stream-responses) when a background command finishes, even with stdin closed. I reproduced these three streams on 2.1.358. Each process exited 0 with a valid approval in the fixture and no other project change.

| First result | Last result | What goes wrong |
|---|---|---|
| API error, `is_error: true` | Matching closing line, `is_error: false` | Reading only the last event loses the error required by line 148. |
| Matching closing line | Follow-up without a closing line | Reading the first result accepts a run whose last message fails the stage 2 check. |
| Progress message | Matching closing line | Checking every message for a closing line rejects a good run. |

The distinction matters at `scripts/lib/harness.cjs:139–145`, where just one message goes to the judge. Specify that the reader inspects **all** top-level `type: "result"` events for `is_error: true` and keeps that failure even after a later success. Use only the **last** result event for `lastMessage` and the closing-line check, including when its text is missing. Add the three sequences to lines 213–214 and check that only the third keeps the review.

### 2. P2 · The minimum Claude version covers only one of the two startup safeguards

Line 205 requires a version that knows `sandbox.failIfUnavailable`. A release can meet that condition and still apply settings the command at line 126 excludes. Claude Code [fixed sandbox filesystem settings ignoring the source selection in 2.1.246](https://code.claude.com/docs/en/changelog#2-1-246) and [fixed excluded files still supplying some permission decisions in 2.1.314](https://code.claude.com/docs/en/changelog#2-1-314). A successful sandbox startup on an affected release therefore cannot establish the promise about project settings at lines 135 and 191. The two markers at line 220 check hooks and MCP servers only.

Use the tested 2.1.358 as the supported baseline for automatic Claude reviews, or name an earlier version verified for both safeguards. Keep 2.1.83 as the history of the dependency check. This can be an installation prerequisite without adding a version parser to the harness.

## Optional

### 3. P3 · A busy Codex turn can still receive instructions

Line 196 rules out talking to Codex for the duration of a run. The [interactive CLI shortcuts](https://learn.chatgpt.com/docs/developer-commands?surface=cli#interactive-shortcuts) distinguish Enter, which steers the active turn, from Tab, which queues a message. Line 168 already allows the command to return control while the harness runs. Say that a reply may be delayed. In the interactive trial, send a request for a small edit during the wait and check that the author leaves the project alone until the harness ends, as `author.md:620–623` requires.

## Evidence

- Read the earlier review and response with `git show HEAD:<path>`, the spec, source and related files with `git show 426cddf:<path>`, and the revision with `git diff 610fb37 426cddf`.
- Ran `node --test tests/external-review/*.test.cjs` on Node 20.20.2 in a temporary Git clone at `426cddf`. All 552 passed. An initial archive lacked the Git refs needed by the 15 pointer tests.
- In the existing `autoProject` fixture, the Codex author got `manual` and the harness returned `no-round-due`. With the Git directory at mode `0555`, two calls outside a sandbox each exited 2 with `EACCES`, the lock path and no JSON.
- Ran `claude -p` with the proposed flags, closed stdin, temporary homes and a loopback API stub. The stub requested a three-second background Bash command and supplied scripted replies before and after the task notification. For the error case it returned HTTP 400 until the notification. The fixture supplied the review file. I passed each result text separately to the existing `judge` and observed the matching line pass and the follow-up fail with `no-closing-line`.
- With the sandbox tools absent, startup exited 1 with `is_error: true` and no result text. I did not run older Claude versions, a live model review or the interactive two-CLI trial.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Reproduced with a real run: a session that started a background command printed two `result` lines and exited 0, now in "What the tests showed". "The last message" says that the text of the last `result` line and of no other is the last message, also when it has none, and that every `result` line is looked at for `is_error`, which makes the run not clean also when a later line succeeds. The three sequences are a script test, and only the third keeps the review. |
| 2 | fixed | The `install.md` entry requires Claude Code 2.1.358 or later, the tested version, and says that an earlier one is not supported for automatic reviews. 2.1.83, 2.1.246 and 2.1.314 stand there as the reasons, as the two reviews cite them. The harness checks no version. |
| 3 | fixed | "Limits": the author answers late, not never, and the rule that nothing changes during a run holds for a message sent into the turn. The live run has Alex send a request for a small edit during one wait. |
