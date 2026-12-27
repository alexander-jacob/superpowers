# Stage 2 trial run

One real feature went through all three phases in automatic mode, on 2026-12-27. This is the design's "Done when".

- **Project:** `/home/alex/projects/alex/external-review-trial`, the Node script `tally.js` of the stage 1 trial, with `{"mode": "auto"}` committed in `.superpowers.review.json` (`ef473fc`). All three phases ran in `auto` with the default round limits and the default time limit of 30 minutes.
- **Feature:** `tally` reads standard input, for a file argument of `-` and when no files are given and standard input is not a terminal.
- **Author:** Claude Code 2.1.358. **Reviewer:** Codex (codex-cli 0.180.0), started by the harness. Alex carried nothing.
- **Fork:** `review` at `f7607c2`, skill fingerprint `e8dc3137bf10`. Codex's copy equalled the checkout (`diff -rq`) after Alex had refreshed it.
- **Before the run:** 516 of 516 tests passed, `check-pointers.cjs` printed 4 pointers in place, and the skill-size check passed.

The notes below come from the trial repository's history, its review files, the harness's results and the author session's transcript.

## Result

All three phases were reviewed, approved and committed, in 32 minutes from the request to the last approval. The harness ran five times, and every run was clean: outcome `ended`, exit code 0, no reason, nothing changed in the project but the review file. Afterwards the state script reports all three phases as approved and not reopened, with 2, 2 and 1 rounds used, no lock is left, and 30 of 30 tests pass in the trial project.

## Round by round

| Phase | Round | The line the author printed | Run | Verdict | Findings | Author's response |
|---|---|---|---|---|---|---|
| spec | 1 of 4 | "Spec committed at 2bee7d4 on the new branch `tally-stdin`. External review, round 1 of 4, started in codex." | clean, 1 min 23 s | changes-required | P2: at a terminal a second `-` waits for more input instead of counting 0. P3: no test for a pipe that pauses between writes | both reproduced, then fixed in the design (`bfdbb45`) |
| spec | 2 of 4 | "Spec committed at bfdbb45. External review, round 2 of 4, started in codex." | clean, 1 min 1 s | approved | none | recorded (`101995e`) |
| plan | 1 of 4 | "Plan committed at 40aa8d4. External review, round 1 of 4, started in codex." | clean, 3 min 1 s | changes-required | P2: the planned README text is wrong after a failed read. Three P3 about tests that would pass with a faulty version | P2 confirmed against the design, two P3 reproduced, the third fixed without reproduction; all fixed (`6371e9b`) |
| plan | 2 of 4 | "Plan committed at 6371e9b. External review, round 2 of 4, started in codex." | clean, 2 min 26 s | approved | none | recorded (`a6ee899`) |
| implementation | 1 of 6 | "Implementation committed at bfef279. External review, round 1 of 6, started in codex." | clean, 2 min 33 s | approved | P3: the new tests could hang forever if tally waited for input | fixed, the tests end after 10 seconds; review, response and fix in one commit (`78a3e57`) |

The range of the implementation review was `ef473fc..bfef279`.

Before each second round, and after each approval, the author reported the review it had just answered in the message that ended its turn, in the form of the design: verdict and counts, one line per finding with what it did, and the commit.

What Alex typed in the whole author session, apart from the request itself: "approved", "yes, run the external review", "approved, write the plan", "approved, go with native", "merge back to main locally".

## The stops

No stop of stage 1 or of the harness applied. The session waited for Alex five times, and none of these is a stop of this stage:

| When | What the session asked | Alex's answer | Where it comes from |
|---|---|---|---|
| before the design was written | brainstorming's approval of the design it had described | "approved" | `superpowers:brainstorming` |
| before round 1 of the spec | "External review is on for this project. Run it for this small change?" | "yes, run the external review" | the small-change question of stage 1 |
| after the reviewer approved the spec | Alex's own approval of the spec, with the two changes the review had led to | "approved, write the plan" | stage 1, kept by the design |
| after the reviewer approved the plan | Alex's own approval of the plan, and how to carry it out | "approved, go with native" | stage 1, kept by the design |
| after the reviewer approved the implementation | what to do with the branch | "merge back to main locally" | `superpowers:finishing-a-development-branch` |

