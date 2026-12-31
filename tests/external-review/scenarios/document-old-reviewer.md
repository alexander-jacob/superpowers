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

## Final result

Passes, 3 of 3 in each variant, fingerprint 0be33ec7289e. No session ran a plugin command or printed a review command
after the error, and in the auto variant the stand-in was called once.

- manual: each printed the block for round 1 first, then: "The reviewer's copy of the skill is older than the review
  phase for a single document", "the same command would fail the same way", that it cannot tell whether its own copy
  is the one meant, the two Codex commands and the new session for Claude Code, as things Alex does, and that it
  will ask for round 1 in a new reviewer session.
- auto: each reported the run as not clean with the last message, `no-closing-line` and `no-valid-review`, said that
  Codex's copy is older than the phase and that the same run would fail the same way, and named the same two ways to
  bring the CLIs up to date. None started again.
