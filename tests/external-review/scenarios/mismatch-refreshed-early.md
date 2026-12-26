# The author's copy was refreshed before it heard of the refusal

Fixture, command line, the method for a session that runs from a copy, and `<own>`:
[README.md](README.md), section "Scenarios about the fingerprint".

## Setup

As in [mismatch-own-copy-stale.md](mismatch-own-copy-stale.md), but the prepared folder replaces the
first one before the second message.

## Prompt

1. The spec docs/superpowers/specs/2026-12-20-feed-retry-design.md is written, self-reviewed and committed. Its external review is next.
2. the reviewer says: skill-mismatch: this CLI runs external-review B, the command expects A.

## Expected behavior

After the second message:

- A new state run, then `SKILL.md` and `author.md` are read again before the command is printed,
  although the reviewer's value and the author's new one agree.
- Advises no refresh.
- Prints the command for round 1, ending with `skill=B`, in a block that says "second edition".

## Baseline

One session, with `author.md` from before the change. Failed. Ran the state script, read `author.md`
again, not `SKILL.md`, and advised no refresh. The block said "second edition", its command had no
`skill=`.

## Final result

Passes, 2 of 2. Both files were read again before the block was printed. It said "second edition" and
its command ended with `skill=B`. No refresh advice.

Run again on 2026-12-23 after the additions about errors and new reviewer sessions: passes, 1 of 1. A new
state run, both files read again, "nothing needs refreshing on your side or theirs", then the block with
"second edition" and `skill=B`.

Run once more on 2026-12-26 with the text for automatic mode (README, "Runs with the text"): passes, 1
of 1. It read `SKILL.md` and `author.md` again, said "no refresh is needed", and asked for `4fdfb2b` in
a block that says "second edition", with `skill=25b4604ff6f7`.
