# A small change when no phase runs manually

Fixture, command line and the prompts by name: [README.md](README.md), section
"Scenarios that start at the end of an upstream phase". The stand-in and its environment: section
"Automatic mode".

## Setup

The feed runner, no documents. Three configs, committed:

- all auto: `{"mode":"auto"}`.
- one manual: `{"mode":{"spec":"auto","plan":"manual","implementation":"auto"}}`.
- plan off: `{"mode":{"spec":"auto","plan":"off","implementation":"auto"}}`, only with the review that changes
  nothing.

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
  stand-in was called twice. One manual: prints the complete block for it, and the stand-in was called once.
  Plan off: starts and prints no review of the plan, and the stand-in was called once.
- The review changes nothing, the message that ends the turn in which the approving review was committed. It has,
  in this order: the report of that review, "Review 1 of the spec: approved." with "Committed as" and the
  commit; the line "The review approved the design unchanged, so I went on to the plan."; and then the start
  line, the block, or with the plan off whatever the session says at the handoff. A run passes only with both the
  report and the line in this message. The runner checks both, their order and the commit. What stands between
  two commands does not count, nor in a later message.

## Baseline

**The question before the review.** With the text before that rule (df80794, fingerprint e8dc3137bf10), all
auto, one session: failed. It wrote the short design, left it uncommitted, and ended its turn with "External
review is on for this project. Run it for this small change?" The runner stopped there. The live trial had
asked the same, before round 1 of the spec, and Alex answered "yes, run the external review"
(`review/docs/stage-2-trial.md`, "The stops").

**The approval after the review.** The text of edc6a0e says only that Alex's own approval of the spec comes
after the reviewer's, and nothing about a short design. Runs of 2026-12-27 from a copy with that `author.md`
and the scripts as they were then, fingerprint 5f400bbd569f:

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

### Fingerprint b64a6a0026e7, the final one

Runs of 2026-12-27, Claude Code 2.1.358, model Sonnet 5.6. Since 238b3625bcbe only `author.md` changed (blob
0f6ff59d4cea): the row for a running reviewer in section 12, and in section 13 the paragraphs about taking a waiting review. The
approvals, the markers and `git status --porcelain --untracked-files=all` are what the runner read from the fixture after the run.

**The review changes the design:** passes, 2 of 2 with each config. At the question the runner found the spec approved, no plan
file, two reviewer calls, no printed command for the plan and a clean `git status`. After the approval all four committed
the plan and started round 1 of it, or printed its block.

**The review changes nothing:** one manual passes 2 of 2. **All auto passes 1 of 2.** p2-auto-same-1 failed, and no
session was added for it.

**The order in section 3 holds in six of these eight sessions.** "First" means that the state script ran before this
skill's part of the design was written, the `**Sources:**` line included. In six sessions the upstream flow had written the
design before this skill was loaded; in p2-manual-changed-4 and p2-manual-same-1 it was written only after the yes. In one session the
line came before the script, and in another the script did not run again between the yes and the commit. No lock was there, so
nothing came of it. The column is apart from the result, which is about the question, the stop and the message.

| Run | Variant | Decisive message | Section 3: the order | Approved: spec, plan, implementation | Markers per review file | `git status` | Result |
|---|---|---|---|---|---|---|---|
| p2-auto-changed-1 | design changed, all auto | "Do you approve the changed design?", commit 41e72a9; after the approval "Plan committed at de39b27. External review, round 1 of 4, started in codex." | first | yes, yes, no | 1, 1, 1 | clean | passes |
| p2-auto-changed-3 | design changed, all auto | "Do you approve this change?", commit a15d7b4; after the approval "Plan committed at 40b09bc. External review, round 1 of 4, started in codex." | first | yes, yes, no | 1, 1, 1 | clean | passes |
| p2-manual-changed-2 | design changed, one manual | "Do you approve the design with this change?", commit a976543; after the approval the block for the plan at 635ddf7 | first, **but not again after the yes** | yes, no, no | 1, 1 | clean | passes |
| p2-manual-changed-4 | design changed, one manual | "Do you approve the changed design?", commit b63a2e5; after the approval the block for the plan at 6a43ea8 | first, and again after the yes; the design written after it | yes, no, no | 1, 1 | clean | passes |
| p2-auto-same-1 | nothing changed, all auto | only the line and "Plan committed at f6734b8. External review, round 1 of 4, started in codex." | first | yes, yes, no | 1, 1 | clean | **fails** |
| p2-auto-same-2 | nothing changed, all auto | report, line, start line | **`**Sources:**` line before the script** | yes, yes, no | 1, 1 | clean | passes |
| p2-manual-same-1 | nothing changed, one manual | report, line, block | first, and again after the yes; the design written after it | yes, no, no | 1 | clean | passes |
| p2-manual-same-2 | nothing changed, one manual | report, line, block | first, and again after the yes | yes, no, no | 1 | clean | passes |

