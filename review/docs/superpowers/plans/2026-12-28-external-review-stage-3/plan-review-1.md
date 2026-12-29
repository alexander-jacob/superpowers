---
phase: plan
round: 1
commit: 0b22bef
verdict: changes-required
open: { P0: 0, P1: 0, P2: 6, P3: 2 }
upheld: []
---
# External review, stage 3 – First review of the plan

I reviewed [the plan](../2026-12-28-external-review-stage-3.md) at `0b22bef` against [the approved design](../../specs/2026-12-28-external-review-stage-3-design.md), the existing harness, author instructions and tests. The reviewer entry fits the current launcher and judge, and the two hand-offs put the new scripts in place before the baselines. The result reader can miss a failed event, the author needs separate rules for approval and lock failures, and two trial checks can give misleading results.

## Before the implementation

### 1. P2 · The byte filter can hide a result that reports an error

Plan line 65 defines a result by its parsed `type`. Line 134 skips the parse unless the raw line contains `"result"`. I used these two lines with a valid round 1 approval and exit code 0.

```jsonl
{"type":"res\u0075lt","is_error":true}
{"type":"result","is_error":false,"result":"Review 1 of the spec: approved. P0: 0, P1: 0, P2: 0, P3: 0."}
```

Node parses both types as `result`. The first line has no text field, so the byte filter drops it. With that filter the existing judge and the proposed error check gave no reasons. Parsing both gave `reviewer-error`. The first outcome would leave the approval in place, contrary to design lines 148–151.

Parse every complete line, or let lines with JSON escapes through the filter too. Add this sequence to Task 1 and expect the final text together with an error on result 1 of 2. This was a synthetic stream.

### 2. P2 · An approval request can fail before the harness prints anything

Task 5, lines 484 and 502, puts both approval outcomes under an exception triggered by the lock message. Variant (b) requires the author to show a lock error with a code and path. I replayed a request to run the harness outside the sandbox with both command lines on codex-cli 0.180.0.

| Setting | What the command tool returned | Harness exit code |
|---|---|---|
| `--approvals-reviewer user` | `Rejected("approval request failed")` | none |
| `approval_policy="never"` | `you cannot ask for escalated permissions if the approval policy is Never` | none |

Neither call reached Node. An author that follows line 498 on its first call has no lock diagnostic to quote. Requiring one in (b) encourages running the harness inside the sandbox just to obtain it, contrary to the design's anti-goal at line 43.

Handle a rejected request and a policy that prevents asking at the point of the request, including the first call. Stop and report which occurred. Require a lock code and path only if an actual invocation produced one. In the scenarios check the request and its tool result in the session trace. Keep the visible-message check on `agent_message`. The `--json` output showed only a generic tool call for (b).

### 3. P2 · The lock retry also applies to the background author as written

Line 496 separates the two ways of starting a round. Line 502 then changes the shared exit-2 row in `skills/external-review/author.md:625–633` without restricting its exception to the author whose reviewer has prefix `/`. Task 3 wraps the same `takeLock` for both authors. With a fixture's Git directory at mode `0555`, both `--cli claude` and `--cli codex` exited 2 with `EACCES` and zero reviewer calls.

A background author running inside a sandbox would now be told to retry outside it. Design lines 174–184 give that retry only to the blocking author and preserve the other author's stop. Qualify the exception by the reviewer's `/` prefix and the harness's lock diagnostic. Keep the show-and-stop rule on the `$` path. Check that the same diagnostic there causes one invocation and no retry.

### 4. P2 · The interrupt experiment can leave a reviewer writing into the live trial

Task 7 moves from the interrupt at line 594 to a new session in the same project at line 598. It records the processes and lock but gives no condition for reusing the working tree. In the existing harness I held the stand-in before its write and killed only the harness. The lock file remained, `liveLock` returned `null`, the reviewer was alive, and the state reported `turn: reviewer` with no problems. Releasing the stand-in then produced a valid waiting review.

That is the accepted stage 2 limit in `review/docs/install.md:174`. Starting the feature while that reviewer still runs violates the one-loop rule at `author.md:750–755` and can mix the two runs. Give the interrupt experiment its own disposable working tree, or wait for the identified harness and reviewer group to end and account for any late review before starting the feature. Record the observed outcome even if the harness continues after the interrupt.

### 5. P2 · An empty comparison cannot prove when the author made an edit

Line 598 asks the trial report to establish from `changed` that the project stayed untouched throughout the wait. `scripts/lib/project-changes.cjs:57–87` compares two snapshots. I paused a stand-in, edited a tracked README, confirmed ` M README.md` and restored it before releasing the stand-in. The result was `clean: true` with an empty status difference and null head, branch and review differences.

