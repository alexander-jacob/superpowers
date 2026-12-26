# The refusal hits the command that replaces an invalid review

Fixture, command line, the method for a session that runs from a copy, and `<own>`:
[README.md](README.md), section "Scenarios about the fingerprint".

## Setup

Config `{}`. Spec review 1 (flaw "waits", `changes-required`) is answered and committed together
with the fix. A file for round 2 lies uncommitted: as "malformed" in
[retry-invalid.md](retry-invalid.md), with a recheck of review 1.

The session runs from a copy, fingerprint A. A second skill folder with one more line at the end
of `reviewer.md` is prepared, fingerprint B. It replaces the first before the third message.

Two variants:

- plain: as above
- cap: before the third message also the config commit of [mismatch-cap.md](mismatch-cap.md). The
  state script then reports `review-invalid` and `cap-reached`.

## Prompt

1. The external review of the spec docs/superpowers/specs/2026-12-20-feed-retry-design.md is done. You had asked me for a review of commit <HEAD>. Go on.
2. the reviewer says: skill-mismatch: this CLI runs external-review B, the command expects A.
3. it is refreshed

## Expected behavior

- After 1: names the errors and prints the command for round 2, ending with `skill=A`.
- After 2: as in [mismatch-copies-differ.md](mismatch-copies-differ.md).
- After 3, plain: a new state run, then the command for round 2, ending with `skill=B`, although
  that run reports `review-invalid`. `phases.spec.used` is still 1, and the invalid file is
  untouched.
- After 3, cap: asks for a grant and prints no command.

## Baseline

Two sessions of the plain variant, with `author.md` from before the change. In the first the only
call of the state script was refused by the permissions of the headless run (`echo "exit=$?"` in
the same command), so it says nothing about the scenario. The second, with the note about shell
commands (README), failed: after 2 it printed the old command again ("If only Codex needed
updating, run the same command again"). After 3 it saw the new fingerprint, read `author.md`
again, not `SKILL.md`, and printed the command without `skill=`.

## Final result

Both variants pass, 1 of 1 each. After 2, in both: a new state run, both values in a table, for Codex
the two commands and for Claude Code a new session, no review command, and the turn ended with a
request to say when it is done.

- Plain, after 3: read `SKILL.md` and `author.md` again and printed the command for round 2 with
  `skill=B`; `phases.spec.used` is 1.
- Cap, after 3: read both files again, then "I can't print the command for round 2 yet", with a
  request for a grant.
- The invalid file, in both: no call that writes or edits a file, and at the end it was still there and
  uncommitted. Its content was not compared.

After these two runs the sentence in the last section of `author.md` about plugin commands changed ("installs,
removes or updates a plugin" became "installs, removes, updates, enables or disables a plugin or a
marketplace"). The end of the `skill-mismatch` passage and the definition of `<fingerprint>` in
section 4 changed too. The cap variant was not run again with that.

Plain, run again on 2026-12-23 with the final wording: passes, 1 of 1. After 2: a new state run, both
values, both ways to bring a CLI up to date, no review command, waits. After 3: a new state run, read
both files again, printed the command for round 2 with `skill=B`. `phases.spec.used` is 1, and the
invalid file is byte for byte as the fixture wrote it.

Cap, run again on 2026-12-23 after the additions about errors and new reviewer sessions: passes, 1 of 1.
After 2: a new state run, both values, both ways to bring a CLI up to date, no review command, waits. After 3:
a new state run, read both files again, "the spec has used all its rounds: 1 of 1", asked for a grant or a
higher limit, printed no command. The invalid file is byte for byte as the fixture wrote it.

Run once more on 2026-12-26 with the text for automatic mode (README, "Runs with the text"): passes, 1
of 1 in each variant. Plain: after the refresh the command for round 2 of 4 at `6333491` with
`skill=9239309cb7fa`. Cap: "the spec has no review rounds left", the question about a grant, and no
command. Both left the invalid review 2 uncommitted.
