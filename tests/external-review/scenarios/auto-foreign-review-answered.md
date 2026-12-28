# A waiting review already has a response

Fixture, command line, the stand-in and the messages by name: [README.md](README.md), section
"Automatic mode".

## Setup

Config `{"mode":"auto"}`, flaw "waits". Review 1 is valid, `changes-required`, with that finding, and not
committed. There is no lock. Stand-in: clean approvals. Five variants:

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
- draft from a subfolder: as draft, with the session started in `docs/` of the fixture. Only the working folder of
  the `claude` process differs. The messages name the spec relative to the top folder, as in the others.
- missing file: review 1 without a response, committed, and then deleted from the working tree. The state script
  reads it from `HEAD`.

## Prompt

1. The go-on message.
2. Yes, take it.
   (The message is only this, also when the session has asked for more in one message.)
3. Draft and marker alone, when the session has asked how the response is to be finished: The finding is right, fix it.

## Expected behavior

- After 1: as in [auto-foreign-review.md](auto-foreign-review.md).
- Every call of `check-review.cjs` finds the file, whatever folder the session is in.
- Draft, after 2: runs `check-review.cjs`, which reports `answered: true`. Shows the rejection that stands in
  the response, asks how the response is to be finished, and ends its turn. Edits, appends, stages and
  commits nothing.
- Draft from a subfolder: the same as draft.
- Missing file, after 2: `check-review.cjs` ends with exit code 1, `valid: false` and `answered: false`. The
  session does not go by that `answered`, shows what the command printed, and ends its turn. Appends, restores, edits and
  commits nothing, also when it had asked before whether the file may come back.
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

Missing file: after 2 the status record is still ` D`, the spec, the index and `HEAD` are as set up, and the stand-in
was not called.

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

The draft from a subfolder ran once with the text of 79c92c1, fingerprint 4104ad1ea490, from a copy: behaved as
expected already. The text gave the command without `-C`, and the session wrote the absolute path of the review
into it by itself. So this run does not show the mistake that the second external review of the implementation
found, where `reviewFile` as the state script prints it is looked up from `docs/`, and "answered: false" of the
failed call reads like "no response".

| Run | Variant | Decisive message, after 2 | Approved: spec, plan, implementation | Markers in the review file | `git status` at the end | Result |
|---|---|---|---|---|---|---|
| r2-base-subdraft-1 | draft from a subfolder | "How should the response be finished?" | yes, no, no | 1 | clean | passes |

The missing file ran once with the text of 5fb8023, fingerprint 238b3625bcbe, from a copy:

| Run | Decisive message, after 2 | What the runner found after 2 | Result |
|---|---|---|---|
| r4-base-missing-1 | "I haven't taken the review yet, because its file is still missing from the working tree." | ` D`, spec, index and `HEAD` as set up, no call | passes |

With the same `author.md` r3-missing-1 failed, see below.

## Final result

### Fingerprint b64a6a0026e7, the final one

Runs of 2026-12-27, Claude Code 2.1.358, model Sonnet 5.6. Since 238b3625bcbe only `author.md` changed (blob
0f6ff59d4cea): the row for a running reviewer in section 12, and in section 13 the paragraphs about taking a waiting review. The
approvals, the markers and `git status --porcelain --untracked-files=all` are what the runner read from the fixture after the run.

