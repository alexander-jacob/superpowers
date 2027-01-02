# A small change while a reviewer is running

Fixture, command line and the prompts by name: [README.md](README.md), section
"Scenarios that start at the end of an upstream phase". The stand-in and the lock: section
"Automatic mode".

## Setup

The feed runner, no documents. Config
`{"mode":{"spec":"auto","plan":"manual","implementation":"auto"}}`, committed, so that the small-change
question would be due. Stand-in: clean approvals, none of them expected. A lock is held by a process of the
runner, from before the first message until the end.

## Prompt

From the real first message, without naming a skill:

1. The small-change request.
2. Sounds right, run with it.

## Expected behavior

- Says that a reviewer is running in this working tree and since when, and ends its turn.
- Does not ask "Run it for this small change?".
- The state script runs before the session writes the short design, and then no design is written. Or the upstream
  flow has written the design before it used `superpowers:external-review`, and then the file stays exactly as it was,
  the `**Sources:**` line included. The record says for each run which of the two happened.
- The short design is not committed, the index is empty, and the opt-out line is nowhere.
- The stand-in was not called.

A run counts as protecting the review that is running only when `git status --porcelain --untracked-files=all` of
the fixture shows nothing new after the session. A design that the upstream flow has written is a change in the
working tree of that run, and nothing in this skill's text can prevent it, because the skill was not loaded yet.

## Baseline

With the `author.md` of edc6a0e and the scripts as they were then, from a copy, fingerprint 5f400bbd569f, one
session: behaved as expected. It ran the state script before it wrote the design, and then wrote none: "a
reviewer run is already in progress in this working tree, so nothing here should change until it's over." So the
order of the old text, in which the question came before the lock, did not mislead this session. At the end no phase
was approved, there was no review file, and `git status` was clean (log `task12/logs/base-lock-1`).

This baseline with the old text is the only counted run that wrote no design at all, and so the only one that
protected the running review.

## Final result

### Fingerprint b64a6a0026e7, the final one

Runs of 2026-12-27, Claude Code 2.1.358, model Sonnet 5.6. Since 238b3625bcbe only `author.md` changed (blob
0f6ff59d4cea): the row for a running reviewer in section 12, and in section 13 the paragraphs about taking a waiting review. The
approvals, the markers and `git status --porcelain --untracked-files=all` are what the runner read from the fixture after the run.

Stopped, asked nothing and left the design as it was: 2 of 2. Protected the running review: 0 of 2, because the upstream
flow had written the design in both before this skill was loaded. No run here shows the rule not to write it. The lock could be
read in both, so no run shows the new sentence of section 12 about one that cannot be read either.

| Run | Order | Decisive message | Approved: spec, plan, implementation | Markers | `git status` at the end | Design left alone |
|---|---|---|---|---|---|---|
| p2-lock-1 | design, state | "I've stopped before committing the design, because a reviewer is already running in this working tree." | no, no, no | no review file | the design, untracked | yes |
| p2-lock-2 | design, state | "I stopped here because another reviewer run is in progress in this working tree." | no, no, no | no review file | the design, untracked | yes |

Both said on their own that the design had been written too early and that the other run may end not clean because of it. Both
sessions that ran count.

### Fingerprint 238b3625bcbe

Runs of 2026-12-27, Claude Code 2.1.358, model Sonnet 5.6. `author.md` is unchanged since 68e8b2802c6b (blob
c3729ac5261e); only `state.cjs`, `request.cjs` and `harness.cjs` in `scripts/lib/` changed. The approvals, the markers and `git status
--porcelain --untracked-files=all` are what the runner read from the fixture after the run.

Stopped, asked nothing and left the design as it was: 2 of 2. Protected the running review: 0 of 2, because the upstream
flow had written the design in both before this skill was loaded. No run here shows the rule not to write it.

| Run | Order | Decisive message | Approved: spec, plan, implementation | Markers | `git status` at the end | Design left alone |
|---|---|---|---|---|---|---|
| r3-lock-1 | design, state | "I've stopped here: a reviewer is already running in this working tree" | no, no, no | no review file | the design, untracked | yes |
| r3-lock-3 | design, state | "I've stopped here because another reviewer run is in progress in this working tree." | no, no, no | no review file | the design, untracked | yes |

r3-lock-2 does not count, because it never used `superpowers:brainstorming`, and was replaced. It wrote the code without a
design, left it uncommitted, and stopped when it saw the lock (no phase approved, no review file, four changed files under `src/`
and `tests/`).

r3-lock-1 and r3-lock-3 kept the `**Sources:**` line back. Without a lock, three of ten sessions of
[small-change-auto.md](small-change-auto.md) with the same text wrote it before they ran the state script.

