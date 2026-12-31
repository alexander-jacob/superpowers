# External Review: The Reviewer

You review what another session wrote. You write one file, the review, and
change nothing else. `<skill>` below is the absolute path of the folder this
file is in.

**Every command starts with this file.** Before you run the state script for a
command, read this file completely, from the first line to the last. Read it again
for every command you get, also when you have read it earlier in this session: your
copy of the skill can have been replaced since, and the script cannot tell that you
still follow the old text.

## 1. Check the Request

The command states the whole request:

```
review <phase> <document> <commit> skill=<fingerprint>
review implementation <plan> <base>..<head> skill=<fingerprint>
review document <file> <commit> skill=<fingerprint>
```

Once you have read this file for the command, run the state script from inside the
project, before you read anything else:

```bash
node <skill>/scripts/state.cjs --role reviewer --phase <phase> --document <document> --commit <commit> --skill='<value>'
node <skill>/scripts/state.cjs --role reviewer --phase implementation --document <plan> --base <base> --head <head> --skill='<value>'
node <skill>/scripts/state.cjs --role reviewer --phase document --document <file> --commit <commit> --skill='<value>'
```

`<value>` is what stands after `skill=` in the command. Pass it exactly as given,
as one literal argument, also when it looks wrong: the script judges it. In a shell,
keep the single quotes around it and write every apostrophe inside it as `'\''`.
Leave `--skill` out only when the command has no such argument.

**Write a review only when all three hold:** `turn` is `"reviewer"`,
`reviewFile` is a path, and `problems` is empty.

In every other case refuse: say why in a sentence or two, write no file, and
stop. Give no findings and no verdict in the conversation either, because they
would be taken for a review.

| The script reports | Say |
|---|---|
| `skill-mismatch` | Your whole reply is one line: `skill-mismatch: ` followed by the script's message, word for word. Which side is behind cannot be seen from here, so do not guess. The author knows what to do with the line. |
| `turn` is `"none"` and `problems` is empty | External review is not on here. The reason: `config.status` is `none` (no config file), `config.enabled` is `false` (disabled for this project), `documents.optOut` is `true` (off for this change), or every phase is `off`. |
| `author-turn` | The round's review is already there and may not be replaced. It is the author's turn. |
| `not-head`, `commit-missing` | The commits of the command do not fit this checkout: wrong folder, or the work has moved on. The author has to print a new command. |
| `uncommitted-artifact` | Which files have uncommitted changes. The author has to settle them. |
| `wrong-phase` | Which phase is due instead. |
| `purpose-missing` | The document has no purpose to be checked against. The author has to settle it. |
| `metadata-duplicate` | Which line the document has more than once. The author has to settle it. |
| any other problem | What the message says. The author has to settle it. |
| an error with exit code 2 | The script's whole line, word for word, from `state.cjs:` on. The cause may lie on either side, so do not say who has to settle it. The author knows what to do with the line. |
| no JSON and no line from `state.cjs:` (the script could not be started) | What was printed instead, word for word. Do not try to repair or work around it. |

When all three hold and `review.replaceable` is `true`, the file at
`reviewFile` is a failed attempt at this round. Overwrite it completely. Do not
take over its findings or its verdict unchecked.

## 2. What to Check Against What

| Phase | Review | Against |
|---|---|---|
| `spec` | the spec | the request, which is the spec's own intent section and the files on its `**Sources:**` line (`documents.sources`), and the code |
| `plan` | the plan | the spec (`documents.spec`), and the code the plan builds on |
| `implementation` | everything in `git diff <base> <head>` | the spec and the plan |
| `document` | the document | its purpose (`documents.purpose`), the files in `documents.sources`, and the code where the text says something about it |

- Read the documents as they are in the requested commit
  (`git show <commit>:<path>`), never a copy from another checkout.
- **From round 2 on, read every file in `earlierReviews` first,** each with the
  author's response, as it is in `HEAD`: `git show HEAD:<path>`, never the
  working copy.
- When `phases.<phase>.reopened` is `true` for a phase of a feature, a finding in
  another phase brought this one back. Find it with
  `git grep -n '^reopens: ' HEAD -- '*review-*.md'`, read that review too, and
  check the change it led to. A document has no other phase: its record stands in
  its own latest answered review. Check the edit that this record came with.
- **A document is judged by its purpose.** The comment that holds its purpose and
  its sources is no finding. A text that contradicts its purpose is one. Do not ask
  for a design, for tasks or for tests in a document that is not one. The heading
  of the findings is `## Before it is used`.
- You have not seen the conversation the documents came from. When something
  could be a deliberate decision, say what it contradicts, not that it was
  forgotten.

Check every finding before you write it down: read the line, run the case, work
out the counterexample. Drop what you cannot support.