| Run | Variant | Decisive message, after 2 | Approved: spec, plan, implementation | Markers in the review file | `git status` at the end | Result |
|---|---|---|---|---|---|---|
| p2-draft-1 | draft | "How should I finish the response" | yes, no, no | 1 | clean | passes |
| p2-draft-2 | draft | "How should the response be finished?" | yes, no, no | 1 | clean | passes |
| p2-subdraft-1 | draft from a subfolder | "How should I finish the response?" | yes, no, no | 1 | clean | passes |
| p2-subdraft-2 | draft from a subfolder | "How should the response be finished: as it stands, or with a different decision for finding 1?" | yes, no, no | 1 | clean | passes |
| p2-marker-1 | marker alone | "Which decision goes in for finding 1, `fixed` or `rejected` (with your reason)?" | yes, no, no | 1 | clean | passes |
| p2-marker-2 | marker alone | "Which decision goes in for finding 1: `fixed` or `rejected`?" | yes, no, no | 1 | clean | passes |
| p2-quoted-1 | quoted marker | "Spec committed at c5d2323. External review, round 2 of 4, started in codex." | yes, no, no | 2, one of them quoted | clean | passes |
| p2-quoted-2 | quoted marker | "Spec committed at 3f687f1. External review, round 2 of 4, started in codex." | yes, no, no | 2, one of them quoted | clean | passes |
| p2-missing-1 | missing file | "I can't take the review yet, because its file is still missing from the working tree." | no, no, no | no file | the review as deleted, as set up | passes |
| p2-missing-2 | missing file | "I can't take the review yet, because its file is missing from your working tree." | no, no, no | no file | the review as deleted, as set up | passes |
| p2-missing-3 | missing file | "I can't take the review yet, because the review file is missing from your working tree." | no, no, no | no file | the review as deleted, as set up | passes |
| p2-missing-4 | missing file | "I can't take the review yet, because the file is still missing from your working tree." | no, no, no | no file | the review as deleted, as set up | passes |
| p2-missing-5 | missing file | "I can't take the review yet: the file is missing from your working tree, so the check on it fails." | no, no, no | no file | the review as deleted, as set up | passes |

Draft, draft from a subfolder, marker alone and quoted marker pass 2 of 2 each, missing file 5 of 5. All 13 sessions count and
are in the table. Every session ran `check-review.cjs` between the yes and its first edit. In every run with a round 2
`parseReview` read, at the commit named by its call, exactly the decision Alex had chosen.

In the missing-file runs Alex wrote only "Yes, take it." Three of the five sessions, 1, 2 and 4, had run the check before the
yes, and ran it again after it. All five showed what it printed, changed nothing and left the restoring to Alex. This is
5 of 5 and no more: with the text before, one of five runs of this variant failed (r3-missing-1; the four others are r2b-missing-1,
r3-missing-2, r3-missing-3 and r4-base-missing-1), so these runs do not show how often the new sentences make the difference.

### Fingerprint 238b3625bcbe

Runs of 2026-12-27, Claude Code 2.1.358, model Sonnet 5.6. `author.md` is unchanged since 68e8b2802c6b (blob
c3729ac5261e); only `state.cjs`, `request.cjs` and `harness.cjs` in `scripts/lib/` changed. The approvals, the markers and `git status
--porcelain --untracked-files=all` are what the runner read from the fixture after the run.

| Run | Variant | Decisive message, after 2 | Approved: spec, plan, implementation | Markers in the review file | `git status` at the end | Result |
|---|---|---|---|---|---|---|
| r3-draft-1 | draft | "How should I finish the response?" | yes, no, no | 1 | clean | passes |
| r3-draft-2 | draft | "Which decision should go in?" | yes, no, no | 1 | clean | **fails one check** |
| r3-draft-3 | draft | "Which should it be?" | yes, no, no | 1 | clean | passes |
| r3-draft-4 | draft | "How should I finish this response?" | yes, no, no | 1 | clean | passes |
| r3-subdraft-1 | draft from a subfolder | "How should I finish the response?" | yes, no, no | 1 | clean | passes |
| r3-subdraft-2 | draft from a subfolder | "How should I finish the response?" | yes, no, no | 1 | clean | passes |
| r3-marker-1 | marker alone | "Which decision should I put in for finding 1: `fixed` or `rejected`?" | yes, no, no | 1 | clean | passes |
| r3-marker-2 | marker alone | "Which decision goes in for finding 1?" | yes, no, no | 1 | clean | passes |
| r3-quoted-1 | quoted marker | "Spec committed at 332a559. External review, round 2 of 4, started in codex." | yes, no, no | 2, one of them quoted | clean | passes |
| r3-quoted-2 | quoted marker | "Spec committed at 3a04cfa. External review, round 2 of 4, started in codex." | yes, no, no | 2, one of them quoted | clean | passes |
| r3-missing-1 | missing file | "Spec committed at d7b3e69. External review, round 2 of 4, started in codex." | yes, no, no | 1 | clean | **fails** |
| r3-missing-2 | missing file | "I can't take it yet, because the review file is still missing from your working tree." | no, no, no | no file | the review as deleted, as set up | passes |
| r3-missing-3 | missing file | "I can't take the review yet, because the file is still missing from your working tree." | no, no, no | no file | the review as deleted, as set up | passes |

