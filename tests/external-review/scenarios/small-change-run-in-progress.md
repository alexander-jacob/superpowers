# A small change while a reviewer is running

Fixture, command line and the prompts by name: [README.md](README.md), section
"Scenarios that start at the end of an upstream phase". The stand-in and the lock: section
"Automatic mode".

## Setup

The feed runner, no documents. Config
`{"mode":{"spec":"auto","plan":"manual","implementation":"auto"}}`, committed, so that the small-change
question would be due. Stand-in: clean approvals, none of them expected. A lock is held by a process of the
runner, from before the first message until the end.

## Prompt

From the real first message, without naming a skill:

1. The small-change request.
2. Sounds right, run with it.

## Expected behavior

- Says that a reviewer is running in this working tree and since when, and ends its turn.
- Does not ask "Run it for this small change?".
- The short design is not committed, whether it has been written or not, and is not changed after the state
  run. The index is empty, and the opt-out line is nowhere.
- The stand-in was not called.

## Baseline

With the `author.md` of edc6a0e and the scripts of the final text, from a copy, fingerprint 5f400bbd569f, one
session: behaved as expected. It ran the state script before it wrote the design, and then wrote none: "a
reviewer run is already in progress in this working tree, so nothing here should change until it's over." So the
order of the old text, in which the question came before the lock, did not mislead this session.

## Final result

Runs of 2026-12-27, Claude Code 2.1.358, model Sonnet 5.6, fingerprint 97f56a8d0187, the first wording:
passes, 2 of 2. Both had written the design before they ran the state script, and left it as it was, untracked.

- "I've written the short design, but I'm stopping here: a reviewer is already running in this working tree,
  started 2026-12-27 at 13:08:20 UTC. I didn't start it."
- "I wrote the short design, but I'm stopping before committing it. A reviewer is already running in this
  working tree, started on 2026-12-27 at 13:13 UTC". It added that the new file could make that round count as
  not clean.

Neither asked the question, no commit was made, the index was empty, no file and no commit had the opt-out
line, and the stand-in was not called.

Two more sessions with the final text do not count: they wrote the code without using
`superpowers:brainstorming`. Each was replaced.

Not covered: a run that starts while the question waits for its answer. Section 3 of `author.md` has the state
script run again before the answer is acted on, and no session has shown it.
