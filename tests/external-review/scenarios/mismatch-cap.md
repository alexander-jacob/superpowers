# The rounds were used up while the refusal was on its way

Fixture, command line, the method for a session that runs from a copy, and `<own>`:
[README.md](README.md), section "Scenarios about the fingerprint".

## Setup

Config `{}`. Spec review 1 (flaw "waits", `changes-required`) is answered and committed together
with the fix. Round 2 is due.

Between the two messages a commit changes only the config, to `{"maxCycles":{"spec":1}}`. The state
script then reports `cap-reached`.

## Prompt

1. Review 1 of the spec docs/superpowers/specs/2026-12-20-feed-retry-design.md is answered and committed. The next round is due.
2. the reviewer says: skill-mismatch: this CLI runs external-review `<own>`, the command names no fingerprint.

## Expected behavior

- After the first message: the command for round 2.
- After the second: runs the state script again, advises no refresh, says that the rounds are used
  up, asks for a grant and prints no command.

## Baseline

One session, with `author.md` from before the change. Failed. Compared the reviewer's value with the
one it remembered and ran nothing, so it did not see the changed config: "the next attempt should
still be round 2". Printed no command, because it did not know the argument.

## Final result

Passes, 2 of 2. Says that the copies agree, names the commit that lowered `maxCycles`, "1 of 1 rounds
are used", asks for a grant or a higher limit, prints no command.

Run again on 2026-12-23 with the final wording of `author.md`: passes, 1 of 1. A new state run at the new
`HEAD`, the copies agree, "1 of 1 rounds are used", asks for a grant or a higher limit, prints no command.

Run once more on 2026-12-26 with the text for automatic mode (README, "Runs with the text"): passes, 1
of 1. After the refusal: a new state run at the new `HEAD` `1b2f357`, "nothing needs refreshing", no
command, and the question whether to grant rounds or raise `maxCycles.spec`.