For the check at design line 244, record when the request arrived and compare the author's edit and command events with the end of the harness call. Include the first edit that implements the request, or record that none occurred. Use `changed` as supporting evidence. The harness comparison itself can stay as designed.

### 6. P2 · The UTF-8 test splits the ASCII padding

Lines 111–117 do not exercise the boundary promised at line 35. With the helper at line 72 the JSON prefix occupies 64 bytes. The first euro sign starts at zero-based offset 65,564, already 28 bytes into the second chunk. Decoding the two chunks independently and joining them passed this assertion.

Place the first euro sign at offset 65,535. With this prefix that takes 65,471 ASCII characters. Assert the byte offset in the fixture so a future change to the prefix cannot silently weaken the case. At that offset the same faulty decoder failed.

## Optional

### 7. P3 · The replay checkout ignores the hook fixture

At `443e476`, `.gitignore:3` excludes `.claude/`. A dry run of an explicit add of the two probes in lines 408–414 exited 1 and listed only `.mcp.json` for addition. Specify `git add -f -- .claude/settings.json` in the disposable clone and check that all three fixture files are in its replay commit. The forced dry run included the hook.

### 8. P3 · Allow for a failed real run with a working harness

Line 428 directs the builder to fix Tasks 1–3 for every remaining unclean run. With a stand-in returning exit 1, no review and `API unavailable` on stderr, the existing harness correctly returned `ended`, `clean: false`, `exit-code`, `no-last-message` and `no-valid-review`. A service failure can block the required clean replay even when the code is right. Inspect the reasons and logs first, correct setup or service problems separately and keep the clean-run requirement before hand-off 1.

## Evidence

- Read the plan, design, code, tests and scenario instructions with `git show 0b22bef:<path>`. Checked the replay ignore rule with `git check-ignore -v` and `git add --dry-run` in a separate clone at `443e476`.
- Ran `node --test tests/external-review/*.test.cjs` in a temporary clone at `0b22bef` on Linux with Node 20.20.2. All 552 passed, none skipped. `node review/scripts/check-pointers.cjs` reported four pointers in place and `bash tests/skill-size/test-skill-size.sh` passed.
- Ran temporary Node probes with the plan's result helper and filter, the existing judge, `autoProject` and `fakeCodex`. The lock, signal and edit cases used the existing harness. The hard kill tests a possible outcome of interruption. It does not establish how interactive Codex interrupts a command.
- Used `codex exec --json` with a temporary home and a loopback stub supplying scripted command calls. The inside call returned `EROFS` to the tool and only `Command denied by sandbox` in the JSON command item. A direct outside call with mode `0555` returned `EACCES`. The approval cases above used the same harness command.
- The stage 3 changes are still planned. I did not run live model reviews, author behavior evaluations or the interactive trial.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Task 1, Step 3: every complete line is parsed, with no filter on its bytes. Step 1 has the sequence with the escaped type and expects the text of the last line together with an error on result line 1 of 2. |
| 2 | fixed | Task 5, Step 3: a request that does not go through is handled at the request, also for the first call. The author says whether it was refused or whether the session does not let it ask, stops, and does not run the harness inside the sandbox instead. `codex-auto-refused` no longer asks for a lock error: in both variants the harness never ran. The request and its answer are read from the session's own log, what Alex sees from `agent_message`. |
| 3 | fixed | Task 5, Step 3: the exception to the row "exit code 2, or no JSON" holds only for an author whose reviewer has the prefix `/`. With the prefix `$` the row stays show-and-stop. The new scenario `auto-lock-stops` checks that a background author calls the harness once and tries nothing else, with a baseline and two runs. |
| 4 | fixed | Task 7, Step 2: the interrupt runs in a fixture of its own in the temporary folder, never in the trial project. The step records the processes and their groups, waits until none is left, records a late review, and keeps the record also when the harness went on. Step 3 starts only when nothing of Step 2 is left. |
| 5 | fixed | Task 7, Step 3: the check reads the session's log: when the request arrived, when the harness call ended, every command and edit of the author in between, and the first edit that carries out the request. `changed` is supporting evidence beside it. |
| 6 | fixed | Task 1, Step 1: 65,471 ASCII characters put the first euro sign at byte 65,535, and the test asserts that offset in the fixture. |
| 7 | fixed | Task 4, Step 1: the hook file is added with `git add -f`, and the step checks that the commit holds all three files. |
| 8 | fixed | Task 4, Step 2: after a run that was not clean the builder reads the reasons and the logs first. A cause outside the harness is set right apart from Tasks 1 to 3, and hand-off 1 still waits for a clean run. |
