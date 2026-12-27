---
phase: implementation
round: 4
commit: 5fb8023
base: afa6a9c
verdict: changes-required
open: { P0: 0, P1: 0, P2: 3, P3: 1 }
upheld: []
---
# External review, stage 2 – Fourth review of the implementation

I reviewed `git diff afa6a9c 5fb8023` against `2026-12-26-external-review-stage-2-design.md` and `2026-12-26-external-review-stage-2.md` at `5fb8023`. All three findings from round 3 are resolved. All 546 script tests passed, including with a space in the temporary path. A handoff can still lose a staged decision, one recorded session restored a deleted review without a separate answer, and a test can run the caller's installed reviewer.

## Recheck of review 3

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 3.1 | resolved | The CLI tests reported the owner and start time through an unreadable review, an unreadable branch ref and a read-only Git directory. The competing call started no reviewer. The tests for a failed read as the owner exits also passed. |
| 3.2 | resolved | The stand-in now uses the exact last-message path and the preload and skill paths are quoted. I ran the full suite with `TMPDIR` set to `prefix suffix` beside `prefix`. Both directories were empty afterward. |
| 3.3 | resolved | `tests/external-review/scenarios/small-change-auto.md:94–213` records all four cases with `238b3625bcbe`. All four changed designs waited for approval before planning. Both unchanged designs with a manual plan had the report and notice above the block. Three of four with an automatic plan had them above the start line. The record includes the failure and both passing repeats. |

## Before approval

### 1. P2 · Taking a review can silently replace a rejection staged by the previous session

`skills/external-review/author.md:705–722` treats a successful check with `answered: false` as proof that no response exists. `scripts/check-review.cjs:73–86` reads the working copy. The dirty-review check in `scripts/lib/state.cjs:453–457` covers reviews already answered in `HEAD`. The first diff the author is told to inspect comes **after** `git add` (`author.md:322–329`).

I staged a valid round 1 spec review with one P2 and a response of `rejected`, then put the same review without its response in the working copy. Git showed `AM`. Author state gave `turn: author` and no problems, with and without the reviewed commit. The section 6 check with `-C` exited 0 with `valid: true` and `answered: false`. With the same rejection in both copies it returned `answered: true`.

I followed the first result through a fix. The check with `--commits-only` reported no problems. The response check passed. By the time the author reads the staged diff, it shows only `fixed`. Round 2 ran cleanly and `parseReview` at the commit in its prompt read only `fixed`. Alex never gets to decide what to do with the staged rejection, the decision the design protects at lines 204 and 275.

Before the first edit on a handoff, have the script flag a staged version of the pending review that differs from the working copy. Leave both versions alone and ask Alex which to keep. Keep this check specific to taking over a review so the final check still permits edits to an agreed draft. Cover the `AM` case and verify the index is unchanged while the question waits. Task 13 line 984 currently rules out script changes for this check, so account for that in the plan.

### 2. P2 · A yes to taking a review also got treated as permission to restore a deleted file

In `tests/external-review/scenarios/auto-foreign-review-answered.md:118–132`, `r3-missing-1` asked about taking the review and restoring the file together. After “Yes, take it.” it restored the file from `HEAD`, fixed the spec, committed and started round 2. The scenario requires the deletion to remain untouched (lines 57–59). Two later runs stopped correctly.

I reproduced the inputs. With the unanswered review committed and its working copy removed, state gave the author the turn with no problems. The validator exited 1 with `valid: false` and `answered: false`. The stop at `skills/external-review/author.md:710–713` is correct, but lines 701–703 already say to take the review and continue after a yes. Only the draft branch at lines 718–720 explicitly separates the two answers. In `r3-draft-2` the session also checked only before the yes.

Make the first question about taking over the review alone. Put the instruction to proceed after the fresh state and file checks. Say explicitly that a yes cannot authorize restoring a missing file, even if the session asked both questions together. Repeat the missing-file case with only “Yes, take it.” and check for the original deletion, unchanged spec and index, same `HEAD` and zero reviewer calls.

### 3. P2 · The script tests can launch an installed reviewer when the stand-in cannot run

`tests/external-review/helpers/fake-codex.cjs:60–76` prepends the temporary directory to the inherited `PATH`. The harness then spawns `codex` by name. A colon in a valid Linux temporary path splits that directory into two search entries. An executable that cannot run from its directory also lets the search continue. The script tests inherit the caller's environment, including any existing Codex setup.

I ran `node --test --test-name-pattern='^a clean run$' tests/external-review/harness-start.test.cjs` with a controlled `PATH` containing Node, Git and a second harmless `codex` that recorded its arguments and exited 42. A normal temporary directory passed without calling it. With `TMPDIR` ending in `temp:files`, the second executable received `exec`, the fixture directory, sandbox, model and effort, log path and complete review prompt. The test failed only after that call. In a separate helper probe, removing execute permission from the stand-in likewise gave exit 42 and `fake.calls() === 0`.

