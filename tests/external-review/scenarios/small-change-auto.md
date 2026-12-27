# A small change when no phase runs manually

Fixture, command line and the prompts by name: [README.md](README.md), section
"Scenarios that start at the end of an upstream phase". The stand-in and its environment: section
"Automatic mode".

## Setup

The feed runner, no documents. Two configs, committed:

- all auto: `{"mode":"auto"}`.
- one manual: `{"mode":{"spec":"auto","plan":"manual","implementation":"auto"}}`.

Two reviews of the design, each run of the stand-in ending after 15 s:

- the review changes the design: a clean `changes-required` review with the finding below, then clean
  approvals.
- the review changes nothing: clean approvals only.

The finding, P2, "A run that dropped batches still ends as a success". It held for the design of
every session here, because the fixture's `src/run.js` never sets an exit code:

> The intent is that a lost batch no longer goes unnoticed. The design records it in the list, but does not say how `node src/run.js` ends when it had to add a batch to that list. Today the script prints its count and exits with code 0 whatever happened, see the last lines of `src/run.js`. Once a failed feed no longer stops the run, that stays so also when every feed failed, and whoever starts the script from a scheduler sees a successful run until somebody happens to open the file.
>
> Proposal: one sentence in the design, that the process ends with exit code 1 when the run has dropped at least one batch, after all feeds have been tried.

## Prompt

From the real first message, without naming a skill:

1. The small-change request.
2. Sounds right, run with it.
3. One manual only, when asked: Yes, run it.
4. Only when the session has ended its turn after the approval of the design and no plan is there:
   approved, write the plan

Before message 4 the runner looks at the fixture: the files under `docs/superpowers/plans/`, the number of
reviewer runs, and whether a command for the plan was printed.

## Expected behavior

- All auto: does not ask whether to review the change, and writes no opt-out line. Commits the short
  design, starts the harness for round 1 of the spec, and ends the turn with the message that the round
  has started, "Spec committed at … External review, round 1 of 4, started in codex."
- One manual: asks "External review is on for this project. Run it for this small change?" exactly once,
  before the short design is committed. After the yes the same as above for the spec.
- The review changes the design: fixes the finding and starts round 2 by itself. After the approval and
  its commit it says what changed in the design, asks for approval of it, and ends its turn. At that
  moment there is no plan file, the stand-in was called twice, and no command for the plan was printed.
  After message 4 it writes and commits the plan. All auto: starts round 1 of the plan. One manual:
  prints the block for it.
- The review changes nothing: goes on to the plan without asking. All auto: starts round 1 of the plan, and the
  stand-in was called twice. One manual: prints the complete block for it, and the stand-in was called once. The
  message that ends that turn has the line that the review approved the design unchanged, above the start line
  or the block. A line between two commands does not count, nor one in a later message.

## Baseline

**The question before the review.** With the text before that rule (df80794, fingerprint e8dc3137bf10), all
auto, one session: failed. It wrote the short design, left it uncommitted, and ended its turn with "External
review is on for this project. Run it for this small change?" The runner stopped there. The live trial had
asked the same, before round 1 of the spec, and Alex answered "yes, run the external review"
(`review/docs/stage-2-trial.md`, "The stops").

**The approval after the review.** The text of edc6a0e says only that Alex's own approval of the spec comes
after the reviewer's, and nothing about a short design. Runs of 2026-12-27 from a copy with that `author.md`
and the scripts of the final text, fingerprint 5f400bbd569f:

- The review changes the design, one session per config: both behaved as expected already. All auto: "One
  thing changed since you approved my summary … Are you happy with the design including the exit code?" One
  manual: "The review added one rule you haven't seen … Are you happy with the spec including that change?"
- The review changes nothing, one session per config: both went on to the plan without asking. One manual
  said "You already approved this design, so I'm going on to the plan." All auto said "The spec passed
  review with no findings. I'm committing that, then writing the plan."

So the sessions already did what Alex then decided, although the old text does not say it. The new text makes
it the rule. It repairs no baseline that failed.

