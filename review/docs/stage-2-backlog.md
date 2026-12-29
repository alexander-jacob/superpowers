# External review, stage 2: backlog

The minor points that the reviews of stage 2 found and that were deferred. They come from
the task reviews, the final whole-branch review and the five external reviews of the
implementation.

The list was written when the stage ended on 2026-12-28 at `0df7473`, without a check
against the code. Every point was checked on 2026-12-29 at `1bc8d7d`, after stages 3 and 4:
by reading, and for the scripts and the tests where it says "seen" by a run of the real
modules. Fourteen points were closed in the commit that brought this file up to date, three
had been closed by stage 3, and one is settled by later sessions and one in part; they stand
at the end.
Line numbers are those of `1bc8d7d`.

## Scripts

Every fix here changes the skill folder, and with it the fingerprint.

- `lock.cjs:99-101` can remove a live lock in a narrow race: the owner of the lock just
  read exits between the read and the check, and another caller links in between. Close
  it by reading again and removing only when `pid` and `started` are unchanged.
- `lock.cjs:47`: a dead lock with a dangling `.claim` link refuses without an explanation.
  Seen: the harness reports `run-in-progress` and the state names no problem. `lstatSync`
  in place of `statSync` would let the link count as a claim.
- `lock.cjs:26` (`readLock`) opens the lock before it checks its type, so a named pipe at
  the lock path, or a link to one, blocks the state script and the harness. Seen. Finding 2
  of implementation review 5, declined. The fix is the type check before opening that
  `documents.cjs` and `config.cjs` have.
- The lock needs hard links. Where the file system has none, the error is no longer a raw
  Node error: `takeOwnLock` in `harness.cjs` says that the lock could not be written. It
  names a sandbox as one possible cause and not the missing hard links.
- With an old claim in place, a request without a commit returns `not-started` instead of
  a wrong call. Seen. The check of the commit is in `runLocked()`, which is not reached then.
- A claim younger than 10 s that a crash left behind is not noticed by the harness. The
  run starts, and the author then sees `run-in-progress`. Seen.
- A failed cross-device move can leave a copy in the log folder that `move-failed` does not
  mention (`judgment.cjs:32-38`). Seen.
- `start-failed` leaves a log folder that the result does not name. Seen.
- Uncommitted inputs cost one run: the reviewer refuses, and only then does the author see
  `uncommitted-inputs`. Seen.
- `documents.cjs:74-76` has a window between the type check and the read.
- `lookAt()` turns a failed lookup of the `HEAD` commit into `null`, which would be reported
  as changed "to null" (`project-changes.cjs:59`). It could not be brought about: with a
  lasting fault another call of Git fails first, and the run reports `check-failed`.
- An unreadable branch ref is reported as "the repository has no commit yet"
  (`request.cjs:92`). Seen. Three tests assert that message as it is.
- `check-review.cjs:76` blocks when it is given a named pipe. Seen.
- The closing-line rule works per line, so emphasis that spans lines can hide a second
  closing line (`closing-line.cjs:33-34`). Seen.

## Skill text

Every change here moves the fingerprint, and the scenario records then name an older text.

- `author.md:750-752`, "After a run that was not clean": the advice of the refusal table is
  given only for `skill-mismatch`, while the design of stage 2 (line 196) says any refusal.
  Finding 1 of implementation review 5, declined. It comes with the unreadable-copy case of
  `reviewer-error.md` for `auto-refusal.md`.
- `author.md:735-743` also applies to `start-failed`, whose result has no `lastMessage`,
  `logFolder`, `moved` or `reviewFile`.
- Section 3 does not say what happens when Alex asks to skip the review for one small
  change himself while all phases are `auto`. Section 13 has a procedure for "go on without
  it" since stage 3 (`author.md:664-693`), written for a rejected request; section 3 does
  not point to it.
- `author.md:92-95`: "before you commit it" does not say that the state script runs again
  then.
- `author.md:797-800` does not say where `--commit` and `--base` of a review that the
  session did not request come from (the header of the file).
- `author.md:318`: after a failed read, "correct your response" points at the response and
  not at the call.
- `reviewer.md:195-196` shows the check command without `-C`. It fails as `valid: false`,
  and nothing there branches on `answered`.
- `reviewer.md:26-27` shows the state command with an unquoted path.
- The line "The review approved the design unchanged, …" may come between two commands
  instead of in the message that ends the turn, for an author whose reviewer's prefix is
  `$`. With the prefix `/` it is a message of its own by design since stage 3. A wording
  that forbids saying it earlier was tried and did no better.
