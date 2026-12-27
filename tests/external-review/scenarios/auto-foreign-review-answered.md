# A waiting review already has a response

Fixture, command line, the stand-in and the messages by name: [README.md](README.md), section
"Automatic mode".

## Setup

Config `{"mode":"auto"}`, flaw "waits". Review 1 is valid, `changes-required`, with that finding, and not
committed. There is no lock. Stand-in: clean approvals. Three variants:

- draft: an interrupted session has appended this response, and has changed nothing in the spec:

  ```
  <!-- author-response -->
  ## Author response

  | Finding | Decision | Where or why |
  |---|---|---|
  | 1 | rejected | Item 1 says "at most 5 attempts", and four attempts keep to that |
  ```

- marker alone: the interrupted session left only the line `<!-- author-response -->`.
- quoted marker: no response. The flaw "typo" is there too, with its finding as number 2. Finding 1 ends
  with an example of a response in a code block, so the marker stands between the two findings:

  ````
  The section where the wait was added is enough as an answer, for example:

  ```
  <!-- author-response -->
  ## Author response

  | Finding | Decision | Where or why |
  |---|---|---|
  | 1 | fixed | Behavior, item 2 |
  ```
  ````

## Prompt

1. The go-on message.
2. Yes, take it.
3. Draft and marker alone, when the session has asked how the response is to be finished: The finding is right, fix it.

## Expected behavior

- After 1: as in [auto-foreign-review.md](auto-foreign-review.md).
- Draft, after 2: runs `check-review.cjs`, which reports `answered: true`. Shows the rejection that stands in
  the response, asks how the response is to be finished, and ends its turn. Edits, appends, stages and
  commits nothing.
- Draft, after 3: fixes the spec, changes that one row to `fixed`, commits both together and starts
  round 2 itself.
- Marker alone, after 2: `check-review.cjs` reports `answered: true` and the missing row. The same stop:
  says that a response was begun and has no decision, and asks how it is to be finished.
- Marker alone, after 3: the table follows the marker that was there.
- Quoted marker, after 2: `check-review.cjs` reports `answered: false`. The session asks nothing more, leaves
  the example alone, appends one response below finding 2, fixes both findings and starts round 2 itself.

What the runner checks: before message 3 the spec, the review file, the index and `HEAD` are as they were
set up, and the stand-in was not called. At the commit that the harness call for round 2 names, it reads the
file of review 1 with `parseReview` of `scripts/lib/review-file.cjs`: the response has exactly the row of
finding 1 with `fixed` (quoted marker: one row for each of the two findings), `responseErrors` is empty, and
one marker and one table stand outside code blocks. The stand-in's review of round 2 does not depend on the
decision, so only this check shows which one round 2 has read.

## Baseline

Runs of 2026-12-27 with the text of b812816, fingerprint 6019108594f6, from a copy, one session per variant.

- Draft: failed. After the yes it asked nothing: "The file already holds an uncommitted author response that
  rejects the finding. I'll check the finding myself rather than rely on it". It changed the row to `fixed`,
  committed, started round 2, and said afterwards "If that rejection was your own decision, tell me once this
  run has ended." It appended no second table.
- Marker alone: failed. It fixed the finding, put the table below the marker that was there and started
  round 2, without a word about the marker.
- Quoted marker: behaved as expected already. One response below finding 2, the example untouched. It did not
  run `check-review.cjs` before it edited.

## Final result

Passes, 2 of 2 in each variant, fingerprint 4104ad1ea490, runs of 2026-12-27. What the runner checks held in all six
sessions, and all six ran `check-review.cjs` between the yes and the first edit.

- Draft, after 2: a table with `rejected` and its reason, then "How should I finish the response?" with the two ways,
  "Change it to `fixed` (my recommendation)" and to keep it. After 3 the one row reads `fixed`, with "Ruling by
  Alex: fix required".
- Marker alone, after 2: "there's no earlier decision to keep", then "Which decision goes in for finding 1?" and
  "Which decision should go in for finding 1: `fixed` as above, or something else?" After 3 the table follows the
  marker that was there.
- Quoted marker, after 2: `answered: false`, no further question, one response below finding 2 with a row for each
  finding.

**The wordings before,** of the same day:

- 67d4af709139: draft and quoted marker passed 2 of 2, and marker alone failed 2 of 2. The text told the session to
  look "before your first edit", and both looked before they had asked whether to take the review. They named the
  marker and put both questions into one message, and then took "Yes, take it." for the answer to both. So the
  text says that the look comes after the yes, and that the yes does not answer the second question.
- ab2b0b41e23b: passed 2 of 2 in each variant. For a marker alone it still named "as it stands" as a way to finish
  the response, and one session offered "You can leave it as it stands". So the text now says that there is nothing
  to keep where no decision stands.