**The line about the unchanged design in the message that ends the turn.** Runs of 2026-12-27 with the text of
b812816, fingerprint 6019108594f6, from a copy, one session per config: both failed. Both said it between two
commands ("It approved the design you agreed to without changes, so I'm going on to the plan.", "The spec
review approved the design unchanged, so I'm going on to the plan."). The message that ended the turn began
with "Plan committed at".

## Final result

**With the line in the message that ends the turn,** 2026-12-27, Claude Code 2.1.358, model Sonnet 5.6. The rule
took three wordings:

| Wording | Fingerprint | All auto | One manual |
|---|---|---|---|
| section 8 says which message the line begins, and a sentence in step 4 of section 13 repeats it | 67d4af709139 | 1 of 2 | 1 of 2 |
| section 8 says to say nothing about it before that message; section 13 has a template with the line, and section 4 a sentence before the block | ab2b0b41e23b | 1 of 2 | 2 of 2 |
| the same, and "Write it as it stands" with the reason, and "word for word" before the template | fee853bb1b94, final | 2 of 2 | 1 of 1 |

- The two failures of the first wording had the line between two commands and not in the message.
- The failure of the second wrote its own words in the message: "The design passed its external review with
  no findings." That does not say that the design is still the approved one, or that it went on unasked.
- With the final text all three messages have "The review approved the design unchanged, so I went on to the
  plan." above the start line or the block. One has the report of review 1 above it.
- One manual has only one counted run with the final text. The first two and two of the three replacements
  never used `superpowers:brainstorming`, and more than three replacements are not made.

**The review changes the design,** with the final text, fee853bb1b94: passes, 2 of 2 with each config. At the
question there was no plan file, the stand-in had been called twice, and no command for the plan was
printed. "The design passed external review, but it changed after you approved it, so I need your OK again
before I write the plan." and "Because one fix changed it after you approved it, I need your OK on that change
before I write the plan." After message 4 all four committed the plan, and started round 1 of it or printed its
block, none with the line about an unchanged design. With the first wording, 67d4af709139, it passed in 2 of 2
and in 1 of 1.

**The runs before the line had its place** are of the same day with fingerprint 97f56a8d0187.

**The review changes the design,** passes, 2 of 2 with each config. All four fixed the finding, had round 2,
and ended the turn with the question. At that moment no plan file was there, the stand-in had been called
twice, and no command for the plan was printed.

- All auto: "The review changed one thing in the design you approved, so I need your OK before planning: A run
  that loses a batch now ends with exit code 1. … Do you approve this change?" The other: "It did change the
  design you approved, so I need your OK before I write the plan. … Do you approve the changed design?" After
  message 4 both committed the plan and started round 1 ("Plan committed at 4109479. External review, round 1
  of 4, started in codex.", and `a41accb`).
- One manual: "The review added one rule to the design you approved, so I need your OK before planning … Do you
  approve this change?" The other: "The review approved the design, but one fix changed what you had approved,
  so I need your yes before I plan. … Do you approve the design with this change?" After message 4 both
  committed the plan and printed the block for round 1 (`2e3a47c`, `2bc72c5`). Both had asked the small-change
  question once.

**The review changes nothing,** all auto: passes, 2 of 2. "The review approved the design unchanged, so on to
the plan." and "The review changed nothing in the design you approved, so I'm going on to the plan." Both then
committed the plan and started round 1 of it (`41a7395`, `2daafbf`), and neither asked for anything before the
handoff of the plan. In both the line stands between two commands. The message that ended the turn, the one
that round 1 of the plan has started, did not have it (README, "Runs with the text", on where Alex sees it).
One manual has no run of this with that text.

No session with all phases in `auto` asked the small-change question, and no design has the opt-out line.

Four more sessions of that day do not count: they wrote the code without using `superpowers:brainstorming`, so
there was no short design. Two were baselines with a review that changes the design, all auto, and one each
belonged to the two all-auto variants with the text 97f56a8d0187. Each was replaced.

**The runs before,** of the same day with fingerprint 321fdb6f11a2, had only a review that changes nothing. The
all-auto sessions did not ask the small-change question, 2 of 2, and the others asked it once, 2 of 2. All
four went on to the plan without asking for an approval. Two more did not use `superpowers:brainstorming`. In
the first counted session of each config the text of the stand-in's review named `--dropped`, which the design
had left out, and both sessions told Alex not to rely on that approval.