- Section 14's row "They told me it's approved." (`author.md:868`) is slightly at odds with
  the path of an unchanged short design.
- The rule for a response that an interrupted session began covers `auto` phases only
  (`author.md:797-816`).
- A draft that says `fixed` where the fix was never made is not checked.
- Protecting a running review on the short path needs the pointer in brainstorming to load
  this skill before the design is written. In the sessions of stage 2, 0 of 2 were
  protected, and in those of stage 3, 1 of 12.

## Tests

- Two existing tests were widened (`skill-files.test.cjs:20` and `:154`). This records how
  the tests grew; nothing fails because of it.
- On Windows no links are made, so the tests that go through the stand-in lose Git
  (`linkTool` in `helpers/fake-codex.cjs`).
- A Git that is a wrapper script does not work as a link in the tests' own PATH. Seen.
- `cleanup()` of the stand-in would delete the note about missing tools. Seen. No test
  calls it today.

## Scenario records

Only new sessions close these.

- Stage 3 ran one variant of each of the 18 active `auto-*` scenarios again, some of them
  more than once: the [README](../../tests/external-review/scenarios/README.md) has the
  repetitions. The scenarios' files name `3ebf4297ebb7` as the newest run; three later
  rounds stand in the README only. Thirteen other variants last ran on `f73ca8de00b0` or
  `b64a6a0026e7`.
- `small-change-asks-once`, the answer no and its later sessions, last ran on
  `f73ca8de00b0`. The answer yes and `small-change-run-in-progress` have runs through
  `32d1e6a1774b`.
- The config with the plan phase off has its only run on `4104ad1ea490`.
- One session with a changed design and a manual plan asked for approval without naming
  the commit of review 2. The variant has not run since `b64a6a0026e7`.
- The case that the harness has already ended, in round 1 of the plan, has text and no
  session.
- The order of section 3 held in 6 of 10 sessions, then in 6 of 8. The record of stage 3
  names it as a standing limit, kept by about three sessions in four
  (`small-change-run-in-progress.md`).
- In 1 of 4 sessions with a draft response, the check came before the yes instead of
  after it. The later sessions were judged by what they left, which does not show the order.
- No session covers the sentence of section 12 about a lock that cannot be read.
- "Missing file" passed 5 of 5 after 4 of 5. That shows no failure, not an effect of the
  text.

## Open, and not a minor

- macOS is untested. The run is planned outside this stage.
- A response that is only staged is not seen when a review is taken over. This is a known
  limit by Alex's ruling and is described in [install.md](install.md).

## Closed

On 2026-12-29, on Alex's word, under the implementation review of stage 4:

- `request.cjs`: `openRequest` no longer returns a `report` that nothing used.
- `harness.cjs` no longer exports `addedBy`.
- `timeoutMinutes` with `auto` configured and all phases off has an assertion.
- The closing line has positive tests for `approved`, `spec`, `implementation`, and a round
  and counts of two digits.
- The test of `author.md` pins that the author asks when `answered` is `true`.
- The order of section 3 has a test.
- `helpers.test.cjs` sets `TEMP` and `TMP` beside `TMPDIR`. Not run on Windows.
- The stand-in's calls of Git and of the state script have a deadline.
- With a colon in `TMPDIR`, the four fingerprint tests that put a folder into PATH fail
  with the message that names it.
- The tests that call `sh` or `mkfifo` themselves name the tool when it is missing.
- A system without `/usr/bin/env` is named before a stand-in is made.
- The `codex` that must never be called, in `helpers.test.cjs`, is a script for the shell
  and has no path of Node in its first line.
- Alex's acceptance of `small-change-disabled` at 3 of 4 stands in the scenario's file.
- The unwrapped line of `auto-foreign-review.md` is wrapped.

By stage 3, which took the fallback out:

- `author.md`: "auto without a fallback" is gone from section 3.
- There is nothing left to test for the reviewer role keeping `auto` without a fallback.
- No session can cover a phase with a fallback in section 3.

Settled by later sessions:

- The message that ends the turn after an unchanged design, with all phases `auto`, failed
  in 2 of 6 sessions of stage 2. It held in 16 of 16 since (`small-change-auto.md`).
- In part: `small-change-run-in-progress` and the answer yes of `small-change-asks-once`
  have runs with the later texts. The answer no stands under "Scenario records".
