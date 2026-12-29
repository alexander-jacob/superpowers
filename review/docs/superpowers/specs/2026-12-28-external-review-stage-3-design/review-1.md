---
phase: spec
round: 1
commit: 610fb37
verdict: changes-required
open: { P0: 0, P1: 1, P2: 4, P3: 1 }
upheld: []
---
# External review, stage 3 – First review of the spec

I reviewed [the stage 3 design](../2026-12-28-external-review-stage-3-design.md) at `610fb37` against its intent, [the brief](../../../prompts/2026-12-22-initial.md), the three designs it keeps in force and the existing skill and tests. The blocking wait fits the existing harness, and the proposed check of Claude's `is_error` caught a real failure in a startup test. The command gives weaker isolation than the design promises. The baseline, lock retry and reporting rules also need decisions before the plan.

## Before the plan

### 1. P1 · Even sandboxed commands can inherit network and write access

Lines 22 and 173 promise no network. The exception for excluded commands at line 171 does not cover this case. Suppose a developer has allowed a package registry in `sandbox.network.allowedDomains` and a build cache in `sandbox.filesystem.allowWrite`. A package manager the reviewer runs **inside** the sandbox can still reach that registry and write to that cache. The three settings at line 118 leave both grants in effect. Claude Code [merges these lists](https://code.claude.com/docs/en/settings-reference#sandbox-network), and [ordinary permission rules can add to them](https://code.claude.com/docs/en/sandbox-reference#permission-rules-that-change-sandbox-access). The project comparison sees neither action.

Decide which guarantee to make. If the shell must have no network and only the stated write paths, require a configuration that enforces those limits and refuse incompatible settings before running the reviewer. If inheriting Alex's settings is intentional, qualify the goal, limits and installation requirements accordingly. Include a test with an already allowed host and an extra writable directory. Denial on one other host at line 74 cannot distinguish these policies.

### 2. P2 · Project startup hooks run outside both sandboxes without the manual trust prompt

Lines 88, 117–131 and 185 describe retaining Alex's hooks as in a manual round. A new worktree can supply its own hooks. In a fresh temporary home and project I put a `SessionStart` hook in the project's `.claude/settings.json` that wrote a marker one directory above the project. With the proposed flags the marker appeared even though Claude then stopped for lack of login. With `--setting-sources user` the marker was absent.

[Print mode skips workspace trust](https://code.claude.com/docs/en/security#additional-safeguards) and [command hooks and local MCP servers run outside the Bash sandbox](https://code.claude.com/docs/en/sandboxing#tools-and-programs-that-run-outside-the-sandbox). This happens before the reviewer can check the fingerprint or follow any review instructions. Make trust in the worktree's startup configuration an explicit prerequisite for automatic review and explain what the outside-sandbox approval covers. If only Alex's user configuration should run, restrict the settings and MCP sources and verify that the installed skill still loads.

### 3. P2 · The prescribed baseline cannot exercise the new author instructions

Line 200 requires a real Claude review through the changed harness before any scenarios. Line 204 requires matching fingerprints for each scenario and says the installed snapshot at `2e0137d` needs no refresh for baselines. The fingerprint includes the scripts (`scripts/lib/fingerprint.cjs:58–65`). In a temporary archive, adding just a newline to `reviewers.cjs` changed `b64a6a0026e7` to `5d049ed634c3`.

Comparing against the old checkout would restore equality, but that snapshot returned `manual` for an `auto` spec with `--cli codex`. Its harness returned `no-round-due`. None of the wait, retry or failure cases at lines 205–209 can be reached that way. After the real run, name a hand-off for Alex to refresh the snapshot with the new scripts and old author text. Use that for the baseline, then refresh again for the revised text. The existing fallback runs can serve as historical evidence.

### 4. P2 · A failed lock write does not establish that Codex used its sandbox

Line 161 infers where the command ran from the diagnostic at line 146. I made a throwaway repository's Git directory read-only with mode `0555` and ran the harness twice outside the sandbox as a non-root user. Both calls exited 2 with `EACCES` opening `external-review.lock.<uuid>`, no JSON and no reviewer. Approval can succeed and the second write can still fail.

Keep the error code and path in the diagnostic. Describe the sandbox as one possible cause. Specify a single retry for Codex when outside execution was unavailable on the first attempt, with an explicit exception to `author.md:633`. On a repeated write failure report the filesystem error and stop. Report refused approval only when Codex actually refuses it. Test both outcomes at line 208.

### 5. P2 · The blocking loop loses the point at which Alex gets each review report

Lines 154–165 and 183 keep `author.md:172–176` and `:358–364` unchanged. Those rules put the review report and the unchanged-design notice in the next message that ends the turn. Stage 2's design at lines 103–105 and 127 also puts the report above the next round's start line. With Codex, round 1 can require changes and round 2 can run to timeout before that turn ends. The start of round 2 and the end of the turn are now different messages. The scenarios at lines 205–209 would pass even if Alex saw only the start lines until timeout.

Specify in section 13 when Codex shows each committed response, including the transition from an unchanged short design to the plan. For example, put the report above the next start announcement and include any outstanding reports when stopping or asking for approval. Check the visible messages in a two-round case. Keep Claude Code's existing order.

## Optional

### 6. P3 · Name the Claude Code version needed for the sandbox startup check

Lines 55 and 77 identify the tested version, but line 185 gives no version requirement. [Claude Code added `sandbox.failIfUnavailable` in 2.1.83](https://code.claude.com/docs/en/changelog#2-1-83). With both sandbox tools absent on 2.1.358, removing that key changed startup from immediate refusal to initialization with a warning that commands would run unsandboxed. Name the tested version in the install requirements and warn that versions before 2.1.83 lack this safeguard.

## Evidence

- `git show 610fb37:<path>` for the spec, source, inherited designs, installation and trial notes, backlog, skill, scripts and scenarios. `git diff 2e0137d 610fb37 -- skills/external-review` was empty.
- In a temporary `git archive` of the pinned files, `node --test tests/external-review/{reviewers,state-turns,harness-start,harness-runs,config,closing-line,lock}.test.cjs` passed 182 tests with none skipped on Node 20.20.2. The state, fingerprint and lock checks above used the test suite's temporary project fixture.
- `claude --version` reported 2.1.358 and `codex --version` reported 0.180.0. Offline `claude -p` startup checks used a temporary home, closed stdin, no credentials and a loopback API address. With an empty `PATH` the proposed flags gave exit 1, a diagnostic on stderr and a result with `is_error: true` and no `result` text. With the tools present the login failure had subtype `success` and `is_error: true`.
- I checked the inherited permissions against Claude Code's documentation. I did not contact an allowed host, run a live model review or test the future two-CLI workflow.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | The guarantee is the qualified one: Claude Code's sandbox as Alex has set it up. Changed in "Goals", in "Limits" (his user settings apply inside the sandbox, and the comparison sees neither a connection nor a write outside the project), in the `install.md` entry and in the approaches, where an enforcing harness is recorded as a2 and not chosen. A probe with a host and a folder allowed in the project's settings is in "What the tests showed": neither widened the sandbox. Allowances in Alex's user settings are stated from the documentation and named as untested, because the test needs a change to his settings. |
| 2 | fixed | Reproduced, also for a server in the project's `.mcp.json`. The start command has `--setting-sources user`; with it neither the hook nor the server ran, and a whole replay loaded the fork and ended clean. "The reviewer" says what applies and what the approval covers, "Limits" names what a project loses, an anti-goal and a goal are added, and the real run through the harness carries a hook and a server whose markers may not appear. |
| 3 | fixed | "Headless scenarios": two hand-offs at least, the first after the scripts are changed and the real run has passed, with the old text, for the baselines; the second after the text is changed. The sentence that the baselines need no refresh is gone, and "What the tests showed" says that the fingerprint covers the scripts. |
| 4 | fixed | Reproduced outside any sandbox. The message keeps the error code and the path and names the sandbox as one possible cause ("The harness"). "What the author does" has the three cases: one more call outside when the first did not run outside, as the one exception to the row for exit code 2; the error and a stop when a call outside failed; a refusal is reported only when there was one. Both outcomes are scenarios, and the script test checks the code and the path. |
| 5 | fixed | "What the author does", "The report of a review": a Codex author says the report, the line about an unchanged short design and the start line, in this order, before it runs the harness, and the message that ends its turn repeats every report since its last turn ended. Claude Code's order stays. A scenario with two rounds checks the visible messages. |
| 6 | fixed | The `install.md` entry names the tested version 2.1.358 and the need for a version that knows `sandbox.failIfUnavailable`, with 2.1.83 as this review cites it from the changelog. I could not confirm that entry myself. |