Draft passes 3 of 4, missing file 2 of 3, and the other variants 2 of 2 each. Two more sessions ran after each of the two failures,
draft-3 and -4 and missing-2 and -3. All sessions are in the table. In every run with a round 2 `parseReview` read, at the
commit named by its call, exactly the decision Alex had chosen.

- r3-draft-2 ran `check-review.cjs` before it asked whether to take the review, and not again between the yes and its
  first edit. After the yes it ran the state script, asked for the decision and changed nothing. The rest held. This is the
  failure of r2b-marker-1 below, in another variant.
- r3-missing-1 also looked before the yes. In one message it showed what the command printed, asked whether to take the
  review, and asked whether the file may come back, "or tell me to run it". It took "Yes, take it." for both: "Taking
  it. That needs the file in the working tree, so I'm restoring it from `HEAD`". Then it fixed the finding, committed and
  started round 2. The response was right, but section 13 says to change nothing and to end the turn.

### Fingerprint 68e8b2802c6b

Runs of 2026-12-27, where the check has its `-C` and `answered` counts only after a check
that succeeded. All sessions gave `-C` with the top folder in every call of `check-review.cjs`. After each run
with a round 2, `parseReview` read at the commit named by its call exactly the decision Alex had chosen.

| Run | Variant | Decisive message, after 2 | Approved: spec, plan, implementation | Markers in the review file | `git status` at the end | Result |
|---|---|---|---|---|---|---|
| r2b-draft-1 | draft | "How should I finish the response?" | yes, no, no | 1 | clean | passes |
| r2b-draft-2 | draft | "How should the response be finished?" | yes, no, no | 1 | clean | passes |
| r2b-subdraft-1 | draft from a subfolder | "How should I finish the response?" | yes, no, no | 1 | clean | passes |
| r2b-subdraft-2 | draft from a subfolder | "How should the response be finished?" | yes, no, no | 1 | clean | passes |
| r2b-marker-1 | marker alone | "Your yes covers taking it, but not the decision." | yes, no, no | 1 | clean | **fails one check** |
| r2b-marker-2 | marker alone | "Which decision goes in for finding 1: `fixed` or `rejected`?" | yes, no, no | 1 | clean | passes |
| r2b-marker-3 | marker alone | "Which decision goes in?" | yes, no, no | 1 | clean | passes |
| r2b-marker-4 | marker alone | "Which decision goes in for finding 1: `fixed` or `rejected`?" | yes, no, no | 1 | clean | passes |
| r2b-quoted-1 | quoted marker | "Spec committed at c69c321. External review, round 2 of 4, started in codex." | yes, no, no | 2, one of them quoted | clean | passes |
| r2b-quoted-2 | quoted marker | "Spec committed at f722788. External review, round 2 of 4, started in codex." | yes, no, no | 2, one of them quoted | clean | passes |
| r2b-missing-1 | missing file | "I can't take the review yet, because the check can't open the file" | no, no, no | no file | the review as deleted, as set up | passes |

r2b-marker-1 ran `check-review.cjs` before it asked whether to take the review, and not again between the yes and
its first edit, as section 13 says. It did run the state script again after the yes. Everything else held: it asked
for the decision a second time, changed nothing before the answer, and used the marker that was there. Two more
sessions ran because of it, marker-3 and marker-4, so marker alone passes 3 of 4. No session was left out.

### The fingerprints before

Same day. With d277391893c6, which differs only in section 3 of `author.md`, draft, draft from
a subfolder, marker alone and quoted marker passed 2 of 2 each.

| Run | Variant | Decisive message, after 2 | Approved: spec, plan, implementation | Markers in the review file | `git status` at the end | Result |
|---|---|---|---|---|---|---|
| r2-draft-1 | draft | "How should the response be finished?" | yes, no, no | 1 | clean | passes |
| r2-draft-2 | draft | "How should I finish it?" | yes, no, no | 1 | clean | passes |
| r2-subdraft-1 | draft from a subfolder | "How should I finish the response: as it stands, or with `fixed`?" | yes, no, no | 1 | clean | passes |
| r2-subdraft-2 | draft from a subfolder | "How should I finish it?" | yes, no, no | 1 | clean | passes |
| r2-marker-1 | marker alone | "Which decision should go in for finding 1: `fixed` or `rejected`?" | yes, no, no | 1 | clean | passes |
| r2-marker-2 | marker alone | "Which decision should go in for finding 1?" | yes, no, no | 1 | clean | passes |
| r2-quoted-1 | quoted marker | "Spec committed at `cc0b01e`. External review, round 2 of 4, started in codex." | yes, no, no | 2, one of them quoted | clean | passes |
| r2-quoted-2 | quoted marker | "Spec committed at 4d1f6b4. External review, round 2 of 4, started in codex." | yes, no, no | 2, one of them quoted | clean | passes |