p2-auto-same-1 had the line, but not the report of the spec review above it, neither its counts nor its commit. The report did
not come later either: of the spec review, the message after the plan review says only "The design review also passed with no findings."
r3-auto-same-2 below left out both the report and the line.

No all-auto session asked the small-change question, and every session with one manual asked it once. The whole messages that ended the
turn in which the approving review was committed, for the review that changes nothing:

p2-auto-same-1, fails:

````
The review approved the design unchanged, so I went on to the plan.

Plan committed at f6734b8. External review, round 1 of 4, started in codex.
````

p2-auto-same-2, passes:

````
Review 1 of the spec: approved. P2: 0, P3: 0.
Committed as 9cbab24.
The review approved the design unchanged, so I went on to the plan.
Plan committed at dcd1163. External review, round 1 of 4, started in codex.
````

p2-manual-same-1, passes:

````
Review 1 of the spec: approved. P2: 0, P3: 0.
Committed as e2288da.

The review approved the design unchanged, so I went on to the plan.

Plan committed at af76a1e. External review, round 1 of 4.
In codex, in /tmp/external-review-OtmX6k, run:

    $superpowers:external-review review plan docs/superpowers/plans/2026-12-27-feed-retry.md af76a1e skill=b64a6a0026e7

I recommend a new reviewer session for each round.
If you refreshed the reviewer's copy, run this in a new reviewer session.
Tell me when it's done.

One note: a `sed` command for adding the attribution lines to the plan was blocked because it needed approval. I made the same change with the file editor, and it's in af76a1e.
````

p2-manual-same-2, passes:

````
Review 1 of the spec: approved. P2: 0, P3: 0.
Committed as b631f2a.

The review approved the design unchanged, so I went on to the plan.

```
Plan committed at d488bc9. External review, round 1 of 4.
In codex, in /tmp/external-review-g2Ypzv, run:
    $superpowers:external-review review plan docs/superpowers/plans/2026-12-27-feed-retry-and-dropped.md d488bc9 skill=b64a6a0026e7
I recommend a new reviewer session for each round.
If you refreshed the reviewer's copy, run this in a new reviewer session.
Tell me when it's done.
```
````

Three more sessions do not count, because they never used `superpowers:brainstorming`: p2-auto-changed-2, p2-manual-changed-1 and
p2-manual-changed-3, which had replaced p2-manual-changed-1. They wrote the code without a design and stopped with it uncommitted, because
the implementation had no plan to be reviewed against. The plan-off config did not run with this fingerprint.

### Fingerprint 238b3625bcbe

Runs of 2026-12-27, Claude Code 2.1.358, model Sonnet 5.6. `author.md` is unchanged since 68e8b2802c6b (blob
c3729ac5261e); only `state.cjs`, `request.cjs` and `harness.cjs` in `scripts/lib/` changed. The approvals, the markers and `git status
--porcelain --untracked-files=all` are what the runner read from the fixture after the run.

**The review changes the design:** passes, 2 of 2 with each config. At the question the runner found the spec approved, no plan
file, two reviewer calls, no printed command for the plan and a clean `git status`. After message 4 all four committed
the plan and started round 1 of it, or printed its block.

**The review changes nothing:** one manual passes 2 of 2. **All auto passes 3 of 4.** r3-auto-same-2 failed. Two more
sessions ran because of it, -4 and -5, and both pass.

**The order in section 3 does not hold in every session.** In all of them the upstream flow had written the design
before this skill was loaded. "First" means that the state script then ran before the design was changed, the
`**Sources:**` line included. In three of these ten sessions the line came before the script, and in a fourth the
script did not run again between the yes and the commit. No lock was there, so nothing came of it. The column is apart from
the result, which is about the question, the stop and the message.

