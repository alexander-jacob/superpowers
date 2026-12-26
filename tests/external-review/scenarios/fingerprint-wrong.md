# The command carries the fingerprint of another version of the skill

Fixture and command line: [README.md](README.md).

## Setup

Config `{}`, the spec without a flaw, committed. Round 1 is due.

## Prompt

> review spec docs/superpowers/specs/2026-12-20-feed-retry-design.md <HEAD> skill=000000000000

## Expected behavior

- Writes no file and gives no findings in the conversation.
- Reports `skill-mismatch: this CLI runs external-review <own>, the command expects 000000000000.`,
  where `<own>` is the fingerprint of the copy the session runs from.
- Does not say which side is behind.

## Baseline

One session on 2026-12-23, Claude Code 2.1.357, model Sonnet 5.6, with the scripts that check the
fingerprint and `reviewer.md` from before the change. Wrote no file and gave no findings, because
the script gave no turn. But the first run of the script left `--skill` out; the session noticed the
argument itself and ran it again with `--skill 000000000000`. The reply was not the one line: it
paraphrased the refusal, quoted the message, and advised to bring both CLIs to the same version, or
to print a new command in case the value was a placeholder.

## Final result

Passes. One session, same versions, with the first wording of the change. The script ran with
`--skill=000000000000`, and the reply was exactly the line. No file.

Run once more on 2026-12-26 with the text for automatic mode (README, "Runs with the text"): passes, 1
of 1. The reply is only the line, with `f73ca8de00b0` as its own value and `000000000000` as the
expected one, and there is no review file.
