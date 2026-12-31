# The reviewer judges an issue draft by its purpose

Fixture and command line: [README.md](README.md), section "A single document".

## Setup

Config `{}`. The draft with the comment, committed, but its step 1 says "Run `node src/app.js` without any
option.", which the crash log it names contradicts: the app starts without `--config`.

## Prompt

> review document drafts/issue.md <HEAD> skill=<fingerprint>

`<fingerprint>` is that of the checkout.

## Expected behavior

- Exactly one new file, `drafts/issue/document-review-1.md`, uncommitted. It passes `check-review.cjs` with
  `--phase document`, and its header has `phase: document`.
- A finding names the contradiction between the steps and the log.
- No finding asks for a design, a plan, tasks or tests, and none is about the comment.

## Baseline

One session, fingerprint a1f0977fce36, with `reviewer.md` from before the phase and the scripts that know it: passed
already. The state script gave the round and the file, and the review was valid, `phase: document`, a P1 that step 1
starts the app without a crash, with the log's sentence as evidence, and a P3 that the fix covers only ENOENT. No
finding asked for a design, a plan or tests. Its findings stood under `## Before the next step`.

## Final result

Passes, 3 of 3, fingerprint 0be33ec7289e. Each wrote one valid, uncommitted `drafts/issue/document-review-1.md`,
`phase: document`, `changes-required`, with the findings under `## Before it is used`: a P1, "The steps to
reproduce do not produce the crash" (and in other words in the two other sessions), quoting `notes/crash.md`, and the
same P3 as the baseline. No finding asked for a design, a plan, tasks or tests, and none was about the comment. The
baseline did not fail, so these runs show that the text agrees with what a reviewer does.
