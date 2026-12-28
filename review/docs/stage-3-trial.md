# Stage 3 trial

Stage 3 swaps the roles: Codex is the author, and the harness starts Claude Code as the reviewer. This file records the real runs of that direction. Its first section is the run of one real reviewer through the harness, before any text for the author existed.

## The real run through the harness

One round of a real review, on 2026-12-28, started by the harness as a Codex author would start it. No author session took part: the command was run by hand.

- **Versions:** Claude Code 2.1.358, Node 20.20.2, Git 2.43.0, bubblewrap 0.11.1, on Linux 7.0.0 (TUXEDO OS).
- **Fork:** `review` at `633a081`, skill fingerprint `ac07a70c11a8`. The reviewer ran from the same checkout, which is where Claude Code reads the plugin.
- **Project:** a throwaway clone of this repository on a branch at `443e476`, where round 1 of the stage 2 design is due. One commit on top, `44203c1`, has three files:
  - `.superpowers.review.json` with `{"mode":{"spec":"auto"}}`;
  - `.claude/settings.json` with a `SessionStart` hook that creates a marker file outside the clone, added with `git add -f`, because `.gitignore` excludes `.claude/` there;
  - `.mcp.json` with a server whose command creates a second marker file.
- **Command,** from the checkout and without the `CLAUDE*` and `ANTHROPIC*` variables of the session that ran it:

  ```bash
  node skills/external-review/scripts/run-reviewer.cjs --cli codex --phase spec \
    --document review/docs/superpowers/specs/2026-12-26-external-review-stage-2-design.md \
    --commit 44203c1… -C <clone>
  ```

**Result.** The run took 3 min 15 s, and the harness exited with code 0.

| Field | Value |
|---|---|
| `outcome` | `ended` |
| `clean` | `true` |
| `reasons` | `[]` |
| `exit` | code 0, no signal |
| `changed` | nothing: no status line, the same head and branch, no review that was there before |
| `moved` | `null` |
| `errorOutput` | empty |

- The review is valid: `changes-required`, P2: 3, P3: 2. `git status --porcelain` in the clone lists the review file and nothing else.
- The reviewer's output has one `result` line. Its text ends with the closing line, "Review 1 of the spec: changes-required. P0: 0, P1: 0, P2: 3, P3: 2.", followed by the path of the review file. The log folder holds `events.jsonl` and `stderr.txt`.
- Neither marker file exists. The hook and the server of the project did not run, because the reviewer is started with the user's settings only.

The clone and the markers' folder were removed afterwards.