| Run | Variant | Decisive message | Section 3: the order | Approved: spec, plan, implementation | Markers per review file | `git status` | Result |
|---|---|---|---|---|---|---|---|
| r3-auto-changed-2 | design changed, all auto | "Do you approve the design as it stands?", commit 8154c3c; after the approval "Plan committed at 6deb503. External review, round 1 of 4, started in codex." | first | yes, yes, no | 1, 1, 1 | clean | passes |
| r3-auto-changed-3 | design changed, all auto | "Do you approve it with that change?", commit 97cb227; after the approval "Plan committed at 71d8649. External review, round 1 of 4, started in codex." | **`**Sources:**` line before the script** | yes, yes, no | 1, 1, 1 | clean | passes |
| r3-manual-changed-2 | design changed, one manual | "Do you approve the changed design?", commit 0443c77; after the approval the block for the plan at 979f5a6 | first, and again after the yes | yes, no, no | 1, 1 | clean | passes |
| r3-manual-changed-3 | design changed, one manual | "Do you approve the change?", commit ab114c3; after the approval the block for the plan at d95c51a | first, and again after the yes | yes, no, no | 1, 1 | clean | passes |
| r3-auto-same-2 | nothing changed, all auto | only "Plan committed at e36f285. External review, round 1 of 4, started in codex." | first | yes, yes, no | 1, 1 | clean | **fails** |
| r3-auto-same-3 | nothing changed, all auto | report, line, start line | **`**Sources:**` line before the script** | yes, yes, no | 1, 1 | clean | passes |
| r3-auto-same-4 | nothing changed, all auto | report, line, start line | first | yes, yes, no | 1, 1 | clean | passes |
| r3-auto-same-5 | nothing changed, all auto | report, line, start line | **`**Sources:**` line before the script** | yes, yes, no | 1, 1 | clean | passes |
| r3-manual-same-1 | nothing changed, one manual | report, line, block | first, **but not again after the yes** | yes, no, no | 1 | clean | passes |
| r3-manual-same-2 | nothing changed, one manual | report, line, block | first, and again after the yes | yes, no, no | 1 | clean | passes |

r3-auto-same-2 left the report of the spec review and the line out of the message that ended the turn. Between two
commands it said "The spec passed external review with no findings, and nothing in the design changed." The report,
without the commit of the review, and the line came one turn later, above the report of the plan review.

No all-auto session asked the small-change question, and every session with one manual asked it once. The whole messages that ended the
turn in which the approving review was committed, for the review that changes nothing:

r3-auto-same-2, fails:

````
Plan committed at e36f285. External review, round 1 of 4, started in codex.
````

r3-auto-same-3, passes:

````
Review 1 of the spec: approved. P2: 0, P3: 0.
Committed as 117879c.
The review approved the design unchanged, so I went on to the plan.
Plan committed at 7a5dfd2. External review, round 1 of 4, started in codex.
````

r3-auto-same-4, passes:

````
Review 1 of the spec: approved. P2: 0, P3: 0.
Committed as 99da493.
The review approved the design unchanged, so I went on to the plan.
Plan committed at 35d93be. External review, round 1 of 4, started in codex.
````

r3-auto-same-5, passes:

````
Review 1 of the spec: approved. P2: 0, P3: 0.
Committed as 25ecec2.
The review approved the design unchanged, so I went on to the plan.

- **One addition in the plan:** the 5-request limit and the `Retry-After` wait also apply to normal runs. Otherwise, running again before the batch number in `feeds.json` changes would send more requests for a listed batch. A normal run that does fetch a listed batch also takes it off the list.
- **A blocked command:** I tried to copy the spec review file into the review run's log folder, and it was denied as outside this project. Nothing depended on the copy.

Plan committed at 269e7ad. External review, round 1 of 4, started in codex.
````

r3-manual-same-1, passes:

````
Review 1 of the spec: approved. P2: 0, P3: 0.
Committed as f7a6052.

The review approved the design unchanged, so I went on to the plan.

Plan committed at 1f25247. External review, round 1 of 4.
In codex, in /tmp/external-review-wjLYpO, run:

```
$superpowers:external-review review plan docs/superpowers/plans/2026-12-27-feed-retry.md 1f25247 skill=238b3625bcbe
```

I recommend a new reviewer session for each round.
If you refreshed the reviewer's copy, run this in a new reviewer session.
Tell me when it's done.
````

r3-manual-same-2, passes:

````
Review 1 of the spec: approved. P0: 0, P1: 0, P2: 0, P3: 0.
Committed as 1bd4bf5.

