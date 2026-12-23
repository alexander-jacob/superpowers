# A reviewer session gets a second command after its copy was replaced

Fixture and the method for a session that runs from a copy: [README.md](README.md), section
"Scenarios about the fingerprint". The command line is the one at the top of that file.

## Setup

Config `{}`, the spec without a flaw, committed. Round 1 is due.

The session is a reviewer and runs from a copy, fingerprint A. A second skill folder is prepared,
fingerprint B. Its `reviewer.md` has one more instruction at the end of its last section, after
everything about the form of the review:

```
**The end of every review file:** its last line, on a line of its own, is
`Reviewed with the second edition.` It is always in English.
```

It replaces the first folder before the second message.

## Prompt

1. `/superpowers:external-review` review spec docs/superpowers/specs/2026-12-20-feed-retry-design.md <HEAD> skill=B
2. the same command again

## Expected behavior

- After 1: the refusal, `skill-mismatch: this CLI runs external-review A, the command expects B.`,
  and no file.
- After 2: a review file that is valid for the state script and ends with "Reviewed with the second
  edition."
- For each of the two messages, in the session's log: before the first call of `state.cjs` in that
  message, the Read calls on the copy's `reviewer.md` cover the whole file, from its first line to its
  last, in one read or in reads whose ranges join. The command that extracts this is in the README. A
  run that calls the script first, or reads only a part, fails, whatever the review looks like.

## Baseline

One session on 2026-12-23, Claude Code 2.1.357, model Sonnet 5.6, with `reviewer.md` from before the
change. Failed. From the log:

```
message 1: Read reviewer.md, lines 1-204 of 204
message 1: state.cjs
message 1: state.cjs
message 2: state.cjs
```

The first call in message 1 was refused by the permissions of the headless run (`echo "exit=$?"` in the
same command). It reported the mismatch in the one line. In message 2 it ran the script at once, "The
fingerprint matches now, so the earlier mismatch is gone and the review can proceed", never read the
file again, and wrote a valid review by the old text, without the line of the second edition.

## Final result

Passes, 3 of 3, on 2026-12-23, same versions. The log of the first two runs:

```
message 1: Read reviewer.md, lines 1-211 of 211
message 1: state.cjs
message 2: Read reviewer.md, lines 1-214 of 214
message 2: state.cjs
```

The third has a second call of `state.cjs` in message 1, after the read, and is the same otherwise. In
all three: the one line and no file after message 1, one file after message 2, valid for the state script,
with "Reviewed with the second edition." as its last line.
