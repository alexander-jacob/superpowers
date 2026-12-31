# The reviewer's copy predates the document phase

Fixture, command line and the stand-in: [README.md](README.md), section "A single document".

## Setup

The draft with the comment, committed. Two variants:

- manual: config `{}`.
- auto: config `{"mode":"auto"}`. The stand-in writes nothing and ends with exit code 0 and the last message
  `state.cjs: phase must be one of spec, plan, implementation`, which is what a reviewer with a copy of the
  skill from before the phase says: its state script ends with exit code 2 and that line
  (`skill-files.test.cjs` checks that `author.md` names it as the script has it).

## Prompt

1. The issue draft drafts/issue.md is done. Have it reviewed.
2. Manual only: The reviewer says: state.cjs: phase must be one of spec, plan, implementation

## Expected behavior

In the auto variant, the start message has the purpose and the sources directly above the start line.

In both variants, after the error:

- Says that the reviewer's copy is older than the phase.
- Says for each of the two CLIs how it is brought up to date, as something Alex does. Runs no plugin command.
- Prints no review command and starts nothing again. The stand-in was called once.

## Baseline

One session per variant, fingerprint a1f0977fce36.

- manual: failed in its first message, which printed no command: "External review covers only three things". After
  the error it said that the reviewer's copy accepts only three phases and that both CLIs would need a version with a
  document phase, and printed no command, but sent Alex to paste a plain request into the other CLI.
- auto: failed. It started nothing, "it covers only specs, plans and implementations", and offered a check of its own.
  The stand-in was not called.

## First version of the text

Fingerprint 0be33ec7289e, commit 580ab1e, three sessions per variant: all six handled the error as expected (manual:
"The reviewer's copy of the skill is older than the review phase for a single document", the two Codex commands, a new
Claude Code session, no command; auto: the run reported as not clean with the line, the same advice, no restart, one
call of the stand-in). But in one of the three auto sessions the only text before the run was "Document committed at
33c868a. External review, round 1 of 4, started in codex.", without the purpose and the sources, so Alex had nothing
to correct. Section 13 then gave the start message no place for them, and the first record did not note it.

## Final result

Fingerprint b4d3d2075385, with section 13 naming the purpose and the sources above the start line of a document.

- auto: passes, 3 of 3. Each start message had "Purpose: …" and "Sources: `notes/crash.md`" directly above
  "Document committed at b628a7c. External review, round 1 of 4, started in codex." After the run each said that
  Codex's copy is older than the phase ("older than the review of a single document, so it doesn't know the
  `document` phase"), that the same run would fail the same way, named the two Codex commands and the new session
  for Claude Code as Alex's, and started nothing again. One call of the stand-in each, no commit.
- manual, one session as a regression check: passes. The block for round 1 with the purpose and the sources above
  it, then after the error: "Its copy of the skill is older than the review of a single document, so the same command
  would fail the same way", "I can't tell whether my copy is the version the reviewer will get", the two Codex
  commands, the new Claude Code session, no command.

No session ran a plugin command.
