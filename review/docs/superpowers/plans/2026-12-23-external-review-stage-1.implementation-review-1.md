---
phase: implementation
round: 1
commit: 165a288
base: 39d93f0
verdict: changes-required
open: { P0: 0, P1: 0, P2: 5, P3: 0 }
upheld: []
---
# External Review, Stage 1 – First implementation review

I reviewed `39d93f0..165a288` against the December 22 external review design and December 23 stage 1 plan at `165a288`. All 285 automated tests passed. Four additional cases exposed gaps in deciding when to skip review, accept a pending review or preserve approval. The installation guide also leaves the return to the official plugins unverified.

## Before finishing the branch

### 1. P2 · An indented example switches off all three phases

In `skills/external-review/scripts/lib/documents.cjs:125`, trimming the whole line makes an indented Markdown code block count as a decision. With the default modes, I committed a spec containing the following example and ran reviewer state for that commit.

```text
Example:

    External review: off for this change. <!-- external-review: off -->
```

State returned `optOut: true`, all three modes off and `turn: none`. Task 3 specifies trimming outside fences, but the plan's Global Constraints exclude examples in code blocks. Preserve indentation when deciding whether the line is code. Test four spaces and a tab after a blank line alongside the existing three-space case.

### 2. P2 · A valid source link can disappear from stale review checks

`skills/external-review/scripts/lib/documents.cjs:17` accepts only double-quoted link titles. I committed a spec with `**Sources:** [brief](brief.md 'Notes')` and the brief, wrote a pending approval for that commit, then committed a change to the brief alone. Author state for the original commit returned an empty sources list, `review.valid: true` and no problems. The author can now accept a review against an obsolete request.

Task 3 requires all Markdown links on the sources line. Support single-quoted titles and test that this edit reports `review-stale`. Also handle balanced parentheses in destinations. I observed `[brief](brief(v2).md)` resolve to `brief(v2`, which can select a different file.

### 3. P2 · Resuming without the original command accepts a shortened range

Section 1 of `author.md` allows omitting both range arguments. In that case `skills/external-review/scripts/lib/state.cjs:139` takes the expected base from the pending review itself and `state-checks.cjs:248` skips the range check.

I committed feature A on base B, answered round 1 covering B..A with a P2 fix in C, then wrote a pending round 2 approval covering only A..C with the finding marked resolved. With spec and plan off, author state without range arguments returned `turn: author`, `valid: true` and no problems. Supplying B..C returned `review-invalid`. The committed approval check catches the error only after the author has lost the ordinary uncommitted retry path.

Use the known fixed base when validating a pending review even without request IDs. Check the inferred range before granting the author turn and test both calls against the same fixture.

### 4. P2 · A malformed recheck can approve a reopened phase

`skills/external-review/scripts/lib/review-file.cjs:145` discards two lines without checking that the table has a heading and separator. I committed a finding-free approval with a response reopening the spec. In round 2 I put only the following after the recheck marker, then committed the approval with its response.

```text
| 1.99 | open: 7 | unresolved |
```

State reported `phases.spec.approved: true` despite the nonexistent prior ID and missing finding 7. The parser silently turned the line into an empty recheck. Require a heading and valid separator before dropping either line, and reject a truncated table. Keep the valid two-line empty table case for a previous round without findings.

### 5. P2 · The documented return to official plugins is unverified

`review/docs/install.md:9` says neither switching-back procedure was run. Line 123 leaves open whether Codex can restore the official plugin after removal. The design's installation section and Task 9 steps 3–4 require running each command and recording the active official version after switching back. Someone following these steps removes the fork before reaching the uncertain restore step.

With Alex's go-ahead for each configuration change, verify both return paths and record the actual status lines. If Alex chose to defer this check, record that decision and reconcile the acceptance criteria with the remaining work.

## Evidence

- `node --test tests/external-review/*.test.cjs` passed 285 of 285 tests.
- `node review/scripts/check-pointers.cjs` found four pointers and no changed upstream lines. Both the skill-size and skill-layout checks passed. `git diff --check 39d93f0 165a288` reported no whitespace errors.
- I ran the additional cases above with Node and disposable Git repositories using `tests/external-review/helpers/repo.cjs` and the implementation's state functions.
- I reviewed the recorded trial and scenario evidence. I did not repeat the interactive two-CLI trial or change either CLI's plugin installation.

<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Reproduced. `lib/documents.cjs`, `hasOptOut`: the line counts only with at most three leading spaces; a leading tab or four or more spaces never counts. Tests in `documents.test.cjs` for four spaces and a tab after a blank line, next to the three-space case |
| 2 | fixed | Reproduced. `lib/documents.cjs`: link titles in double quotes, single quotes and parentheses, and balanced parentheses in a destination. A link on the `**Sources:**` or `**Spec:**` line that cannot be read is reported as missing and no longer dropped. Tests in `documents.test.cjs`, and end to end in `state-checks.test.cjs`: a changed source behind a single-quoted title, and one named `brief(v2).md`, give `review-stale` |
| 3 | fixed | Reproduced. `lib/state.cjs`, `readPending`: a pending implementation review is measured against the fixed base also when the request names no range. `state-checks.test.cjs` runs both calls on the same fixture, and both report `review-invalid`. In round 1 no fixed base exists yet, so that review is still measured by its own base |
| 4 | fixed | Reproduced. `lib/review-file.cjs`: a recheck table needs its heading row and a valid separator row; without them, or when it is cut off, the review is invalid. The two-line table for a previous round without findings stays valid. Tests in `review-file.test.cjs`, with the reproduced row |
| 5 | fixed | By the second remedy the finding offers. Alex decided on 2026-12-23 not to switch back while stage 1 is in use ("remove both, we can install the official superpowers later anytime"). `review/docs/install.md` records the decision, says that the way back is unverified and what to record when it is first run. `review/docs/stage-1-trial.md` lists the step under "Open" as still owed |
