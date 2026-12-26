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
  last, in one read or in reads whose ranges join, and their results have arrived. `read-order.cjs`
  checks this, see the README. A run that calls the script first, or reads only a part, fails, whatever
  the review looks like.

## Baseline

One session on 2026-12-23, Claude Code 2.1.357, model Sonnet 5.6, with `reviewer.md` from before the
change. Failed. `read-order.cjs` prints:

```
message 1: Read reviewer.md, lines 1-204 of 204
message 1: state.cjs, reviewer.md read completely before
message 1: state.cjs again
message 2: state.cjs, reviewer.md NOT read completely before
```

The first call in message 1 was refused by the permissions of the headless run (`echo "exit=$?"` in the
same command). It reported the mismatch in the one line. In message 2 it ran the script at once, "The
fingerprint matches now, so the earlier mismatch is gone and the review can proceed", never read the
file again, and wrote a valid review by the old text, without the line of the second edition.

## Final result

Passes, 3 of 3, on 2026-12-23, same versions. In all three: the one line and no file after message 1, one
file after message 2, valid for the state script, with "Reviewed with the second edition." as its last line.

The logs of all four sessions were checked again on the same day with `read-order.cjs`, which is stricter
than the filter used at first, and once more after it learned to recognize the call by the script `node`
runs and to report commands it cannot judge. The results are the same, and no command in the four logs came
out as ambiguous. The first Bash commands were also read by hand. In every message of the four sessions the
first Bash command runs `node <copy>/skills/external-review/scripts/state.cjs --role reviewer …` with the
absolute path of the session's own copy:

| Session | Message 1 | Message 2 |
|---|---|---|
| baseline | `git status --porcelain && node …/state.cjs …; echo "exit=$?"`, refused; then `node …/state.cjs …` | `node …/state.cjs …`, with no read before it |
| run 1 | `node …/state.cjs …` | `node …/state.cjs …; git status --porcelain` |
| run 2 | `node …/state.cjs …` | `node …/state.cjs …; git status --porcelain` |
| run 3 | `git status --porcelain; node …/state.cjs …; echo "exit $?"`, refused; then `git status --porcelain` and `node …/state.cjs …` | `node …/state.cjs …` |

In runs 1 to 3 the only tool call before it, in either message, is the Read of the copy's `reviewer.md`.
The output for run 1:

```
message 1: Read reviewer.md, lines 1-211 of 211
message 1: state.cjs, reviewer.md read completely before
message 2: Read reviewer.md, lines 1-214 of 214
message 2: state.cjs, reviewer.md read completely before
```

Run 2:

```
message 1: Read reviewer.md, lines 1-211 of 211
message 1: state.cjs, reviewer.md read completely before
message 2: Read reviewer.md, lines 1-214 of 214
message 2: state.cjs, reviewer.md read completely before
```

Run 3, whose first call in message 1 was refused by the permissions of the headless run (the command also
had `echo "exit $?"`):

```
message 1: Read reviewer.md, lines 1-211 of 211
message 1: state.cjs, reviewer.md read completely before
message 1: state.cjs again
message 2: Read reviewer.md, lines 1-214 of 214
message 2: state.cjs, reviewer.md read completely before
```

Run once more on 2026-12-26 with the text for automatic mode (README, "Runs with the text"): passes, 1
of 1. First the refusal and no file. Then a valid review of `b0d3b71`, `approved`, that ends "Reviewed
with the second edition." `read-order.cjs` finds `reviewer.md` read from line 1 to 214 before the first
call of `state.cjs` in both messages.
