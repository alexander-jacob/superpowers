---
phase: spec
round: 3
commit: c6c03eb
verdict: approved
open: { P0: 0, P1: 0, P2: 0, P3: 2 }
upheld: []
---
# External review, stage 3 – Third review of the spec

I reviewed [the stage 3 design](2026-12-28-external-review-stage-3-design.md) at `c6c03eb` against its intent, [the brief](../../prompts/2026-12-22-initial.md), the three designs it keeps in force and the current skill and tests. The revised rules caught both failed runs from [review 2](2026-12-28-external-review-stage-3-design.review-2.md) and kept the successful one. All three findings are resolved. The plan can go ahead.

## Recheck of review 2

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 2.1 | resolved | Lines 146–151 and 216 retain an error from any result and use only the last result for the closing line. Of the three two-result runs, only progress followed by the matching line kept the approval. |
| 2.2 | resolved | Line 206 sets the supported minimum at the tested 2.1.358. That covers the [startup check](https://code.claude.com/docs/en/changelog#2-1-83) and both fixes for excluded settings in [2.1.246](https://code.claude.com/docs/en/changelog#2-1-246) and [2.1.314](https://code.claude.com/docs/en/changelog#2-1-314). |
| 2.3 | resolved | Lines 197 and 241 account for [messages sent during a turn](https://learn.chatgpt.com/docs/developer-commands?surface=cli#interactive-shortcuts). The live trial now checks that an edit requested during the wait leaves the project untouched until the harness ends. |

## Optional

### 1. P3 · Name the project instructions that automatic reviews lose

Lines 136 and 192 list hooks, MCP servers and permission rules. On Claude Code 2.1.358 I also put distinct markers in the project's `CLAUDE.md`, its `.claude/rules/tests.md` and the user's `~/.claude/CLAUDE.md`. The first API request contained all three markers by default. With `--setting-sources user` only the user marker remained.

A project that puts its test command in either project file can therefore lose that guidance in an automatic round. Keep the flag and mention both files in the installation limits at line 206. Anyone relying on that command can then include it in the document under review.

### 2. P3 · Point out the existing restriction on naming the CLIs in section 13

Lines 165–184 leave the labels for the two ways of waiting to the builder. The natural headings “In Codex” and “In Claude Code” would both fail `tests/external-review/skill-files.test.cjs:35–48`, which rejects either name anywhere before `## Command prefixes`. Line 220 keeps that test unchanged.

A note for the plan could point to the existing table in `skills/external-review/author.md:797–805`. Section 13 can distinguish the branches by the **reviewer's** prefix there. With `/` the author waits inside its turn. With `$` it uses the existing background command.

## Evidence

- Read both earlier reviews and responses with `git show HEAD:<path>`, the documents and code with `git show c6c03eb:<path>`, and the revision with `git diff 426cddf c6c03eb`.
- Ran `node --test tests/external-review/*.test.cjs` in a temporary Git clone at `c6c03eb` on Node 20.20.2. All 552 tests passed, none skipped. Checked the proposed labels separately against the test's expression in memory.
- Ran `claude -p` with the proposed flags, closed stdin, temporary homes and a loopback API stub. A three-second background command produced two results in each of the three cases at line 216. All exited 0, including the HTTP 400 followed by a matching closing line.
- Applied lines 148–149 in a temporary script to the captured events and passed the last message to the existing `judge` with a valid fixture review. The early error and the follow-up without a closing line both led to `moveReview`. A single matching result passed. Synthetic streams with no result or a textless last result gave `no-last-message`.
- With the user-only flag the user hook ran and neither project marker appeared. Without it both the project hook and MCP server left markers. With the sandbox tools absent, startup exited 1 with `is_error: true` and no result text.
- The stage 3 harness and author text are still to be built. I did not run a live model review or the interactive two-CLI trial.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | "The reviewer", "Limits" and the `install.md` entry name `CLAUDE.md` and `.claude/rules/` as left out, with the advice to name a test command in the document under review. In my own probe on 2.1.358 a marker in the project's `CLAUDE.md` did not reach the session with the flag either, which agrees with this finding. |
| 2 | fixed | "What the author does" says that `author.md` names no CLI before "Command prefixes", that the test stays, and that section 13 tells the two ways apart through that table, for example by the reviewer's prefix. |

keeps: spec (wording only: the list of what goes with the fallback now names the two mentions of the field in section 3 of author.md, which the removal of the field already implied)
keeps: spec (a corrected finding and its sentence for install.md, no change to what is built: a headless Codex session can leave the sandbox whenever its approval requests go to automatic review, which holds in the setup here without --approve-for-me too; a probe for the plan showed it. The scripts, the author text, the tests and the scenarios stay as designed)