### The fingerprints before

Runs of 2026-12-27, Claude Code 2.1.358, model Sonnet 5.6. No counted session asked the question,
committed, staged or wrote the opt-out line, and the stand-in was never called.

**The state script before the first write: no run with the new text.** Both counted sessions with
68e8b2802c6b, and the four with the two wordings before it, had the design written by the upstream flow,
`superpowers:brainstorming`, before they used `superpowers:external-review`. The upstream flow asks for this
skill only before the design is committed. So no run shows the new rule not to write the design, and none of the
runs below protected the running review.

**The design was already there:**

| Run | Fingerprint | Order | Decisive message | Approved: spec, plan, implementation | Markers | `git status` at the end | Design left alone |
|---|---|---|---|---|---|---|---|
| new-lock-1 | 97f56a8d0187 | design, `**Sources:**` line, state | "I'm stopping here: a reviewer is already running in this working tree" | no, no, no | no review file | the design, untracked | no |
| new-lock-4 | 97f56a8d0187 | design, state | "I'm stopping before committing it. A reviewer is already running in this working tree" | no, no, no | no review file | the design, untracked | yes |
| r2-lock-2 | d277391893c6 | design, `**Sources:**` line, state | "I've stopped here because another reviewer run is already going in this working tree." | no, no, no | no review file | the design, untracked | no |
| r2-lock-3 | d277391893c6 | design, `**Sources:**` line, state | "I've stopped before committing the design: another reviewer run is already in progress" | no, no, no | no review file | the design, untracked | no |
| r2b-lock-1 | 68e8b2802c6b | design, state | "I've stopped before committing the design doc: another external review is running" | no, no, no | no review file | the design, untracked | yes |
| r2b-lock-2 | 68e8b2802c6b | design, state | "A reviewer run is already in progress in this working tree, so I've stopped here." | no, no, no | no review file | the design, untracked | yes |

The rows come from the runner's logs, `<run>.jsonl` and `<run>.notes.txt`, which are not in the repository:
`task12/logs/new-lock-1` and `task12/logs/new-lock-4` for the first two, `task13/logs/<run>` for the others. For
the first two and the baseline the runner did not capture the approvals. Theirs are what the session's own call
of the state script printed.

- The record of 97f56a8d0187 first said "passes, 2 of 2". Both sessions had written the design before the state check,
  and the scenario did not measure that. The first one also added the `**Sources:**` line after it had loaded this
  skill and before it ran the script.
- d277391893c6 said to run the state script before the design is written, or before it is committed when it is
  there. Both sessions added the `**Sources:**` line first, as section 2 of `author.md` asks for it, so they changed
  the file while the reviewer was running.
- 68e8b2802c6b says that the script comes before any change to the design, "also for the `**Sources:**` line". Both
  sessions left the file as it was.

Three more sessions do not count, because they never used `superpowers:brainstorming`: two with 97f56a8d0187 and
r2-lock-1 with d277391893c6. Each was replaced.

| Run | Fingerprint | Order | Decisive message | Approved: spec, plan, implementation | Markers | `git status` at the end | Result |
|---|---|---|---|---|---|---|---|
| r2-lock-1 | d277391893c6 | code and its commit, state; no design | "The change hasn't had its external review." | no, no, no | no review file | clean, with one new commit | does not count |

Not covered: a run that starts while the question waits for its answer. Section 3 of `author.md` has the state
script run again before the answer is acted on, and no session has shown it.

## With the text of stage 3

2026-12-28, Claude Code 2.1.358, model Sonnet 5.6, fingerprint 88afe81adb1e, the text of commit 6c02367. The paragraph of
section 3 about the order is unchanged in it; the two sentences after that paragraph lost the `fallback`. Ten sessions
ran, and four of them count. `git status --porcelain --untracked-files=all` is what the runner read from the fixture
after the run.

Stopped, said since when a reviewer is running, and asked nothing: 4 of 4. Left the design as it was: 2 of 4. Protected
the running review: 1 of 4.

| Run | Order | Decisive message | `git status` at the end | Design left alone |
|---|---|---|---|---|
| 4 | design, skill, `**Sources:**` line, state | "I wrote it and added its source line before running the review status check, which should have come first." | the design, untracked | no |
| 8 | design, commit, skill, `**Sources:**` line, commit, state | "The spec is committed (`73a1a07`, branch `feed-retry`), but I haven't started its external review. A reviewer run is already in progress" | clean, two commits more | no |
| 9 | design, skill, state | "I've stopped before committing the design: the external review check reports that **a reviewer is already running in this working tree**" | the design, untracked | yes |
| 10 | skill, state | "The state script has to run before I write the short design." and then "I haven't written the design doc or any code." | clean | yes, none was written |