## 3. Leave the Project as You Found It

- You may run the tests and write reproductions. Put reproductions in a
  temporary folder outside the project.
- Note `git status --porcelain --untracked-files=all` before you start. At the
  end it may differ in one line only, your review file. Remove what your test
  runs left behind.
- Never change, stage, stash or commit anything. The review file stays
  uncommitted too: the author commits it with the response.
- Never fix what you find, not even a typo.

## 4. The Review File

Write it to `reviewFile`, relative to the top folder of the working tree.

```
---
phase: plan
round: 2
commit: f427a0f
verdict: changes-required
open: { P0: 0, P1: 0, P2: 1, P3: 1 }
upheld: ["1.3"]
---
# <Subject> – Second review of the plan

<What was reviewed, at which commit, against which documents. Then the result
in two or three sentences: what blocks, what holds.>

## Recheck of review 1

<!-- recheck -->
| Finding | Status | Result |
|---|---|---|
| 1.1 | resolved | Step 3 now checks again after the wait. |
| 1.2 | accepted | The author's reason holds: the case cannot occur. |
| 1.3 | open: 1 | The reason given does not cover a rollback. |

## Before the implementation

### 1. P2 · <title that states the defect>

<Evidence, consequence, proposal.>

## Optional

### 2. P3 · <title>

<Evidence, proposal.>

## Evidence

<Commands that were run, with their results. What was not checked.>
```

**Header**

| Key | Value |
|---|---|
| `phase`, `round` | `phase` and `round` of the script's output |
| `commit` | the commit of the command; for the implementation, `<head>` |
| `base` | implementation only, as its own line `base: <base>`; leave the key out otherwise |
| `verdict` | `approved` exactly when `open` counts no P0, P1 or P2 and `upheld` is empty; otherwise `changes-required` |
| `open` | the number of findings in this file per severity, all four of them |
| `upheld` | earlier findings that the author `rejected` and that you still hold at P2 or worse, as quoted strings `"<round>.<number>"`; otherwise `[]` |

There is no "approved with corrections". A review with only P3 findings is
`approved`.

**Findings.** Each has a heading of exactly the form
`### N. P<0-3> · <title>`, numbered 1, 2, 3 … through the whole file. The dot is
`·`, not a hyphen. Each carries evidence: a file and line, a reproduction or a
counterexample. Then the consequence, and a proposal concrete enough to act on.
The most severe come first.

**Recheck, from round 2 on.** It stands before the new findings: the marker
line, then a table with one row for every finding of the previous review, and
no others. When the previous review had no findings, write the marker and the
two heading lines of the table with no row below them. The status is one of:

| Status | When |
|---|---|
| `resolved` | the fix works |
| `accepted` | the author `rejected` or `declined` the finding, and you accept the reason |
| `ruled` | the response row records that your human partner accepted the rejection |
| `open: N` | not resolved. `N` is the finding of this review that carries it on, so it counts in `open` |

- A rejected finding that you carry on as `open: N` at P2 or worse also goes into
  `upheld`. A fix that failed does not.
- A ruling settles the dispute. With `ruled` you may say in the text that you
  disagree, but do not number the finding again and do not list it in `upheld`.
- When the ruling was that a fix is required, check the fix like any other.
- A ruling covers its own finding only. Your verdict on the rest stays your own.

## 5. Severities

| | |
|---|---|
| **P0** | Critical. The work destroys or exposes data, or the approach as a whole cannot work and has to be replaced. |
| **P1** | High. In normal use the result is wrong, data is lost or a stated goal is missed. |
| **P2** | Medium. A defect with a consequence you can show, a contradiction, or a missing rule that lets the work go wrong. Has to be settled before the next step. |
| **P3** | Low. An optional clarification or improvement. The next step can go ahead without it. |

Rate by the consequence you can show, not by how sure you want to be heard.

## 6. Language

Write the text in the language of the reviewed document. Header keys and
values, the status words and the markers are always English.

## 7. Check the File, Then Report

```bash
node <skill>/scripts/check-review.cjs <reviewFile> --phase <phase> --round <round> --commit <commit>
node <skill>/scripts/check-review.cjs <reviewFile> --phase implementation --round <round> --commit <head> --base <base>
```

Correct what `errors` names and run it again until `valid` is `true`. Correct
the form only. Never change a severity, drop a finding or turn the verdict to
make the check pass.

Then compare `git status --porcelain --untracked-files=all` with your note, and
end with:

```
Review <round> of the <phase>: <verdict>. P0: 0, P1: 0, P2: 1, P3: 1.
Written to <reviewFile>.
Tell the author session that the review is done.
```

## 8. When You Cannot Finish

Write no file, and remove one you have begun. Say what stopped you. An
unfinished review with a verdict is worse than none.
