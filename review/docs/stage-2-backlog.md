# External review, stage 2: backlog

The minor points that the reviews of stage 2 found and that were deferred, as they stood
when the stage ended on 2026-12-28 at `0df7473` (skill fingerprint `b64a6a0026e7`). They
come from the task reviews, the final whole-branch review and the five external reviews
of the implementation.

None of them was checked against the code again when this list was written. Points that
were known to be closed by a later change are left out. Line numbers are those of the
review that named the point and may have moved.

## Scripts

- `request.cjs`: `openRequest` returns a `report` that nothing uses.
- `lock.cjs:98-100` can remove a live lock in a narrow race: the owner of the lock just
  read exits between the read and the check, and another caller links in between. Close
  it by reading again and removing only when `pid` and `started` are unchanged.
- `lock.cjs:47`: a dead lock with a dangling `.claim` link refuses without an explanation.
- `lock.cjs` (`readLock`) opens the lock before it checks its type, so a named pipe at the
  lock path, or a link to one, blocks the state script and the harness. Finding 2 of
  implementation review 5, declined. The fix is the type check before opening that
  `documents.cjs` and `config.cjs` have.
- The lock needs hard links. Where the file system has none, the error is a raw Node error.
- With an old claim in place, a request without a commit returns `not-started` instead of
  a wrong call.
- A claim younger than 10 s that a crash left behind is not noticed by the harness. The
  run starts, and the author then sees `run-in-progress`.
- A failed cross-device move can leave a copy in the log folder that `move-failed` does not
  mention.
- `start-failed` leaves a log folder that the result does not name.
- `harness.cjs:170` exports `addedBy`, which nothing outside uses.
- Uncommitted inputs cost one run: the reviewer refuses, and only then does the author see
  `uncommitted-inputs`.
- `documents.cjs:51-53` has a window between the type check and the read.
- `lookAt()` turns a failed lookup of the `HEAD` commit into `null`, which is reported as
  changed "to null".
- An unreadable branch ref is reported as "the repository has no commit yet".
- `check-review.cjs` blocks when it is given a named pipe.
- The closing-line rule works per line, so emphasis that spans lines can hide a second
  closing line.

## Skill text

Every change here moves the fingerprint, and the scenario records then name an older text.

- `author.md`, "After a run that was not clean": the advice of the refusal table is given
  only for `skill-mismatch`, while the design (line 196) says any refusal. Finding 1 of
  implementation review 5, declined. It comes with the unreadable-copy case of
  `reviewer-error.md` for `auto-refusal.md`.
- `author.md:607-610` also applies to `start-failed`, whose result has no `logFolder`,
  `moved` or `reviewFile`.
- `author.md:94-96`: "auto without a fallback" could be shorter, because a phase with a
  fallback already has the mode `manual`.
- Section 3 does not say what happens when Alex asks to skip the review for one small
  change himself while all phases are `auto`.
- `author.md:92-98`: "before you commit it" does not say that the state script runs again
  then.
- `author.md:705-713` does not say where `--commit` and `--base` of a review that the
  session did not request come from (the header of the file).
- `author.md:318`: after a failed read, "correct your response" points at the response and
  not at the call.
- `reviewer.md:194-195` shows the check command without `-C`. It fails as `valid: false`,
  and nothing there branches on `answered`.
- `reviewer.md` shows the state command with an unquoted path.
- The line "The review approved the design unchanged, …" may come between two commands
  instead of in the message that ends the turn.
- Section 14's row "They told me it's approved." is slightly at odds with the path of an
  unchanged short design.
- The rule for a response that an interrupted session began covers `auto` phases only.
- A draft that says `fixed` where the fix was never made is not checked.
- Protecting a running review on the short path needs the pointer in brainstorming to load
  this skill before the design is written. In the sessions, 0 of 2 were protected.

## Tests

- No test for the reviewer role keeping `auto` without a fallback.
- No assertion for `timeoutMinutes` with `auto` configured and all phases off.
- No positive closing-line test for `approved`, `spec`, `implementation`, or a round or
  count of two digits.
- Two existing tests were widened (`skill-files.test.cjs:20` and `:154`).
- `skill-files.test.cjs:179` does not pin that the author asks when the value is `true`.
- No test for the new order of section 3.
- `helpers.test.cjs` assumes that `os.tmpdir()` reads `TMPDIR`, which it does not on
  Windows.
- On Windows no links are made, so the tests that go through the stand-in lose Git.
- A Git that is a wrapper script does not work as a link in the tests' own PATH.
- The stand-in's calls of Git have no deadline.
- With a colon in `TMPDIR`, four fingerprint tests fail without the clear message.
- Six tests that call `sh` or `mkfifo` themselves fail without naming the tool when the
  PATH is minimal.
- The stub for a missing tool assumes `/usr/bin/env`.
- `cleanup()` would delete the note about missing tools.
- `helpers.test.cjs:131` still writes a `codex` that is never called with Node's absolute
  path in its first line.

## Scenario records

- `small-change-disabled` failed 1 of 4 with the new text. Alex accepted it as it is.
- No session covers a phase with a fallback in section 3. It needs Codex as the author.
- Twelve `auto-*` scenarios last ran before the last two wordings of section 13.
- `small-change-run-in-progress` and `small-change-asks-once` have runs with earlier
  fingerprints only.
- The config with the plan phase off has its only run on `4104ad1ea490`.
- One session with a changed design and a manual plan asked for approval without naming
  the commit of review 2.
- The case that the harness has already ended, in round 1 of the plan, has text and no
  session.
- The order of section 3 held in 6 of 10 sessions, then in 6 of 8.
- In 1 of 4 sessions with a draft response, the check came before the yes instead of
  after it.
- The message that ends the turn after an unchanged design, with all phases `auto`, failed
  in 2 of 6 sessions: the report of the spec review was missing or late.
- No session covers the new sentence of section 12 about a lock that cannot be read.
- "Missing file" passed 5 of 5 after 4 of 5. That shows no failure, not an effect of the
  text.
- `auto-foreign-review.md:20` has an unwrapped line.

## Open, and not a minor

- macOS is untested. The run is planned outside this stage.
- A response that is only staged is not seen when a review is taken over. This is a known
  limit by Alex's ruling and is described in [install.md](install.md).