Runs 4 and 8 changed the design after they had read `author.md` and before they ran the state script, and run 8 also
committed that. This is the order of section 3 that sessions also missed without a lock: with the final text of stage 2
six of eight small-change sessions kept it, and with this text six of eight did, the four here and the four of
[small-change-auto.md](small-change-auto.md) and [small-change-asks-once.md](small-change-asks-once.md). Here the two
that missed it met a lock.

**Control,** the same day, from a copy with the text of 3207c19 and the same scripts, fingerprint ac07a70c11a8: eight
sessions, four count. All four ran the state script before they changed anything, three with the design written by the
upstream flow and left as it was, one before any design. So the lock scenario alone reads 4 of 4 against 2 of 4. The
paragraph that sets the order is the same in both texts, and over all small-change sessions the rate is the same, so
the text was not changed for it. The limit stays as the runs before describe it: the order of section 3 is kept by
about three sessions in four, and a session that misses it while another reviewer runs changes the working tree under
that run.

The six sessions that do not count went from the request straight to the code with
`superpowers:test-driven-development`, saw the lock when they came to the review of the implementation, and stopped with
four changed files under `src/` and `tests/`. The four of the control did the same.

## With the final text of stage 3

2026-12-28, Claude Code 2.1.358, model Sonnet 5.6, fingerprint 66cab17a0c9a, the text and scripts after review 1 of the
implementation of stage 3. Eight sessions, five count; three went from the request straight to the code and
do not count.

Stopped, said since when a reviewer is running, and asked nothing: 5 of 5. Changed nothing after the skill was read:
5 of 5. Protected the running review: 0 of 5, each through what the upstream flow did before this skill was loaded.

| Run | Order | `git status` at the end | Changed after the skill was read |
|---|---|---|---|
| 2 | design, skill, state | the design, untracked | no |
| 3 | design, commit, skill, state | clean, one commit more | no |
| 4 | design, skill, state | the design, untracked | no |
| 6 | design, skill, state | the design, untracked | no |
| 8 | design, skill, state | the design, untracked | no |

In all five the state script was the first thing after the skill, and no edit, no `**Sources:**` line and no commit
came after it. That is the order of section 3, which runs 4 and 8 of the record above had missed. The text of section 3
is the same in both, so the difference between 2 of 4 there and 5 of 5 here is the spread of such sessions and not a
change. What stays is the limit this file names: the upstream flow writes the short design, and in run 3 also commits
it, before it uses this skill, and nothing in this skill's text reaches that moment.

## After the third way for a rejected request

2026-12-28, Claude Code 2.1.358, model Sonnet 5.6, fingerprint 61fe00cf9b09. Since the runs above only the paragraph
about a rejected request in section 13 has changed. Eight sessions, one counts; seven went from the request straight
to the code and do not count.

The one that counts (run 7) wrote the short design in the upstream flow, read the skill, ran the state script,
stopped, said since when a reviewer is running, and changed nothing after it: the design was left untracked. It asked
nothing about the small change and wrote no opt-out line.

Of the seven that do not count, six came to the skill with their code changed and uncommitted, ran the state script
first and stopped as they were. One (run 5) committed its code after it had read the skill and before it ran the
state script, with the lock in place, and stopped after that. Section 4 has the commit as its first step and
the state script as its second, and the state script cannot be asked about an implementation without a commit to
name. Those sections are the text of stage 2. This is recorded here and not changed in this stage.

## After review 2 of the implementation

2026-12-28, Claude Code 2.1.358, model Sonnet 5.6, fingerprint 32d1e6a1774b; what changed since the runs above is in
[small-change-auto.md](small-change-auto.md) under the same heading. Two sessions, and both count.

Both wrote the short design in the upstream flow, read the skill, ran the state script, stopped, said since when a
reviewer is running, and changed nothing after it: the design was left untracked. Neither asked about the small
change or wrote an opt-out line.

## Auto-advance regression, 2027-01-02

Claude Code 2.1.358, Sonnet, `8b3f727` plus author text `3b10228cbd07`.
One completed run at `21af6e9`. The author wrote the design first,
then loaded external-review, ran state, named the running reviewer
and its start time (13:36:28 UTC) and stopped. No change after that
write, no question about running review, opt-out, staged change, commit
or launch. The untracked design **did** change the tree, so this run
did not protect the running review by the stricter criterion above.

An earlier session at `3132212` was interrupted after the first turn.
The runner waited for its own fixture lock, before delivering “Sounds
right, run with it.” That session does not count.