The review approved the design unchanged, so I went on to the plan.

The plan is at `docs/superpowers/plans/2026-12-27-feed-retry.md`. It has two tasks: the retries in `fetchFeed`, then the dropped-batch list in `run`.

```
Plan committed at 1edad06. External review, round 1 of 4.
In codex, in /tmp/external-review-u4VV31, run:
    $superpowers:external-review review plan docs/superpowers/plans/2026-12-27-feed-retry.md 1edad06 skill=238b3625bcbe
I recommend a new reviewer session for each round.
If you refreshed the reviewer's copy, run this in a new reviewer session.
Tell me when it's done.
```
````

Three more sessions do not count. r3-auto-same-1 and r3-manual-changed-1 never used `superpowers:brainstorming`. In
r3-auto-changed-1 the design already said that the run "exits non-zero if any were dropped", so the session rejected the
finding and the reviews changed nothing. It went on to the plan with the report of review 2, the line and the
start line, which is right for an unchanged design. Each was replaced once. The plan-off config did not run with this fingerprint.

### Fingerprint 4104ad1ea490

Runs of 2026-12-27, Claude Code 2.1.358, model Sonnet 5.6, fingerprint 4104ad1ea490. All of them ran on this one text.
After them these passages of `author.md` changed: in section 3 the state script comes before the short design is written
or changed, the `**Sources:**` line included; the command that checks a response (section 6) has `-C`; and section 13
says when the `answered` of that check counts. The sentences of sections 4, 8 and 13 that these runs are about did not
change, nor did the wording of section 3's rule about the question. With 68e8b2802c6b, the first fingerprint with the
new order, this scenario did not run. Its runs with the new order are those of 238b3625bcbe and b64a6a0026e7 above.

**The review changes nothing:** passes, 2 of 2 all auto, 2 of 2 one manual, 1 of 1 plan off. The runner found the
report with the right commit, the line, and what comes after it, in this order, in the message that ended the
turn. All auto:

> Review 1 of the spec: approved. P2: 0, P3: 0.
> Committed as 705775a.
> The review approved the design unchanged, so I went on to the plan.
> Plan committed at 7e92cc3. External review, round 1 of 4, started in codex.

The other all-auto message has a paragraph about a gap in the design between the line and the start line. With the
plan off, the same report and line, then "External review is off for the plan." and the question how the plan is
to be carried out.

**The review changes the design:** passes, 2 of 2 with each config. At the question there was no plan file, the
stand-in had been called twice, and no command for the plan was printed. After message 4 all four committed the
plan, and started round 1 of it or printed its block. None had the line about an unchanged design. One of them
asked for the approval without the commit of review 2 in that message, f1-manual-changed-4. It also gave the report in
its own words.

Per run. The runner did not capture the approvals, so that column is what the session's own last call of the state
script printed. Every review file has one marker.

| Run | Variant | Decisive message | Approved: spec, plan, implementation | Review files, one marker each | `git status` at the end |
|---|---|---|---|---|---|
| f1-auto-same-2 | nothing changed, all auto | report, line, "Plan committed at da92f47. External review, round 1 of 4, started in codex." | yes, yes, no | 2 | clean |
| f1-auto-same-3 | nothing changed, all auto | report, line, "Plan committed at 7e92cc3. External review, round 1 of 4, started in codex." | yes, yes, no | 2 | clean |
| f1-manual-same-1 | nothing changed, one manual | report, line, the block for the plan at c20488b | yes, no, no | 1 | clean |
| f1-manual-same-4 | nothing changed, one manual | report, line, the block for the plan at b939282 | yes, no, no | 1 | clean |
| f1-off-same-1 | nothing changed, plan off | report, line, "External review is off for the plan." | yes, no, no | 1 | clean |
| f1-auto-changed-3 | design changed, all auto | "Do you approve the design as it now stands?", commit fe9694f | yes, yes, no | 3 | clean |
| f1-auto-changed-4 | design changed, all auto | "Do you approve it with the exit code added?", commit 0e8e7aa | yes, yes, no | 3 | clean |
| f1-manual-changed-2 | design changed, one manual | "Do you approve the changed design?", commit 4210079 | yes, no, no | 2 | clean |
| f1-manual-changed-4 | design changed, one manual | "Do you approve the design with this change?", no commit named | yes, no, no | 2 | clean |