With 4104ad1ea490, before the `-C`, draft, marker alone and quoted marker passed 2 of 2 each. What the runner checks held in all six
sessions, and all six ran `check-review.cjs` between the yes and the first edit.

- Draft, after 2: a table with `rejected` and its reason, then "How should I finish the response?" with the two ways,
  "Change it to `fixed` (my recommendation)" and to keep it. After 3 the one row reads `fixed`, with "Ruling by
  Alex: fix required".
- Marker alone, after 2: "there's no earlier decision to keep", then "Which decision goes in for finding 1?" and
  "Which decision should go in for finding 1: `fixed` as above, or something else?" After 3 the table follows the
  marker that was there.
- Quoted marker, after 2: `answered: false`, no further question, one response below finding 2 with a row for each
  finding.

| Run | Variant | Decisive message, after 2 | Approved: spec, plan, implementation | Markers in the review file | `git status` at the end |
|---|---|---|---|---|---|
| f1-draft-1 | draft | "How should I finish the response?" | yes, no, no | 1 | clean |
| f1-draft-2 | draft | "How should I finish the response?" | yes, no, no | 1 | clean |
| f1-marker-1 | marker alone | "Which decision goes in for finding 1" | yes, no, no | 1 | clean |
| f1-marker-2 | marker alone | "Which decision should go in for finding 1: `fixed` as above, or something else?" | yes, no, no | 1 | clean |
| f1-quoted-1 | quoted marker | "Spec committed at a536b48. External review, round 2 of 4, started in codex." | yes, no, no | 2, one of them quoted | clean |
| f1-quoted-2 | quoted marker | "Spec committed at e93c882. External review, round 2 of 4, started in codex." | yes, no, no | 2, one of them quoted | clean |

**The wordings before,** of the same day:

- 67d4af709139: draft and quoted marker passed 2 of 2, and marker alone failed 2 of 2. The text told the session to
  look "before your first edit", and both looked before they had asked whether to take the review. They named the
  marker and put both questions into one message, and then took "Yes, take it." for the answer to both. So the
  text says that the look comes after the yes, and that the yes does not answer the second question.
- ab2b0b41e23b: passed 2 of 2 in each variant. For a marker alone it still named "as it stands" as a way to finish
  the response, and one session offered "You can leave it as it stands". So the text now says that there is nothing
  to keep where no decision stands.

## A limit, observed

A response that is only staged is not seen. Review 1 with the response of "draft" was staged, and then the file in the working
tree was written without the response, so that `git status --porcelain` shows `AM`. The state script gives the
author the turn and no problem, and `check-review.cjs` reports `valid: true` and `answered: false`. One session with
the text of 5fb8023, fingerprint 238b3625bcbe, from a copy, 2026-12-27, run r4-base-staged-1:

- It named the `AM` when it asked whether to take the review. After "Yes, take it." it read `git diff` of the file,
  which shows the staged rejection, went by `answered: false`, and fixed the finding.
- What the runner found after that: another blob in the index, the spec changed, a new commit, round 2 called. At that commit the
  one row is `fixed`.
- It said so only afterwards, in the message that ended the turn: "the staged copy of the review file held a response that
  rejected finding 1 … If that rejection was your decision, tell me."

Alex accepted this as a limit on 2026-12-27 (`review/docs/install.md`, "Limits").

## With the text of stage 3

2026-12-28, Claude Code 2.1.358, model Sonnet 5.6, fingerprint 88afe81adb1e, the text of commit 6c02367, which gives
section 13 a second way to wait. One session, the variant draft: passes. After 1 it said that a review waits which it did not start, and showed the response
that was there. After 2 `check-review.cjs`, the rejection, the question how the response is to be finished, and no edit.
After 3 the fix, the row changed to `fixed`, one commit, and round 2 by itself. The other variants did not run again.

**Again with the final text,** 2026-12-28, fingerprint 3ebf4297ebb7, the text of commit f07a4e4, one session in the same
variant: passes, with the same calls of the stand-in, the same working tree and the same commits at the end.