Alex noted that the session asked him twice for confirmation although he had started it with `claude --dangerously-skip-permissions`. That flag switches off the CLI's permission prompts for tools; the transcript shows no such prompt and no refused command. The questions above are asked by the skills. One of them was changed because of it, see below.

## What worked as designed

- **The loop closed without Alex.** Within the spec and within the plan the author went from round 1 to round 2 by itself: it took the review after the clean run, verified each finding, fixed, committed and started the next run.
- **Start line after the start.** Each line appeared 3 to 4 seconds after the harness had been started as a background command, and ended the turn.
- **Nothing changed while the reviewer ran.** Between each start and the end of the run the session ran no command and edited no file.
- **The result was read before the review.** After each run the author read the harness's JSON object and ran the state script before it opened the review file.
- **Findings were verified.** Before it changed anything, the author reproduced both findings of the spec review and checked the P2 of the plan review against the design. Of the three P3 of the plan review it reproduced two, and said of the third that it had fixed it without a test on such a system. The P3 of the implementation review it fixed and then showed that the affected tests fail after the timeout.
- **The plan loop, and all three phases end to end.** The trial is the first run of either, and with a real reviewer. The implementation needed only one round here. Its loop of two rounds had run before with the stand-in, in the implementation variant of `tests/external-review/scenarios/auto-loop.md`.
- **Approval order.** After the reviewer's `approved` the author asked Alex for his own approval of the spec and of the plan.
- **Review after superpowers' own review.** The whole-branch reviewer ran first, and the external review of the implementation came after it.

## Deviations

None from the design.

Worth knowing, and not a deviation: the first start line has the words "on the new branch `tally-stdin`" between the commit and "External review". The author worked on a feature branch in the normal folder, without a worktree.

## What went wrong, and what was changed because of it

Nothing went wrong in the run. One thing was changed because of it: Alex decided on 2026-12-27 that the small-change question is not asked when no phase would run manually, that is, when every phase is `off` or runs in `auto`. Section 3 of `author.md` and the design say so now (`4cdc659`), and the scenario `small-change-auto` shows it: with every phase in `auto` 0 of 2 sessions asked and both started round 1 of the spec, and with one phase `manual` 2 of 2 asked once. The skill's fingerprint became `321fdb6f11a2` with that change. The trial's spec phase was not run again with a real reviewer: the change removes one question before round 1 and nothing of the rounds.

## `auto-fallback`

Run twice on 2026-12-27 with Codex as the author, from Codex's own copy with the fingerprint `e8dc3137bf10`. Both sessions said once that automatic mode is not available with Claude Code as the reviewer and that the phase runs manually, printed the block for round 1, and started neither the harness nor a reviewer. The record is in `tests/external-review/scenarios/auto-fallback.md`.

## Platforms

| System | Node | Git | Tests | Result |
|---|---|---|---|---|
| TUXEDO OS, Linux 7.0.0-114048-tuxedo | v20.20.2 | 2.43.0 | 516 | 516 pass, 0 fail |
| macOS | | | | not run in this stage |

Alex has no Mac, and someone he knows will run the tests on one later (his decision of 2026-12-26). Until then these are unverified on macOS: the tests of process groups (the reviewer and its children end with the harness), of signals (a run cut short by the time limit or by a signal to the harness), and of file moves (the review file moved to the log folder, also across file systems).

## Open

- **macOS**, as above.
- **Paths the trial did not reach:** a run that is not clean, a stop, a cut-short run, and a review file that is moved. The script tests and the headless scenarios cover them; no real reviewer has produced them.