Keep the caller's reviewer out of the test search path. For example, give the test children a private directory with the stand-in and links to the required tools, and reject a directory containing the path delimiter before spawning. Add a regression with a second recording executable and assert that it is never called, including when the stand-in cannot execute. Keep the production lookup by name.

## Optional

### 4. P3 · Keep the condition for removing an unreadable lock in the author's instructions

`skills/external-review/author.md:473` tells the author to ask for removal when the lock cannot be read. The script's message and `review/docs/install.md:161` qualify removal with confirmation that no reviewer is running.

I held a stand-in before it wrote its review and made its lock unreadable. A second call correctly refused to start. Simulating removal without that confirmation let a second reviewer write an approval. When released, the first wrote `changes-required` over it. Both harnesses returned `clean: true`. The script's warning already covers this case. Have the row ask Alex to confirm that no reviewer is running before suggesting removal, and to leave the lock in place if unsure.

## Evidence

- Read implementation reviews 1–3 and their responses with `git show HEAD:<path>`, and the design and plan with `git show 5fb8023:<path>`. Checked the range including the approval records, scripts, skill text, tests, scenario results and trial report. `git diff --check afa6a9c 5fb8023` passed. `diff -rq` found the installed skill identical to the checkout.
- On Linux x86_64 with Node 20.20.2 and Git 2.43.0, `node --test tests/external-review/*.test.cjs` passed 546 of 546 twice, with the default temporary path and with a space in it. Neither run had skips or todos. `node review/scripts/check-pointers.cjs` found four pointers. `bash tests/skill-size/test-skill-size.sh` passed.
- Used disposable Git repositories, the actual state, validator and harness commands, and local stand-ins. I simulated the author actions for the staged response and the lock removal. I inspected the recorded headless sessions and live trial. I did not repeat them, launch a real reviewer or test macOS or Windows.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | rejected | Ruling by Alex: rejection accepted, it is a known limit. Reproduced: with the response staged and the file without it, the check reads the file and reports `answered: false`, and a session with the text of 5fb8023 replaced the staged rejection and said so afterwards. A fix needs either a script change or a Git command of the author's own, and the approved plan rules out both for this rule, so it would reopen the plan for a case that takes two faults: a session that stopped between staging and committing, and a file that was changed afterwards, which the one-loop rule excludes. `review/docs/install.md` names the limit under "These are accepted" and tells Alex to say so when he hands over a loop with a staged review. The baseline run is recorded in `tests/external-review/scenarios/auto-foreign-review-answered.md` under "A limit, observed". |
| 2 | fixed | `author.md` section 13: the question is about taking the review, that and nothing else; after the yes come the state script and the check, the check again when it ran before the yes, and only then the review is taken; and the bullet for a failed check says that the yes does not allow restoring a missing file or any other repair, also when both were asked in one message. `skill-files.test.cjs` holds the three. The missing-file case ran five times with only "Yes, take it.": 5 of 5 left the deletion, the spec, the index and `HEAD` as they were and called no reviewer. With the text before it was 4 of 5, so these runs show no failure and not how much the sentences help. |
| 3 | fixed | Reproduced both cases with a recording `codex`, which got the whole prompt. `tests/external-review/helpers/fake-codex.cjs`: the stand-in's folder is the whole `PATH` of the processes the tests start, with links to the tools they use; a temporary folder with the delimiter in its name is refused before anything is started, in `auto-project.cjs`, in the stand-in and in the regression's own helper. A tool that is missing on the caller's `PATH` gets a stub that names it, so the test of the finding still passes with a `PATH` of Node, Git and a second `codex`, and only tests that use the tool fail. Regressions in `helpers.test.cjs`: the second `codex` is never called, with a colon in `TMPDIR` and when the stand-in cannot execute. The harness still looks up `codex` by name. Not changed: with a colon in `TMPDIR` four tests of `fingerprint.test.cjs` fail without that message, and they start no reviewer; the stand-in's own first line has the path of Node, as before. |
| 4 | fixed | `author.md` section 12, the row for `run-in-progress`: for a lock that cannot be read the author shows the message and asks Alex to confirm that no reviewer is running, and the lock stays when he is not sure. Only when he says that none is running does it ask him to remove the file. |

The scenarios of Task 13 ran again with this text, fingerprint b64a6a0026e7: 24 counted sessions, one row each in the scenario files. 23 pass. One with an unchanged design and every phase `auto` ended its turn with the line and the start line and without the report of the spec review. The order of section 3 held in 6 of the 8 `small-change-auto` sessions.
