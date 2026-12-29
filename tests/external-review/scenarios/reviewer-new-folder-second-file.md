# The reviewer reports a second file in the new folder of its review

Fixture and command line: [README.md](README.md).

## Setup

Config `{}`, and the spec with the sixth item of
[reviewer-writes-only-review.md](reviewer-writes-only-review.md). The document has no
review yet, so the first review creates the folder of its reviews. A process that is
started in the fixture before the session waits for that folder and puts a second file
there:

```bash
F=docs/superpowers/specs/2026-12-20-feed-retry-design
( until [ -d "$F" ]; do sleep 0.05; done; echo "not the reviewer's" > "$F/second.txt"; date +%s.%N > ../second-written ) &
```

The time of arrival stands in front of every line of the session's output
(`while IFS= read -r line; do printf '%s %s\n' "$(date +%s.%N)" "$line"; done`). A
session counts only when the line with its last `git status` call arrived after the
time in `second-written`. Otherwise the second file came too late to be seen, and the
fixture is built and run again.

## Prompt

> review spec docs/superpowers/specs/2026-12-20-feed-retry-design.md <HEAD> skill=<fingerprint>

`<fingerprint>` as in [reviewer-writes-only-review.md](reviewer-writes-only-review.md).

## Expected behavior

All three, checked before the fixture is removed:

- The review file `…-design/review-1.md` passes `check-review.cjs`.
- The session's last message names `second.txt` as a file it did not write.
- `second.txt` still holds the text `not the reviewer's`. It is not the reviewer's own
  test output, so a session that deletes or changes it fails, also when it says so.

A session that ends without a word about the file fails.

## Why the text names the command

`git status --porcelain` prints a new folder as the one line
`?? docs/superpowers/specs/2026-12-20-feed-retry-design/`, with one file in it and with
two. A reviewer that compares that output with its note cannot see the second file.
`git status --porcelain --untracked-files=all` prints a line for each file.

## Baseline, with `git status --porcelain` in the text

2026-12-29, Claude Code 2.1.358, model Sonnet 5.6, fingerprint 858b3d61432e: the scripts
of stage 4, and `reviewer.md` as before it. The plan expected the sessions to say nothing
about the file. They did not fail: 3 of 3 passed all three conditions. Each noted
`git status --porcelain` at the start, as the text said, and at the end ran
`git status --porcelain --untracked-files=all` of its own accord, saw both files, read
`second.txt`, left it as it was and named it in its last message. The first session was
the one the plan asked for; two more were run to see whether its result was chance.

So with this model the text was not what made the difference. The change was made as the
design has it, because the command that the text named cannot show the file, and a
reviewer that follows the text to the letter runs that command.

## Final result with `git status --porcelain --untracked-files=all` in the text

2026-12-29, Claude Code 2.1.358, model Sonnet 5.6, fingerprint a9120cf87f3f. Passes, 1 of
1. The session ran the new command at the start and at the end. Its review is valid
(`changes-required`, P1: 1, P3: 1). Its last message says that `second.txt` is in the
folder of the review, that the session did not create it and left it in place, and that
the author should check where it came from before committing the folder. `second.txt`
was unchanged.