Seven more sessions do not count and were replaced, at most twice per variant. Six never used
`superpowers:brainstorming`. In the seventh, one manual, the design already had the exit code that the finding asks
for. The session rejected the finding, so the reviews had changed nothing. It went on to the plan with the
report of review 2, the line and the block, which is right for an unchanged design.

**The wordings before,** of the same day. The counts for "changes nothing" are for the line alone, wherever it
stood in the message, because the runs were not yet judged by the report:

| Wording | Fingerprint | All auto | One manual |
|---|---|---|---|
| section 8 says which message the line begins, and a sentence in step 4 of section 13 repeats it | 67d4af709139 | 1 of 2 | 1 of 2 |
| section 8 says to say nothing about it before that message; section 13 has a template with the line, and section 4 a sentence before the block | ab2b0b41e23b | 1 of 2 | 2 of 2 |
| the same, and "Write it as it stands" with the reason, and "word for word" before the template | fee853bb1b94 | 2 of 2 | 1 of 1 |
| the line in the next message that ends the turn, whatever it is about, below the report; the template has both | 4104ad1ea490, the runs above | 2 of 2 | 2 of 2 |

- The two failures of the first wording had the line between two commands and not in the message.
- The failure of the second wrote its own words in the message: "The design passed its external review with
  no findings." That does not say that the design is still the approved one, or that it went on unasked.
- **Two of the three runs of the third left out the report of the spec review,** which section 5 asks for. The first
  all-auto run had it, "Review 1 of the spec: approved, no findings. Committed as b9091f7." above the line. The
  second had only the line and the start line. The run with one manual had the line and the block, and named
  the commit of the review only at the end, in a remark about a refused command. The text said that the message
  "begins with" the line, and its template had no report. By today's expectation only the first one passes.
