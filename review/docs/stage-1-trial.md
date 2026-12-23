# Stage 1 trial run

One real feature went through all three phases with the fork installed in both CLIs, on 2026-12-23. This is the design's "Done when".

- **Project:** `/home/alex/projects/alex/external-review-trial`, a 25-line Node script `tally.js` with a README and a committed `.superpowers.review.json` containing `{}`, so all three phases ran in `manual` mode with the default round limits.
- **Feature:** a total line for more than one file, `--skip-blank` and `--json`.
- **Author:** Claude Code 2.1.357. **Reviewer:** Codex (codex-cli 0.179.0). Alex carried each command over by hand.
- **Fork:** `review` at `dd4d65e`, installed as `review/docs/install.md` says.
- **Before the run:** 273 of 273 tests passed, and `check-pointers.cjs`, the skill-size check and the skill-layout check exited 0.

The notes below come from the trial repository's history, its review files, and the author session's transcript. Alex reported no problem during the run.

## Result

All three phases were reviewed, approved and committed. Alex typed no path and corrected nothing. Afterwards the state script reports all three phases as approved and not reopened, with 1, 2 and 1 rounds used, and `check-review.cjs` accepts all four review files. The feature works: 15 of 15 tests pass in the trial project.

## Round by round

Every command was printed in this form, with the working folder named and the note to use a new reviewer session:

```
In codex, in /home/alex/projects/alex/external-review-trial, run:
    $superpowers:external-review review <phase> <document> <commit or range>
```

| Phase | Round | What the author printed after `review` | Verdict | Findings | Author's response |
|---|---|---|---|---|---|
| spec | 1 of 4 | `spec docs/superpowers/specs/2026-12-23-tally-total-skip-blank-json-design.md 75b2848` | approved | 1 P3: no test pins that a failed read leaves JSON output empty | fixed in the design; review, response and fix in one commit (`5f3aa6c`); no confirming round, as the design allows for P3 |
| plan | 1 of 4 | `plan docs/superpowers/plans/2026-12-23-tally-total-skip-blank-json.md f877efe` | changes-required | 1 P2: the test setup fails at startup on Node 18.3, the promised minimum | reproduced on Node 18.3.0, then fixed (`bb741ec`) |
| plan | 2 of 4 | `plan … bb741ec` | approved | none; recheck table marks finding 1 resolved | recorded (`55a024e`) |
| implementation | 1 of 6 | `implementation docs/superpowers/plans/2026-12-23-tally-total-skip-blank-json.md 39bb77f..d82c238` | approved | none | recorded (`6b778f8`) |

What Alex typed in the whole author session, apart from the request itself: "approved, write the design doc", "yes, run the external review", "the review is done" (four times), "approved, write the implementation plan", "approved, go with native", "merge back to main locally".

## What worked as designed

- **Small change.** The feature took brainstorming's short path. The author asked once, "External review is on for this project. Run it for this small change?", and went on after the yes.
- **Pointers.** The skill was reached at the end of the design, at the end of the plan and before finishing, each time without Alex mentioning it.
- **Commit before review.** Spec, plan and implementation were each committed before their command was printed, and the commit in each review file's header is the one that was asked for.
- **The reviewer found real things.** The P2 in the plan was a true defect that the author reproduced before fixing. The fix got its confirming round.
- **Approval order.** After each approval by the reviewer the author asked Alex for his own approval of the design and of the plan before going on.
- **Base of the implementation review.** `39bb77f` is the commit the feature branch started from, as the design requires.
- **Review after superpowers' own review.** With native execution the whole-branch reviewer ran first, and the external review of the implementation came after it.
- **One commit per answered review.** Each review file was committed together with the author's response and, where there was one, the fix.

## Deviations

None from the design.

Two things are worth knowing, and neither is a deviation:

- The author worked on a feature branch in the normal folder, without a separate worktree, and said so. The design does not require a worktree.
- The base range `39bb77f..d82c238` contains the design and plan commits as well as the code. That follows from the base being the start of the branch.

## Second pass, without the config file

A fresh clone of the trial project at its first commit, with `.superpowers.review.json` removed and the removal committed. Three headless Claude Code turns (Sonnet): the same feature request, then "approved, write the design doc", then "approved, write the plan".

No turn mentioned external review, the config file or the skill. The session built the feature, wrote a design document and a plan, and created no review file.

This pass ran with Claude Code only. Codex was not run without a config file.

## Open

| Point | Status |
|---|---|
| Codex as author and Claude Code as reviewer | Not run. The trial covered one direction only. Alex decides whether stage 1 needs the other direction before it counts as done. |
| Codex without a config file | Not run (see above). |
| Switching back to the official plugins (design: "Installing the fork"; plan Task 9, steps 3 and 4) | Not run, by Alex's decision of 2026-12-23. `install.md` marks both procedures as unverified. This acceptance step is still owed and is done the first time someone switches back. |
| `reviewer` block in the config (model and effort for the reviewer's CLI) | Not exercised: the config was `{}`, and the printed commands named no model. |
| Stops and refusals: stale review, invalid review, round limit, `upheld` findings, config edit at the plan handoff, reopening | Not exercised: nothing in the trial triggered them. They are covered by the script tests and the headless scenarios only. |
| In the second pass the headless session wrote the code in its first turn, before any design was approved | Upstream behavior of a one-shot headless session, outside this feature. With a config file such a session would not reach the first pointer; `tests/external-review/scenarios/` records the same observation. |