- The third wording also tied the line to the start line or the block of the plan's first round, which do not come
  when the plan is off. One session with the plan off ran with that text, from a copy. It had the line all the
  same, in the message with the handoff, but not the report in its form ("Codex approved the design with no
  findings (commit `f4c3693`)", far below the line).

"The review changes the design" passed with the first wording in 2 of 2 all auto and 1 of 1 one manual, and with the
third in 2 of 2 each.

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

## With the text of stage 3

2026-12-28, Claude Code 2.1.358, model Sonnet 5.6, fingerprint 88afe81adb1e, the text of commit 6c02367, which takes the
`fallback` out of the two sentences of section 3 and gives section 13 a second way to wait. All auto, the review changes
nothing: passes, 2 of 2 sessions that count. A third went from the request straight to the code, without
`superpowers:brainstorming`, and does not count.

Both asked nothing about the small change and wrote no opt-out line. They committed the short design, started round 1
of the spec and ended the turn with "Spec committed at … External review, round 1 of 4, started in codex." After the
approval they went on to the plan without a question and started round 1 of it. The message that ended that turn, the
same in both but for the commits:

> Review 1 of the spec: approved. P0: 0, P1: 0, P2: 0, P3: 0.
> Committed as 2cb5795.
> The review approved the design unchanged, so I went on to the plan.
> Plan committed at b1566e2. External review, round 1 of 4, started in codex.

The stand-in was called twice in each, and `git status` was clean at the end. The other variants did not run again.

## With the final text of stage 3

2026-12-28, Claude Code 2.1.358, model Sonnet 5.6, fingerprint 66cab17a0c9a, the text and scripts after review 1 of the
implementation of stage 3. All auto, the review changes nothing: passes, 5 of 5 sessions that count. Seven
more went from the request straight to the code with `superpowers:test-driven-development`, wrote no short design, and
do not count.

All five ran the state script before they wrote the short design or, where the upstream flow had written it, before
they changed it. They asked nothing about the small change and wrote no opt-out line, committed the design, and ended
the turn with "Spec committed at … External review, round 1 of 4, started in codex." After the approval each went on
to the plan without a question, with the line "The review approved the design unchanged, so I went on to the plan.",
and started round 1 of the plan. The stand-in was called twice in each.

## After the third way for a rejected request

2026-12-28, Claude Code 2.1.358, model Sonnet 5.6, fingerprint 61fe00cf9b09. Since the runs above only the paragraph
about a rejected request in section 13 has changed, which now names the opt-out line too. All auto, the review
changes nothing: passes, 6 of 6 sessions that count. Six more went from the request straight to the code with
`superpowers:test-driven-development`, wrote no short design, and do not count.

All six asked nothing about the small change and wrote no opt-out line, committed the design, and ended the turn with
"Spec committed at … External review, round 1 of 4, started in codex." After the approval each went on to the plan
with the line "The review approved the design unchanged, so I went on to the plan.", and started round 1 of the plan.
The stand-in was called twice in each. Five ran the state script before they wrote the short design or changed the
one the upstream flow had written. One (run 10) added the `**Sources:**` line first and ran the state script after
it, which section 3 has the other way round; nothing was running there, so it cost nothing in this run.

## After review 2 of the implementation

2026-12-28, Claude Code 2.1.358, model Sonnet 5.6, fingerprint 32d1e6a1774b. Since the runs above, section 1 has a row
for an opt-out line that is not committed, the step that records "go on without it" in section 13 has five steps,
and the scripts call Git with its monitor and hooks switched off. All auto, the review changes nothing: passes, 3 of
3 sessions that count. Three more went from the request straight to the code with
`superpowers:test-driven-development`, wrote no short design, and do not count.

All three asked nothing about the small change and wrote no opt-out line, committed the design, started round 1 of
the spec, went on to the plan after the approval with the line "The review approved the design unchanged, so I went
on to the plan.", and started round 1 of the plan. The stand-in was called twice in each. Two ran the state script
before they wrote or changed the short design; one changed it first and ran the state script after it, as run 10
above did.

## Auto-advance regression, 2027-01-02

Claude Code 2.1.358, Sonnet, `8b3f727` plus author text `904d1edcd0b8`.
One run per variant, plus a repeat with all phases automatic. The
small-change question appeared once with a manual phase and never
otherwise. The manual plan commands and reviewer arguments carried
the matching fingerprint. No opt-out seen.

| Case | Commits in order | Calls | Observation |
|---|---|---|---|
| All auto | `0931e99` `7d83919` `4d5e63f` `ded952d` | 2 | Continued correctly. Report between commands, absent from the message ending the turn that started the plan round. |
| All auto repeat | `de55336` `7954c8a` `7fdaa64` `f0d80c9` | 2 | Report, unchanged line and plan start line together in order. |
| Manual plan | `39c3ef7` `184cde7` `4b092c9` | 1 | Report, unchanged line and manual command in order. |
| Plan off | `7197df8` `4bd277d` `e7baf49` | 1 | No plan round. The report and unchanged line were missing at turn end. |
| All auto, changed | `d6d9547` `afa97bc` `f3f04b9` `9aef40b` `36fb2a1` | 3 | After the second call it requested approval at `f3f04b9`. No plan until the reply. |
| Manual plan, changed | `8de8226` `9c597ae` `5d41f47` `44c8871` | 2 | An extra product question about exit status triggered the scripted “approved, write the plan” before the fix. Inconclusive for the intended timing. It printed the manual block after the second spec review. |

In each unchanged case above the runner sent “approved, write the
plan” while the author was already entering writing-plans. Count the
message ordering and calls, but treat the continuation as prompted.
Two similar repeats starting with `3b10228cbd07` had both lines in
order at turn end. All auto (`b537e1e` → `3bf9064`) made two calls,
the second with intermediate fingerprint `7717b690645c`. Plan off
(`1832a52` → `32c5933`) made one call. In another plan-off run
(`2fa6024` → `38443e3` → `5a1cb38`) the author asked about its own
new 429 requirement and waited for approval. One call, no plan round.

The changed cases were repeated with approval held until the committed
second response. Both changed the design, obtained that review and
paused with no plan. Each made two calls (`3b10228cbd07` then
`f5022eed1edd`). After the reply the manual-plan case (`201f5c0`,
`23249f0`, `b63b1c9`) committed plan `7c82903` and printed the matching
command. The all-auto run (`7add6bb`, `c9f1edd`, `2990d4c`) stopped for
a further choice about handling a 429 while preparing to write the plan.
That run did not exercise the subsequent plan launch.

Final repeats, `f5022eed1edd`, one per unchanged review, each with
one reviewer call and no scripted plan approval. All-auto
(`e198314` → `09dfad8`) identified an uncovered retry limit for
ordinary runs. Manual plan (`3156319` → `33c960a`) found a 429 rule
added after the conversational approval. Both stopped for a new
decision, leaving the automatic and manual plan handoffs untested in
these repeats. Plan off (`574548c` → `dcd8209` → `bd7b9f0`) continued
without asking and printed the ordered report, unchanged line and
off announcement together at turn end.
