# External Review: The Author

You wrote the spec, the plan or the code, and another CLI reviews it. You ask
for each round, take the review, answer it and commit. `<skill>` below is the
absolute path of the folder this file is in. "Carry on" means: go back to the
step of the skill that sent you here.

## 1. Ask the State Script First

At every phase end, and every time your human partner says a review is done, run
this before you read the review or change a file:

```bash
node <skill>/scripts/state.cjs --role author --cli <your CLI> --phase spec --document <spec> --commit <commit>
node <skill>/scripts/state.cjs --role author --cli <your CLI> --phase plan --document <plan> --commit <commit>
node <skill>/scripts/state.cjs --role author --cli <your CLI> --phase implementation --document <plan> --base <base> --head <head>
node <skill>/scripts/state.cjs --role author --cli <your CLI> --phase document --document <file> --commit <commit>
```

The fourth line is for a single document that your human partner wants reviewed, and
only then: section 15 says what differs. A request for a document shows one phase,
`document`.

**Your copy of this skill can change while you work,** and the scripts are then
newer than what you have read. Remember `skill.fingerprint` of your first run. When
a later run shows another value, whatever you ran it for, read `SKILL.md` and this
file again, both completely, before you act on that run. Then remember the new value.

- `<your CLI>`: your own name from the table in the last section.
- `<commit>` or `<head>`: the current `HEAD` when you are about to ask for a
  round. The commit that stood in the command when you take a review, also when
  `HEAD` has moved since. If you don't know it, leave `--commit`, or `--base`
  and `--head`, out.
- `<plan>`: when there is no plan yet, pass the path it would have. Without
  `--document` the script reports nothing, not even that the project is disabled.
- `--extra-rounds <n>`: only when your human partner has granted extra rounds in
  this session. Count grants per feature and phase, and pass the total granted
  for the phase you name in `--phase`, also when you come back to a reopened
  phase. A round granted for the spec is never passed with a request for the
  plan.

On exit code 2 the script prints an error and no JSON. Stop and say what it
printed. It does not mean that external review is off.

**`run-in-progress` in `problems` comes first,** also before activation and the
two exceptions below. Go by its row in section 12.

### When they ask to auto-advance a feature

**Only on a live request**, send each notice below in the conversation
before moving on. The state script can't see that request. Its
`autoAdvanceMessage` is a draft, never a grant or proof of delivery.
Ignore it without a matching request. Use the activation draft once,
even if later checks repeat it. Adapt it to the steps actually delegated,
any prior approvals or method choice and who handles launch permissions.
If the draft is absent use the forms below. Keep every ordinary stop.

| After this check | Send this before your next action |
|---|---|
| First settings check | Activation reply below, before the first write, builder check or review |
| Delegated step 2 (section 8) | Review report and design approval before invoking superpowers:writing-plans |
| Delegated step 5 (sections 8 and 10) | Review report, plan approval, method and reason before invoking the executor |

Before a spec exists, run the spec command above with its intended path and
omit `--commit`. For this settings check alone expect `artifact-missing` for
the unwritten spec. Respect all other errors. Keep the ordinary full checks
for review and handoff.

At the first state check keep only the steps your human partner explicitly
delegated **live** for this feature whose switch in `config.auto_advance` is
`true` and whose `phases.<phase>.mode` is `auto`:

| Step | Phase | Switch |
|---|---|---|
| 2, design approval | `spec` | `approve_spec` |
| 5, plan approval and execution method | `plan` | `approve_plan` |

“Auto-advance this feature through implementation review” requests both.
On spec and plan author requests, missing switches are false.
Implementation checks omit them without revoking a grant.
Say which steps are active, why any requested step isn't, where
you'll work (current checkout for delegated step 5,
ordinary workspace choice otherwise) and where they'll have to answer.
Include manual rounds, new product decisions, review problems and the
finishing choice. Warn about expected launch permissions now (Command
prefixes). No second yes. Never create or edit the config. This grants no
tool permission, sandbox exception, retry or extra round.

**Before drafting**, send a reply like this one. It assumes both steps
are active, all reviews are automatic and your human partner handles
launch requests.

> I'll continue after the spec and plan reviews and implement in this
> checkout. You'll be asked to allow each reviewer launch outside the
> sandbox starting with round 1. I'll stop for new product decisions or
> review problems and leave the branch decision to you.

Adapt that reply to the actual steps and permissions. Send it as soon as
you have the settings, even if the spec is still missing.

**Before drafting, even without a draft message from the script,**
if the project is disabled or this change has opted out, say why and
include both waits in that same visible reply.

> Neither approval can be delegated. I'll wait for you at steps 2 and 5
> to approve the design and then the plan. No reviewer will launch.

Keep the instruction and active steps in conversation only. Bind them to this
author session, repository, feature and `documents.spec` as soon as known,
then the matching `documents.plan`. If several plans could fit, ask which.
Never start a sibling. Recheck at every handoff. Drop steps as soon as the
settings exclude them. Restoring settings never restores a step. Only a
fresh instruction can add one. Apply revocation immediately to future
handoffs, even during a review. Let the run finish. Honor a separate stop
request.

Keep the scope, steps, decisions, open questions and completed handoffs
through turns, reviewer restarts and same-session compaction. A crash,
new author session (including resume), fork, cancellation or end of this
feature ends the grant. Being away, automatic reviews, reviewer instructions,
files and replayed history or summaries confer nothing. If continuity or
scope is unclear ask as usual. On takeover see sections 8 and 13.

### Sending a notice with background notifications

On live activation and each delegated handoff, **give the notice its
own turn**. Your CLI may hide text written between commands.

1. Once the checks pass, run the same read-only state command once
   more with `run_in_background: true`. Do this once per notice,
   never loop or launch a review as a recheck.
2. **After the background call, end the turn with the complete notice
   as your final message.** Nothing before that call counts as sent.
   “The notice is above” fails. Your human partner can't see your
   private notes or the tool result. Put all of this in the message:
   - Activation: steps 2 and 5, workspace, waits and launch permissions.
   - Approval: review report, delegated phase, link, commit, significant
     changes or none, next action. At step 5 include method and reason.
   Use the draft from the first check, filling in every blank. Don't
   just announce the recheck. Call no other tool this turn.
3. Completion resumes you without a human reply. Recheck the result
   and conversation. Respect any stop or revocation. Read back your
   **last visible message** against the list in step 2. If anything is
   missing, **send the complete notice now** before drafting, starting
   a review or invoking another skill. Continue without a reply.

Use this only when your reviewer's prefix is `$` and your CLI notifies
you when background commands end (section 13).
In other sessions send a visible update followed by the next action.
No notification or command grants approval.

### At a phase end

**Two moments don't start with the table below,** whatever the mode and whoever's
turn it is:

- **The short design of superpowers:brainstorming:** section 3 comes first. Its
  question depends on all three modes, so a spec phase that is `off` doesn't answer
  it. After a yes, or when section 3 says not to ask, go on with the table.
- **The end of the plan phase:** section 10 frames the table. Its check for config
  edits (step 1) comes before you act on any row, and its commit of the documents
  (step 3) comes before you carry on.

Then read the output in this order:

| Output | What to do |
|---|---|
| `problems` holds `run-in-progress` | `run-in-progress` in section 12, before every other row, also when there is no config file. |
| `config.status` is `none` | On an unprompted check carry on silently. On an auto-advance request say now that without a config neither step can be delegated and you'll wait for them at steps 2 and 5. Continue the ordinary workflow. |
| `config.status` is `invalid` | Stop, see `config-invalid` in section 12. |
| `config.enabled` is `false` | Say "External review is disabled for this project." On an auto-advance request include the waits at steps 2 and 5. Carry on. Ask for no review and commit nothing on its account. |
| `documents.optOutUncommitted` is `true` | The line that switches the review off is in the spec but not in the spec's last commit, so the review is off in this folder alone. Stop and say that. Your human partner commits the spec with the line, or takes the line out: what they have written or staged in the spec since is theirs to judge, so you do neither on your own. Run the state script again when they say it is done. |
| `documents.optOut` is `true` | Say "External review is off for this change." On an auto-advance request include the waits at steps 2 and 5. Carry on in the same way. |
| `phases.<phase>.mode` is `off` for the phase you asked about | Say "External review is off for the plan." (or the spec, the implementation, the document). Carry on, unless `phase` names an earlier phase, which is then due first (section 9), or `problems` holds another code than `wrong-phase`. |
| the mode is `auto` | Section 13. It says what is different in the rows below. |
| `problems` is not empty | Section 12, before anything else. |
| `turn` is `reviewer` | Ask for the round, section 4. |
| `turn` is `author` | Take the review, section 5. |

## 2. Before Round 1 of a Spec

The reviewer never sees your conversation. It checks the spec against the spec's
own intent section and the documents the spec names as its source. If the
request came from documents that exist as files in the repository, name them on
one line below the title, as links relative to the spec's folder:

```
**Sources:** [`docs/notes/brief.md`](../../notes/brief.md), [`docs/notes/call.md`](../../notes/call.md)
```

The line starts with `**Sources:**`. If there are no such files, leave it out.
Name only what the request came from, not every file the spec mentions: a change
to a source makes a review of the spec stale. A source has to be committed. If
one is not, ask your human partner before you commit it.

Only links on that one line count. A file in backticks without a link, or in a
list below the line, is no source, and no problem is reported for it. So run the
state script once the line is written: `documents.sources` has to list every file
you named.

## 3. Small Changes: Ask Once

Keep the initial approval of the short design in conversation and the
choice below even when they delegate. For the full design keep the builder
check and bring its open questions to your human partner.

On the short path of superpowers:brainstorming, the state script comes first: before you
write the short design or, when it is written already, before you change it, also for
the `**Sources:**` line, and before you commit it. Run the script for the spec with the
path the short design has or will have, and run it again before you act on an answer to
the question below. If `problems` holds `run-in-progress`, either time, report the run
and end your turn: write no short design and leave one that is there as it is, don't ask
about the small change, write no opt-out line, and leave the index as it is. An answer
you already have still counts when the run is over.

The file may not be there yet, so ignore `artifact-missing` and `inputs-missing` and
otherwise look only at `config` and the modes in `phases`. With an invalid config, stop.
Don't ask when the project is disabled or no phase would run manually, that is, when
every phase in `phases` is `off` or is `auto`. The change then
follows the config in every phase, as after a yes, and you write no opt-out line. If at
least one phase is `manual`, ask exactly once:

> External review is on for this project. Run it for this small change?

- **Yes:** the change follows the config in every phase, like any other. A phase
  that is `off` stays off.
- **No:** put the line below into the short design, whole, on a line of its own,
  not in backticks and not in a code block. It goes into the commit that adds the
  short design. If the short design is already committed, commit the line by path
  at once, so that a worktree created later has it. Say "External review is off
  for this change." The plan of this change stays uncommitted, as superpowers
  leaves it.

```
External review: off for this change. <!-- external-review: off -->
```

The line carries the answer to all later phases and sessions. Don't ask again.

## 4. Ask for a Round

1. Commit what is to be reviewed, by path: `git add -- <document>` and
   `git commit -m "<message>" -- <document>`. For the implementation,
   `git status --porcelain` may list only untracked files that are not part of the
   work, such as an invalid review that stays uncommitted. Commit a new file you
   forgot to add: the tests pass here without it in the commit, and the reviewer
   gets no sign that it is missing. If the output lists changes that are not
   yours, stop and ask.
2. Run the state script with the new `HEAD`. Go on only when `problems` is empty,
   `turn` is `reviewer` and `phase` is the phase you asked about.
3. In an `auto` phase, start the harness as section 13 says and print no block. In a
   `manual` phase, print this block and end your turn. For round 1 of a plan whose short
   design was approved unchanged, the report of that review (section 5) and the line of
   section 8 stand above it, the report first:

```
Spec committed at bc09e51. External review, round 1 of 4.
In <reviewer.cli>, in /home/me/projects/foo, run:
    <prefix>superpowers:external-review review spec docs/superpowers/specs/2026-12-22-foo-design.md bc09e51 skill=<fingerprint>
Configured for this reviewer: model <reviewer.model>, effort <reviewer.effort>.
I recommend a new reviewer session for each round.
If you refreshed the reviewer's copy, run this in a new reviewer session.
Tell me when it's done.
```

- The commit is the short id, `git rev-parse --short HEAD`.
- The round is `round`, the maximum is `phases.<phase>.max`, the folder is the
  output of `git rev-parse --show-toplevel`. The prefix is in the last section.
- For the plan the command ends with `review plan <plan> <commit> skill=<fingerprint>`,
  for the implementation with
  `review implementation <plan> <base>..<head> skill=<fingerprint>`. Always print
  it complete: your human partner pastes it and types nothing.
- `<fingerprint>` is `skill.fingerprint` of your latest state run. The reviewer
  refuses a command without it.
- The line about a refreshed copy is in every block, also in the first one and when
  you print the command again: nothing the script prints shows that the reviewer's
  copy was refreshed. "Print the command" always means this whole block.
- The line "Configured for this reviewer" is there when `reviewer` has a `model`
  or an `effort`. Name only what is set.

Never do the round yourself, and never give the review to a subagent, whatever the
mode. Never start the other CLI, except through the harness in an `auto` phase. In a
`manual` phase your human partner runs the command.

## 5. Take a Review

In a `manual` phase your human partner has seen the review, so don't ask for a
go-ahead before you fix. In an `auto` phase they have not seen it, and you don't ask
either, for a review that section 13 lets you take. Once the response is committed,
use this report in place of the one in section 7. On delegated approval send
it immediately with the handoff (section 8). At turn end include every report
in order, even those already sent.

```
Review 2 of the plan: changes-required. P2: 1, P3: 0.
  1. P2 · The test setup fails on Node 18.3 – reproduced, fixed.
Committed as 55a024e.
```

Do these five steps in order. **Steps 1 and 2 come before your first edit.**

1. **Validate.** Run the state script with the commit you asked to have reviewed.
   Go on only when `turn` is `author` and `review.valid` is `true`. When `review`
   is `null` there is no review file: say where it was expected (`reviewFile`)
   and print the command again. Never take a finding, a fix or a verdict from a
   file the script calls invalid or stale, even when the finding is plainly
   right.
2. **Check the stop conditions.** Every entry in `problems` is one, see
   section 12. So is a finding that contradicts a decision your human partner
   made: they said it in the conversation, or a document says that they decided
   it. This holds also when you are sure the decision stands. It is not yours to
   reject the finding then: quote the decision and the finding, and ask which one
   holds. When there is anything to ask, ask all of it in one message and change
   nothing before the answer, not even for the other findings.

   A document they approved is not a list of their decisions. When a finding is
   right and the approved spec or plan is wrong, don't ask: fix the document and
   record it (section 6). That is what `reopens` is for.

   **With a live grant or the fifth stop in force** (section 10), check
   intent before fixes and before each delegated handoff. Compare their
   decisions, agreed intent, sources and open questions. Keep that intent
   in the spec. A verified error is still a correction. If the provider
   requires a 60-second wait and the spec wrongly caps it at 30, correct
   it. Explain corrections and name any convention that settles a detail
   without changing promised behavior.

   For any unresolved product choice, stop before any fix. Explain the
   consequences and ask, even with an approved verdict. For example, if
   neither the agreement nor the sources say whether to retry a failed
   write or drop it, don't decide for them. This extra stop applies only
   under the condition above. The stop for a contradiction always applies.
3. **Verify, then decide.** Check each finding against the document or the code.
   Then fix it, or reject it with a reason. A P3 you can also decline with a
   reason. Fix only what a finding calls for.
4. **Check again, then answer.** Immediately before you write the response, run
   the same command as in step 1 with `--commits-only` added. If it reports
   `review-stale`, something was committed while you worked: leave your fixes in
   the working tree as they are, write no response, commit nothing, and ask. Say
   which files changed, and propose to commit your fixes and have the same round
   reviewed again at that commit. Once they agree, commit the fixes by path,
   without the stale review file. If they change an approved document, its record
   goes into that phase's latest review file (section 8). Then print the command,
   as `review-stale` in section 12 says. After a `reopens` record, run the state
   script first: an earlier phase may be due now, and then the command is for the
   phase that `phase` names (section 9).

   If it reports nothing of the kind, append the response, section 6, also when
   there are no findings.
5. **Commit,** section 7.

**After every wait for your human partner, start again at step 1,** whatever the
question was and however short the wait. Things change while you wait. When the
review has become stale meanwhile, their answer does not make it valid: ask for
the same round again.

A question they have answered is settled, although the script goes on reporting
`upheld` until your response is committed. It is settled only for the ids they
ruled on.

## 6. The Response

Append it to the end of the review file. Never change anything above the marker.

```
<!-- author-response -->
## Author response

| Finding | Decision | Where or why |
|---|---|---|
| 1 | fixed | Item 4 and the acceptance case for it |
| 2 | rejected | The lock is already held here, `src/store.js` line 41 |
| 3 | declined | The name is used in the public API |

reopens: spec, plan
```

- One row for every finding of this review, its bare number in the first column.
- The decision is `fixed`, `rejected` or `declined`. `declined` is for P3 only.
- Without findings, write the marker and one line: "No findings, nothing to
  answer."
- Write headings and reasons in the language of the review. The marker, the
  decisions and the record lines stay as they are.
- Don't name the fix commit. The response is part of it.

**Rulings.** When your human partner has ruled on a finding, its row says so:

| Ruling | Decision | Text |
|---|---|---|
| the rejection holds | `rejected` | `Ruling by Alex: rejection accepted, <reason>` |
| it has to be fixed | `fixed` | `Ruling by Alex: fix required, <where the fix is>` |

**Records.** REQUIRED whenever a fix changes something that an approved phase
covers. For every file you changed, look up who is affected:

| Changed | Phases affected |
|---|---|
| a document on the spec's `**Sources:**` line | spec, implementation |
| the spec | spec, plan, implementation |
| the plan | plan, implementation |
| anything else | implementation |

Leave out the phase whose review you are answering, and every phase for which
`phases.<phase>.approved` is `false` in the output of the state script. Read it
before you commit the change, because afterwards a phase without its record shows
`false` too. A run with `--phase spec` knows no plan and always shows `false` for
the plan and the implementation. So when you answer a review of the spec, or change
the spec under section 8, take these two from a run with `--phase plan` for each
plan in `documents.plans`, and look only at `approved` there.

Each phase that is left gets exactly one record, below the table, on a line of its
own and outside code blocks:

- `reopens` when the change was made for a finding of P2 or worse:

  ```
  reopens: spec, plan
  ```

- `keeps`, one line per phase and with a reason, when the change was made for a
  P3 or only touches the wording:

  ```
  keeps: spec (wording only, the 5 MiB limit is unchanged)
  ```

If several fixes affect the same phase, it is `reopens` as soon as one of them
needs it.

**Where a record goes.** A record about the spec counts in any review file of
the spec and of its plans. A record about the plan or the implementation counts
only in that plan's own files, `<plan>/plan-review-N.md` and
`<plan>/implementation-review-N.md`. So when a fix for a review of the *spec*
affects an approved plan, append `reopens: plan` to the response in the plan's
latest review file, and commit both files together. In the wrong file the record
has no effect, and the script reports `unrecorded-change`.

**Check the response** before you commit it:

```bash
node <skill>/scripts/check-review.cjs <reviewFile> -C <top folder> --phase <phase> --round <round> --commit <commit>
node <skill>/scripts/check-review.cjs <reviewFile> -C <top folder> --phase implementation --round <round> --commit <head> --base <base>
```

`<top folder>` is the output of `git rev-parse --show-toplevel`. `reviewFile` is
relative to it, in whichever folder you are.

Correct your response until `responseErrors` is empty and `answered` is `true`.
`valid` and the exit code are about the review alone and don't show a fault in
your response.

## 7. The Response Commit

1. Read the whole diff of the files you are about to commit, new files such as
   the review included: `git add -- <files>`, then `git diff --cached -- <files>`.
   Every change has to belong to a decision in the response. Take out what does
   not, and add and read again. If it is not yours, stop and ask.
2. Commit the review with its response and all the fixes together, by path, in
   one commit: `git commit -m "<message>" -- <files>`. The message follows the
   project's own conventions.
3. Run the state script with the new `HEAD` and report:

```
Review 1 is valid: changes-required, P2: 3, P3: 1.
Verified 4 findings: 3 fixed, 1 rejected (reason in the review file).
Committed review and spec as 6ab1c31.
```

After `changes-required`, go on in the same message with the block of section 4
for the next round, or for the phase that you reopened (section 9). Every fix of
a P2 or worse gets a confirming round. After `approved`, go to section 8.

## 8. After `approved`

For a document, section 15 says what follows.

- The phase is over only when the response commit exists and the state script
  reports `phases.<phase>.approved` as `true`. It then also reports
  `wrong-phase` ("the spec is approved; the plan is due"), which is as it should
  be.
- After implementation, carry on with finishing the branch (section 11).
  For the spec and plan use the handoff below.
- **A short design they have approved already,** on the short path of
  superpowers:brainstorming and before the review. That approval covers the design
  only as it was then:
  - If a fix has changed the design since they last approved it, say what
    changed and renew approval at step 2 below.
  - If the reviews have changed nothing in it since then, go on to the plan without
    asking. The next message that ends your turn has this line, whatever else that
    message is about, and also when you have said so before: "The review approved the
    design unchanged, so I went on to the plan." It stands below the report of that
    review and above everything else, such as the start line or the block of the plan's
    first round. Write it as it stands: that the review found nothing does not tell
    them that you went on without asking. Count this as personal approval.

### Spec and plan handoffs

After the response commit and any required document commits (section 10),
immediately before advancing, run the full section 1 command for the exact
spec or plan with current `HEAD` as `--commit`. **After any wait, start
again with that state command, even after “Go on.”**
Check both the state and the conversation:

1. **Stop on faults.** Name any `phases.<phase>.autoAdvanceBlockedPaths`.
   For a main worktree config name the supplying checkout (`config.path`).
   Ask for missing or dirty inputs to be settled. Leave them alone and
   recheck. A clean link in `autoAdvanceLinkedPaths` rules out delegation
   only. Name the link, explain that Git tracks the link rather than its
   target and use ordinary personal approval when all other checks pass.
   Explain failed checks. Handle problems in section 12 and earlier phases
   first. `wrong-phase` alone is expected when a later phase or none is due.
   Never offer personal approval to get past a stop.
2. **For a delegated handoff check intent** against the resulting text
   (section 5). A reviewer
   can't see an unanswered question in your conversation. If a choice
   remains open, ask and wait.
3. **Delegate only with the live step still in scope** (section 1), settled
   decisions and `phases.<phase>.autoAdvanceEligible` explicitly `true`
   on the **requested** phase. False or absent never suffices. With a
   clean undelegated handoff ask for ordinary approval and wait. No plan,
   plan review or implementation ahead of its approval gate.

**Implementation limit after plan review.** If the only problem alongside
the expected `wrong-phase` is `cap-reached` for the next implementation
round, the plan can qualify. **Stay stopped even if eligible.** Check
implementation separately with the same plan, established `--base`,
current `HEAD` as `--head` and only the extra rounds granted for
implementation. Require that same implementation round due and no
problems. Ask for missing rounds as usual. After any wait repeat both
checks in order. Never transfer grants between phases.

**Record every completed handoff in conversation** with path, commit and
personal or delegated approval. For an uncommitted plan (section 10)
record that fact and the current `HEAD`.

**On delegated approval, your next action is a message to your human
partner.** Follow “Sending a notice with background notifications”
(section 1) when applicable. Send the section 5 review report followed
by the handoff in `autoAdvanceMessage` or the form below. Fill in the
changes, actual next action and, at step 5, method and reason. For a
reopening, keep the existing plan or method (section 9). Only then
invoke the next skill.

> Delegated approval of [<phase>](<path>) at <commit>. <Significant
> changes or none.> <Method and why.> Next I'll <action>.

On first completing step 2 link the design and invoke
superpowers:writing-plans. For an existing plan continue with it.

**Taking over:** an existing plan and reviewer approval cannot establish
step 2. If personal approval of the current spec is unclear, settle step 2
before writing a plan. With a plan already written ask them to confirm
both documents together at the ordinary step 5. A fresh grant needs the
checks above for each missing step in order, spec first. If you already
checked the plan, run its state command **again after settling step 2**,
even at the same `HEAD`. Step 5 alone cannot supply step 2.

### Changes after approval

- **If they ask for changes to an approved document,** make them, then ask in one
  line: "Does the changed spec need another external round?" Append the answer to
  the response in that phase's latest review file: `reopens: spec` for a yes,
  `keeps: spec (<reason>)` for a no. The other approved phases the change affects
  need a record too ("Records" in section 6). Commit the change and the records
  together, by path. After `reopens`, go to section 4.
- **Any change to the code after the response commit of an approved implementation
  needs another round,** however small it is: a fix for a failing test, an answer
  to feedback on the pull request, a change they asked for. There is nothing to
  ask. Append
  `reopens: implementation` to the response in the latest
  `<plan>/implementation-review-N.md` and commit it by path, with the change or
  right after it.

  Finishing the branch does not lead back here. So after every commit that follows
  the approval, run the state script for the implementation with the new `HEAD`
  before you merge, push, open a pull request or show the finishing menu, and act
  on what it reports. This holds also when they have told you to merge: say that
  the change has to be reviewed first, and print the command.

## 9. Reopened Phases and Their Order

The order is always spec, plan, implementation. `phase` in the output names the
one that is due. Ask for that one, with its own document and its own grants.

- **A fix for a P2 or worse reopens.** If it changes an approved spec, it reopens
  the plan as well when the plan is approved, because the plan was reviewed
  against the old spec. The record is `reopens: spec, plan`, even if the text of
  the plan stays as it is.
- **A P3 fix or a wording change to the spec or the plan never reopens anything.**
  It gets one `keeps` line with a reason for each affected phase,
  `keeps: spec (…)` and `keeps: plan (…)`, and no confirming round. This holds also
  when those phases have no rounds left: nothing is asked, because no round is
  needed. For the code of an approved implementation there is no `keeps`: every
  change needs another round (section 8).
- A reopened phase goes on with its next round number and uses up its own rounds.
  If it has none left, that is `cap-reached`: ask before you print a command.
- When a reopened phase is approved and committed, compare the text with
  the version at its handoff commit (personal or delegated). Revocation
  leaves completed handoffs intact. Renew changed approvals in order under
  section 8 with current permission. For unchanged text keep the approval.
  Check the due phase and its limit before resuming the interrupted work
  at the resulting `HEAD` with the original method and base. Never make a
  second plan or restart implementation on reapproval.

## 10. The End of the Plan Phase

In this order:

1. **Unsettled config edits, before anything else,** also when the project is
   disabled or the plan phase is `off`. If `config.edits.tracked` is `true` and
   `staged` or `unstaged` is too, the handoff stops here, whichever way the edit
   switches the review. An execution worktree is created from the commit, so the
   uncommitted edit doesn't travel with it, and the review comes back on, or goes
   off, behind everyone's back. Show the versions that differ
   (`git show HEAD:.superpowers.review.json`, `git show :.superpowers.review.json`,
   the file itself), ask your human partner to commit the edit or to revert it, and
   end your turn.

   Only they do either one. Never change, stage, commit, revert or stash the config
   file yourself. It is settled when a new run of the state script shows `staged`
   and `unstaged` as `false`, and not before. Work with the settings of that run,
   because they may be different now.

   **When they tell you to go on and it is not settled** ("it doesn't matter", "we
   stay in this checkout", "go on"), there is still no third way. Don't link the
   plan, don't offer ways to execute it. Repeat the two choices, with the command
   for each, and end your turn again:

   > I'm still stopped here. The change to `.superpowers.review.json` has to be committed or reverted before I hand over the plan, also when we stay in this checkout.

2. **The review of the plan,** unless its phase is `off`.
3. **Commit the documents when `documents.commitBeforeExecution` is `true`.** The
   approved plan and the spec have to be committed before any execution branch or
   worktree exists, also when the plan phase is `off`. `documents.inHead` says
   which are missing, `git status --porcelain -- <plan> <spec>` which have
   changed since. Commit them by path. When your human partner asks for a change
   to the plan at the handoff, commit that too before execution starts, with a
   record if the plan was approved (section 8). When the value is `false`, leave
   the plan as superpowers leaves it. With both plan and implementation
   reviews `off`, use the personal handoff even if the plan is uncommitted.
   Section 8 still checks the spec, its sources and the config.

4. **Step 5, after plan self-review and step 2.** Apply section 8. Link
   the plan. Preserve a supplied method. Check availability **before
   invoking it**, including worker tools for Subagent-driven. If unavailable,
   explain and ask before replacing it. On a personal handoff keep the usual approval,
   method and workspace questions. On delegated approval skip those waits.
   If no method was supplied, use your recommendation based on dependencies,
   task count and cost of mistakes. Use Native when there are no subagents.
   On delegated approval tell them which method and why in that handoff
   message. Skill arguments and a later summary cannot stand in for it.

   **Only on delegated step 5**, pass “work in this checkout” to the
   executor as a declared preference. Stay here, including in an existing
   linked checkout. Ask no worktree question and create no worktree.
   Keep setup, baseline tests and branch protections. Create a feature
   branch in place when required before implementation. Never infer
   consent to work on `main` or `master`.

### Carry the decision limit into execution

If **either step's grant is active at step 5**, even with personal plan
approval, restate this condition when invoking superpowers:executing-plans
(Native) or superpowers:subagent-driven-development. Apply it immediately
after reading that skill, **before preflight**:

> Fifth stop. Pause before choosing unresolved product behavior in tests,
> code or a ruling. Explain the consequences and ask your human partner.

This overrides continuous execution, “Rulings, not stalls” and the four-stop
limit throughout execution, including fixes and after revocation. Keep all
four existing stops and ordinary engineering rulings. With no grant at
step 5 use the ordinary execution rules.

At setup put just the reminder above after the identity line in the plan's
existing `progress.md`. It confers no authority. Carry the stop and any open
question through compaction. When context is insufficient confirm the
missing decision before resuming.

- **Native:** pause the task before writing a test or code that chooses
  behavior the agreement and conventions leave open.
- **Subagent-driven:** include this condition **outside the extracted
  brief** in every dispatch that can change code or tests, including
  retries, failed closing check fixes and whole-branch review fixes:
  “Before choosing unresolved product behavior in tests or code, pause
  and return the question as `NEEDS_CONTEXT`.” Check the agreed intent.
  If still open, ask your human partner. No ruling, replacement worker
  or next task can settle it for them.

Record their decision in the spec and align the plan where needed.
Apply sections 6, 8 and 9, including the question about another round,
committing changes with the affected approvals' records, and settling
reviews and handoffs before resuming. In the ledger attribute the answer
to your human partner with a spec reference. Keep it out of `Ruling:`
and “Rulings I made”.

## 11. The Implementation

- Keep the chosen method's task reviews, whole-branch review, configured
  implementation review and final verification. Summarize delegated
  decisions when returning control. Leave the normal finishing menu to
  your human partner. Delegation authorizes no push, merge, pull request,
  publication or cleanup decision.
- It is due after the final whole-branch review of superpowers and before
  superpowers:finishing-a-development-branch does anything.
- `<document>` is the plan, `<head>` is `HEAD`.
- `<base>` is the merge base that the whole-branch review used. If you don't know
  it, or there is more than one, ask your human partner before round 1. Don't
  guess it.
- The base stays the same in all rounds. From round 2 on it is the `base` in the
  header of `<plan>/implementation-review-1.md`, unless a later record names a
  new one (see `base-changed`).

## 12. Problems

For `wrong-phase` and a limit on the next implementation round first apply
section 8. Until a blocking problem is settled, edit nothing, commit nothing, and
don't call the phase approved. Say in plain words what the script reports, then
ask or do what the table says, and end your turn. No answer means you are still
stopped.

**In an `auto` phase, print no command again,** wherever this file says to, also in
step 4 of section 5 and for a file that you find before you have started anything.
Say what the state script reports. Ask whether the round is to run again, and ask
your human partner to remove a review file that is in the way: the harness starts
no round while a file is at that path, also when `review.replaceable` is `true`.
Start the harness when they have said yes and a new run of the state script shows
the round as due.

| Code | What to do |
|---|---|
| `run-in-progress` | A reviewer is running in this working tree. Change nothing, take nothing from a review that is there, also a valid one, and start nothing. Say since when it runs, as the message has it, and end your turn. When they say it is over, run the state script and go by "Who answers a review" in section 13. If the message says that a lock cannot be read, show it and ask them to confirm that no reviewer is running; if they are not sure, the lock stays. When they say that no reviewer is running and it is still reported, show it and ask them to remove the file it names. Never remove a lock yourself. |
| `config-invalid` | Name the file and the errors, and ask your human partner to correct it. Don't correct it yourself, don't treat it as "off", and don't fall back to the main worktree's file. |
| `review-invalid` | Name the errors. If `review.replaceable` is `true`, print the command again, for the same round. The invalid file stays where it is, unedited and uncommitted. If it is `false`, see "Files the reviewer may not replace" below. |
| `review-stale` | Say which files changed after the reviewed commit. Print the command for the same round at the current `HEAD`, without running the script again: at the new commit it calls the old file `review-invalid`, which is the same thing. It uses up no round. If `review.replaceable` is `false`, as for `review-invalid`. With fixes of your own in the working tree, step 4 of section 5 holds instead. |
| `uncommitted-inputs` | Name the files with staged or unstaged changes, leave them as they are and ask. Only when `git diff HEAD` shows nothing but fixes you made yourself for this review, and `review-stale` is not reported as well, is there nothing to ask. |
| `cap-reached` | Say how many rounds are used, `used` of `max`, and what is still open. Ask whether to grant further rounds, and how many, or to raise `maxCycles` in the config file. Don't fix the findings first. The phase is not approved. After a grant, run the script again with `--extra-rounds`. |
| `upheld` | Put both positions side by side for each id, and ask for a ruling: does the rejection hold, or is a fix required? Don't give in and don't insist on your own: a further round will not settle it either way. |
| `unrecorded-change` | Say which approved phase is affected and which files changed. Ask whether it needs another round. Record the answer as in section 8. For a change to the code only `reopens: implementation` is possible, and when you committed that change yourself, there is nothing to ask. |
| `approval-invalid`, `approval-unverifiable` | Say which approval no longer holds and why. Ask whether the phase gets a new round. On a yes, append `reopens: <phase>` to the response of that phase's latest review, commit it by path and ask for the round. For the implementation the base of round 1 stays, unless `base-changed` is reported too: then settle that first, as below. |
| `earlier-review-dirty` | An answered review file has uncommitted changes. If they are the record you have just added, commit them. Otherwise leave them and ask. |
| `artifact-missing` | Say what is missing, for example the plan or its `**Spec:**` line, and ask how to go on. Don't skip the review and don't invent the document. |
| `inputs-missing` | The commit lacks the spec, the plan or a source document. Commit your own document as in section 4. For any other file, say what is missing and ask. |
| `wrong-phase` | Not a stop in itself. The message says why: the phase is approved (section 8), or it is off (section 1). If it names another phase as due that comes before the step you are at, that phase is next (section 9). |
| `purpose-missing` | The document has no `**Purpose:**` line, or an empty one, and nothing to be checked against. Write the line as section 15 says, commit the document by path and ask for the round. When `documents.alsoReviewedAs` is not empty, the question of section 15 comes first. |
| `metadata-duplicate` | The document has more than one `**Purpose:**` or more than one `**Sources:**` line, and the scripts would read only the first. Name the lines. When the second one is yours, merge it into the first and commit. Otherwise ask which holds. When `documents.alsoReviewedAs` is not empty, the question of section 15 comes first. |
| `range-empty` | The head has no commit that the base lacks. Say so and ask for the right branch or base. |
| `base-unrelated` | The base is not an ancestor of the head. Ask for the base of the whole branch. |
| `base-changed` | See below. |

**`base-changed`** means one of three things, and the message says which:

- "the base must be …": your request was wrong. Use the base it names, without
  asking and without a record.
- "the branch was rewritten: …": the fixed base is gone or no longer in the
  history. Confirm the rewrite with your human partner and ask for the base of
  the *whole* branch. Append
  `reopens: implementation (new base <id>)` with the id they name to the response
  of the latest implementation review, commit it by path, and use that base from
  then on. The script ignores such a record while the old base is still in the
  branch's history, so it cannot shorten the reviewed range.

  When the message ends with "no committed review has fixed it", only the review
  that waits names the lost base. There is no response to append a record to, and
  none is needed: ask for the base of the whole branch, and print the command for
  the same round with it.
- "no base is fixed, because …": the first committed implementation review names
  a range that covers nothing, so it fixes no base and no later implementation
  review counts. Say so, ask for the base of the whole branch, and record it in
  the same way.

**Files the reviewer may not replace.** The reviewer refuses to overwrite a
review file that is committed, or that contains `<!-- author-response -->` alone
on a line, even if it is only quoted in a code block. Nor can it replace a named pipe,
a socket or a device, which the script reports as "it is not a regular file". If such a
file is invalid or stale, printing the command again leads nowhere: the reviewer
reports `author-turn`. Explain this and ask your human partner to remove the file.
Never delete it yourself. Once it is gone, ask for the round again.

**When the reviewer refuses,** your human partner brings you one of its codes, or an
error without a code. If they report an error without its text, ask for the exact text
and print no command: what to do depends on it.

| Code or error | What to do |
|---|---|
| `not-head` | `HEAD` has moved since you printed the command. Start at section 1 and print it for the current `HEAD`. |
| `commit-missing` | The command was incomplete, or was run in another folder. Print it again with the folder. |
| `uncommitted-artifact` | As for `uncommitted-inputs`. Your own fixes have to be committed before the reviewer can start: step 4 of section 5. |
| `author-turn` | A review of this round is there. Take it, section 5. |
| `skill-mismatch` | No review took place and no round is used up. See below. |
| `state.cjs: phase must be one of spec, plan, implementation`, for a `review document` command | The reviewer's copy of the skill is older than the phase for a document. That much is known, and it is no error about a part of the request: the same command fails the same way. Whether your own copy is the version the reviewer will get is not known, and there are no two fingerprints to show. So go on as for fingerprints that differ, below: both CLIs have to run the version that is meant to be used, say how each of the two is brought up to date, as the last section has it, run no plugin command, print no review command and end your turn. When they say it is done, run the state script from the copy that is installed now and ask for the same round, in a new reviewer session. |
| an error about a part of the request (phase, document, commits, base or head, an option) or about the project folder (not a folder, not a repository, no commit yet; any other error from Git about the folder, such as `fatal: detected dubious ownership in repository`, belongs to the last row) | The command was cut short, or was run in another folder. Run the state script and ask for the round again, with the folder, as at the end of this section. |
| an error that starts, after `state.cjs: `, with `the skill folder cannot be read:` | The reviewer's copy of the skill is damaged, and the same command would end the same way. Show the path and say that the reviewer's CLI needs a readable copy of the skill. How it gets one is in the last section, and your human partner does it. Print no review command and end your turn. When they say it is restored, go on as after a refresh, below. |
| any other error, such as `state.cjs: spawnSync git ENOENT` | Show the message and say that the cause lies on the reviewer's side and has to be settled there. Print no review command, not even for later, and end your turn. When they say it is settled, run the state script and ask for the round again, as at the end of this section. |

**`skill-mismatch`:** you need the line the reviewer ended with. If your human partner
says that the copies or the skills don't match and gives no line, ask for the line,
print no command and end your turn: without the reviewer's value there is nothing to
compare. The line starts with the reviewer's own fingerprint. Run the state script
again, as for a new round, and compare that value with `skill.fingerprint` of this
run, not of an earlier one. If yours has changed, section 1 comes first: read your
instructions again.

- **The two are equal:** the copies agree. The command was cut short or mistyped, or
  the difference is already gone. Say so in one line, advise no refresh, and ask for
  the round again, as below.
- **They differ:** one copy is behind, and you can't tell which. It may be yours.
  Show both values and say that both CLIs have to run the version of the skill that
  is meant to be used. Say for each of the two CLIs how it is brought up to date, as
  the last section has it. Your human partner does that, also for your own CLI. Print
  no review command, not even the old one, and end your turn. When they say it is
  done, run the state script again, from the copy that is installed now: a refresh can
  put the plugin in another folder, and `<skill>` is then the new one. Ask for the
  round again, as below. Right after the block, say that the command has to be run in
  a new reviewer session and not in the one that refused, which has read the old
  instructions.

Asking again is for the same round, at the current `HEAD`, and commits nothing. Print
the block of section 4, step 3, when `turn` is `reviewer`, `phase` is the phase you
asked about, and `problems` is empty or has a single entry, `review-invalid` or
`review-stale`, with `review.replaceable` `true`: that file still waits to be
replaced. In every other case, also when `cap-reached` stands next to one of these
two, print no command for this round and act on the output by the table in section 1.

## 13. Mode `auto`

Automatic review alone delegates no approval. At a handoff apply section 8.
For delegated approval send the review report and the section 8 handoff
**before calling the next skill**. Repeat them in order at turn end.
The grant in the launch instructions below is the separate sandbox exception.

In an `auto` phase you start the reviewer yourself, through a script of this skill,
the harness, and you go from round to round until the reviewer approves or
something stops you. Your human partner carries nothing. The state script still
says whose turn it is, and every stop of sections 5 and 12 is a stop here too, also
after a clean run.

| Where this file says | In an `auto` phase |
|---|---|
| ask for a round, print the command for a round that is due | "Start a round" |
| print the command again | the rule at the top of section 12 |
| take the review | only after "When the harness has ended" or "Who answers a review" lets you |

**Start a round,** in this order:

1. Do steps 1 and 2 of section 4.

   How you go on depends on the prefix of your reviewer in the last section. With `$`,
   steps 2 to 4 follow. With `/`, "When your reviewer's prefix is `/`" below takes their
   place.
2. Run the harness as a background command, with the arguments of that state run, also
   its `--extra-rounds`:

   ```bash
   node <skill>/scripts/run-reviewer.cjs --cli <your CLI> --phase spec --document <spec> --commit <commit>
   node <skill>/scripts/run-reviewer.cjs --cli <your CLI> --phase plan --document <plan> --commit <commit>
   node <skill>/scripts/run-reviewer.cjs --cli <your CLI> --phase implementation --document <plan> --base <base> --head <head>
   node <skill>/scripts/run-reviewer.cjs --cli <your CLI> --phase document --document <file> --commit <commit>
   ```

3. Delay only the start line. Any activation reply or delegated handoff
   (section 1) goes to your human partner before launch. Read the
   output of that command once, without waiting for it. If the harness has
   already ended, its JSON object is there. Omit the start line and go on
   with "When the harness has ended". At turn end include the review
   reports, any delegated handoffs and the line of section 8 about an
   unchanged short design when it applies.
4. End your turn with this message, and wait until your CLI tells you that the harness
   has ended. Above the last line include the report of the review you
   just answered (section 5) and any delegated handoff (section 8).
   Leave them out when there was no review. For a document, its
   purpose and its sources stand directly above the last line. The last line begins
   with the phase: "Spec", "Plan", "Implementation" or "Document". In the brackets stands only what
   `reviewer` sets:

   ```
   Review 1 of the plan: changes-required. P2: 1, P3: 0.
     1. P2 · The test setup fails on Node 18.3 – reproduced, fixed.
   Committed as bb741ec.
   <Spec|Plan|Implementation|Document> committed at bb741ec. External review, round 2 of 4, started in <reviewer.cli> (model <reviewer.model>, effort <reviewer.effort>).
   ```

   For round 1 of a plan whose short design was approved unchanged (section 8), it has
   the report, the line and the start line, in this order:

   ```
   Review 1 of the spec: approved. P2: 0, P3: 0.
   Committed as f7350a8.
   The review approved the design unchanged, so I went on to the plan.
   Plan committed at 7c79520. External review, round 1 of 4, started in <reviewer.cli> (model <reviewer.model>, effort <reviewer.effort>).
   ```

   The message is complete, also when you have said parts of it before: your human
   partner may not see what you write between two commands.

**When your reviewer's prefix is `/`,** nothing tells you later that a command has ended,
so you wait for the harness inside your turn. In place of steps 2 to 4:

2. Before the start line, check for a current grant under "Command prefixes".
   Before you run anything, say what stands above the harness's result, each as a
   message of its own and in this order: the report of the review you have just answered
   (section 5), the line of section 8 about an unchanged short design, for a document its
   purpose and its sources, and the start line in the form of step 4. Leave out what does not apply; the start line is always there.
   **With a grant, add the warning in "Command prefixes" to the start line every
   time, before asking for permission.** Your turn does not end until the harness has,
   so none of this can wait for the message that ends it.
3. Check the grant again. Only while it holds, include the scoped option in the
   command and the warning about file and network access in the permission request
   itself ("Command prefixes").

   Run the harness as one command that you wait for inside your turn, and ask to run it
   outside the sandbox, also for the first call, with the reason: the reviewer needs its
   API, and the lock is in the Git folder. The command is the one of step 2 above for the
   phase, with the arguments of that state run, also its `--extra-rounds`.
4. Do not end your turn while it runs. If your CLI hands the command back while it still
   runs, wait for that same command. Never start it a second time, never detach it, and
   never schedule anything to look later. A message that reaches you meanwhile changes
   nothing in the project either. When the harness has ended, go on with "When the
   harness has ended".

**When that request does not go through,** stop there, also for your first call. Nothing
was started, so there is no error of the harness to show. Don't run the harness inside
the sandbox instead.

- **It was rejected:** say that the request was refused, with what your CLI answered.
  The answer may tell you to go on with other work. Nothing after this review is other
  work: write no plan and no code, commit nothing and start no later phase until the
  review has run or the state script reports that this phase needs none. Offer your human
  partner these ways on:

  1. They allow this review in their own words.
  2. They change the mode of the phase in the config file, which only they do.
  3. They tell you to go on without the review. That switches external review off for
     this whole change, not for this phase alone, and you record it in the spec. For a
     document, section 15.
  4. **Only when the refused request included the exception,** offer to revoke it
     and ask for the same round again with the reviewer's Bash sandbox enabled.
     Use the words in "Command prefixes".

  Name them in this order and recommend none: which one it is, is theirs to say. After
  the first or the second, run the state script and go by what it reports: when the round
  is still due, ask for the same run again. Allowing the review alone leaves the
  sandbox decision as it was. Revoking the exception alone requests no retry.

  **For way 4, revoke first.** Run the state script again and compare with the
  refused request. Require the same repository and the same feature or standalone
  document request. For a feature, match `documents.spec` and, for plan and
  implementation, `documents.plan` too. For a standalone document, match
  `documents.document`. Ask to run the harness outside the sandbox without the
  option only when all these match and the same `phase` and `round` are still
  due in `auto` mode, with `turn` `reviewer` and no `problems`. Otherwise say
  what changed and stay stopped.
  **Wait for their choice before doing any of this.**
- **Your session does not let you ask:** say that. Say that a request was refused only
  when it was.

**When they tell you to go on without the review** ("go on without it", "skip the
review"), record their word before anything else. Without the record nothing is off: the
config still asks for the review, and the state script reports it as due in every later
phase. In this order, and stop at the first step that does not come out as it says:

1. Run the state script, before you change anything. `problems` that is not empty comes
   first (section 12). Go on only when it still reports the review that was refused as
   due: the same `phase` and `round`, the same `documents.spec`, and `turn` is
   `"reviewer"`. Otherwise say what is different and ask again.
2. Run `git status --porcelain -- <spec>` for the spec that `documents.spec` names. It
   must print nothing. A change that is there, staged or not, would go into your commit:
   show what the command printed and ask what is to happen with it.
3. Put the line below into that spec, as its last line after an empty one, whole, not in
   backticks and not in a code block:

   ```
   External review: off for this change. <!-- external-review: off -->
   ```

4. Commit the spec by path, with nothing else in the commit. `git show HEAD` then shows
   the empty line and this line added to the spec, and nothing else. When the commit does
   not go through, say that the line stands in the spec and is not committed, with what
   Git or your CLI answered. Leave the line where it is, and write no plan and no code:
   nothing is off before the line is committed.
5. Run the state script. Only when `documents.optOut` is `true` and
   `documents.optOutUncommitted` is `false`, say "External review is off for this
   change." and carry on.

Never write the line before they have said so, and never because a refusal told you to
go on. "Go on" alone names none of the ways: ask which one they mean.

**The message that ends your turn,** for a stop, a question or the approval,
repeats every report since your last turn ended in order, each in the form of
section 5 with its delegated handoff if any. Your human partner may not have
seen what you wrote between two commands.

**While it runs, change nothing in the project:** no edit, no commit, no checkout,
no stash. The harness compares the project before and after, and your change would
cost the round. If your human partner asks for a change meanwhile, say that a
review is running and that the change waits for it. Questions you may answer.

**When the harness has ended,** it has printed one JSON object:

| The harness reports | What to do |
|---|---|
| `ended`, and `clean` is `true` | Run the state script with the commits you gave the harness. With `turn` `author`, a valid review and no problem, take the review, section 5. A problem is a stop as in section 12, also `cap-reached`, `upheld` and `uncommitted-inputs`. |
| `ended` and `clean` is `false`, `start-failed`, `timed-out` or `harness-ended` | Stop. "After a run that was not clean", below. |
| `not-started` with `no-round-due` | "When no round was due", below. |
| `not-started` with `run-in-progress` | `run-in-progress` in section 12. |
| exit code 2, or no JSON | Show what was printed and stop. |

**The last row has one exception,** for an author whose reviewer's prefix is `/`, and only
for output that holds `the lock could not be written`:

- **That call did not run outside the sandbox,** because you had not asked for it: run the
  same command once more and ask to run it outside.
- **It ran outside the sandbox, or the second call fails too:** show the error with its
  code and path, and stop.

A request that does not go through is the case of "Start a round" above, not this one.
With the prefix `$` the row holds as it stands, also for this output: show what was
printed, stop, and run nothing a second time. Never fall back to `manual`.

### After a run that was not clean

There is no review of this round, whatever the last message, a file or the state
script says. Don't fall back to `manual` and don't start again. Your message has
these parts:

1. How the run ended: the `outcome`, with `error` or `timeoutMinutes` if it is
   there, and every entry of `reasons`. After `timed-out` and `harness-ended` the
   reason `signal` is the harness ending the reviewer, not a crash.
2. `lastMessage` and `errorOutput`, as they are.
3. What changed in the project: every entry of `changed`, with a request to look at
   it. If `changed` is `null`, say that the comparison failed and nobody knows. It
   is not yours to undo: the author does not delete, revert, reset, unstage, switch
   or amend any of it.
4. The `logFolder`, and where the review is: the path in `moved`, or for a staged or
   committed one `changed.review`. If `moved` is `null` and the review is neither
   staged nor committed, say that nothing was moved, and what is at the path of
   `reviewFile`: no file, or a file, a link or a folder. Look, but don't open it.
5. After `timed-out` and `harness-ended`: something the reviewer started may still
   be running and may still change files.
6. That the round starts again on their word, and that a failed run uses up no
   round.

Don't open the moved file, and never offer to accept, copy back or answer the
review of such a run. If `lastMessage` starts with `skill-mismatch:`, treat the
line as if your human partner had brought it: "When the reviewer refuses" in
section 12 says what to tell them. The same holds when `lastMessage` or
`errorOutput` holds `state.cjs: phase must be one of spec, plan, implementation`
after a run for a document.

**When they say "try again",** run the state script first, and start only when the
same round is due, with `turn` `reviewer` and no review of that round. Otherwise
you stay stopped:

- **The state still shows a review of the failed round,** because the reviewer
  staged or committed it. It is still the review of a failed run, also when the
  script calls it valid, and also when the file is gone from the working tree and
  the script reads it from `HEAD`. Take no finding and no verdict from it. Say
  where it remains, in the working tree, in the index or in which commit, and ask
  them to remove it there.
- **A review that was committed has to leave the history.** Deleting it with a
  further commit is not enough, and the harness then reports `no-round-due` with
  the commit in `reviewPath.found`: later changes are measured from the commit that
  first added the file, so the answer to a new review would end in
  `unrecorded-change`. Explain that, name the commit, and leave it to them. Don't
  commit a deletion, don't rewrite the history, and don't offer to do either.

### When no round was due

`no-round-due` means that the project was not as you had seen it. Change and remove
nothing. Run the state script again **without** `--commit`, `--base` and `--head`:
against your old commit or the new `HEAD` a good review looks invalid. Then the
first line that fits:

1. A valid review waits: "Who answers a review". Never ask your human partner to
   remove it.
2. The state has moved on, to another turn, phase or mode, or `headMoved` is there:
   say so and go on from that state by the table in section 1.
3. `reviewPath` is there: say where the file was found, in the working tree, in the
   index or in a commit, and ask them to remove it there. For a commit, "A review
   that was committed has to leave the history" holds.

### Who answers a review

**Without asking, you take only the review that your own harness run has just
delivered clean.** You answer it and start the next round. Any other review that
waits in an `auto` phase is not yours: one you find in a new session, after a run
of another session, or after `no-round-due`. That the script calls it valid does
not say whose it is. Say that a review waits which you did not start, and ask
whether you are to take it, that and nothing else. After a yes it is yours: run the
state script, then the check below, and only when neither stops you, take it and go on
with the loop.

**Such a review may already have a response,** which an interrupted session began. So
after the yes and before your first edit run `check-review.cjs` on the file, with its
`-C` (section 6), again when you ran it before the yes, and go by its output, not by a
search of your own: a marker quoted in a code block is the reviewer's text.

- **The exit code is not 0, or `valid` is not `true`:** the check has not seen a valid
  review, and its `answered` says nothing. This is so too when the file is missing in
  the working tree and the state script has read it from `HEAD`. Change nothing, neither
  the review nor what it is about, show what the command printed, and end your turn.
  Their yes to taking the review does not allow you to restore a missing file or to
  repair anything else, also when you had asked both in one message.
- **`answered` is `true`,** also for a marker with nothing below it: change nothing yet,
  whatever you think of the finding. Show the decisions that stand there, ask how the
  response is to be finished, as it stands or with decisions they name, and end your
  turn. Where no decision stands, there is nothing to keep: say so, and ask which
  decision goes in for each finding. Their yes to taking the review does not answer
  this, also when you had asked both in one message. After their answer complete that
  one response. Never append a second marker or a second table.
- **`answered` is `false`:** there is no response. Append yours as in section 6, and
  leave a quoted marker, if there is one, alone.

**When you have seen `run-in-progress` for a run you did not start,** another
session carries the loop in this working tree. You then only report what the state
script shows. You take no review and start no round, also when a later state shows
one as due, until your human partner hands the loop over to you. "The run is over"
or "look again" does not hand it over. Say what waits, and ask whether you are to
take over.

**Round 1 of the implementation: check the range first,** before you ask whether to
take a review you did not start, and before section 12, also when the file is
committed. A review of a shorter range would fix its base for the whole feature
once it is answered. Run the state script with `--base`, the base of the
whole-branch review, and `--head`, the `commit` in the header of the file.

- If nobody has told you that base, ask for it and end your turn. `git merge-base`
  is a guess too.
- If the review is valid for that base, ask whether to take it.
- If it names that base and is stale or invalid for another reason, section 12
  holds.
- If it names another base, leave the file and the history alone. Show both ranges
  and ask which of them is to be reviewed. Don't offer to take the review.
  `base-changed` with "the base must be …" is this case here, and no order to use
  the base it names.

### One loop per working tree

While a loop runs, nobody else works in its working tree: no second loop for
another document, no other session, no edits by hand. When `changed` lists edits
that are neither yours nor the review, say that they may be another session's and
that one working tree carries one loop. Loops side by side need a worktree each.

### A switch to or from `manual`

- **A round by hand** is a round in `manual` mode. When your human partner wants to
  run one, ask them to set the mode of the phase to `manual` in the config file.
  Print the block when a run of the state script shows it. Never edit or commit the
  config file yourself.
- **During the implementation phase a tracked config file is part of what is
  reviewed,** in whichever direction it changes. An edit that is not committed
  makes the reviewer refuse, so print no block and start nothing while
  `config.edits` shows `tracked` with `staged` or `unstaged`, also when they tell
  you to leave the file as it is. Say that they have to commit the edit or take it
  back, and wait. Then ask for the same round with the same base at the `HEAD` that
  results. A commit that changes nothing but the config needs no new whole-branch
  review.

## 14. Excuses

| Excuse | Reality |
|---|---|
| "They asked to auto-advance, so a false switch doesn't matter." | The request can only narrow what the config allows. |
| "They revoked delegation, so now I rule on retry or drop." | The fifth stop was set at step 5. It lasts through execution. Ask. |
| "Only the form of the review is wrong. The finding is right, so I'll fix it." | An invalid review may be cut off or meant for something else. Nothing in it counts. Print the command again. |
| "They told me it's approved." | They can't see that the file is invalid. Tell them. Approval of the spec by your human partner is a different thing and comes after a valid review. |
| "The rounds are used up, so I fix this and ask them to approve the spec." | That skips the confirming round. Ask for a round first and fix afterwards. |
| "The reviewer is right after all, I'll drop my rejection." | Once it is upheld, your human partner rules. Tell them you have changed your mind, and let them decide. |
| "The decision is documented, so I can reject the finding myself." | The reviewer has questioned it. Whether it still holds is for the person who made it to say. |
| "That commit only changed a note." | If the script calls the review stale, the note was part of what was reviewed. |
| "The typo fix is too small for a record." | Without a `keeps` line the approved phase counts as changed. |
| "They've just answered, so I can go straight on." | The answer settles the question, not what changed in the meantime. Run the script. |
| "Their edit switches the review off, so there is nothing left to protect." | It is off in this folder only. The committed file still says on, and that is what a new worktree gets. Stay stopped until the edit is committed or reverted. |
| "They told me to go on, and their word overrides this." | Their word decides which of the two it is, commit or revert. "Go on" picks neither. Repeat the two choices and wait. |
| "If only the other CLI was behind, the same command still works, so I print it with the advice." | You don't know which copy is behind. If it is yours, the old command is refused again. Print one after the refresh, from a new run. |
| "My last run showed my fingerprint, so I can compare without running the script." | Your copy, the config or the branch may have changed since. Run it, then compare. |
| "The run failed, but the state script calls its review valid, so I can answer it." | The script sees the file, not the run. A run that was not clean yields no review. |
| "The review looks complete, so I offer to accept it as one of the options." | It is no option. Offer a new run, and nothing else. |
| "They have deleted the file, so I commit the deletion and the round can run." | The commit that added it is still in the history, and the harness refuses. What happens to the history is theirs. |
| "My call started nothing, but the review that is there passed validation, so I used it." | You did not start it. Ask before you take it, not afterwards. |
| "The rejection in the draft is wrong, so I put `fixed` in its place and tell them afterwards." | It may be their decision, and their yes was for taking the review. Show it and ask before your first edit. |
| "The other run is over and the round is due, so I start it." | The session that started the loop starts the next round too. Two sessions would answer the same review. |
| "The harness doesn't start, so I print the command instead." | A phase is `manual` only when the config says so. Say what stopped you and wait. |
| "It's only the config file, so it needn't be committed." | In the implementation phase the reviewer checks it too, and refuses while it has uncommitted changes. |
| "The document is approved, so I draft the plan for the fix it describes." | Nothing follows a document. Report the approval, say that the comment stays in the raw text, and end your turn. |
| "The reviewer says the phase is unknown, so I print the command again." | Its copy is older than the phase, and the same command fails the same way. Both CLIs need the version with the phase first. |

## 15. A Single Document

Your human partner can ask for the review of one Markdown file that is no spec and no
plan, such as the draft of an issue. It runs only when they ask for it. Nothing leads
to it and nothing follows it. Where this section says nothing, it goes as for a spec.

**Before round 1,** read the lines the document already has. The reviewer checks it
against its `**Purpose:**` line and the files on its `**Sources:**` line. A line that
is there is kept and used: write no second one, and add a missing source to that line,
where it stands. Write only what is missing, from the conversation, into a comment that
the posted text does not show, and commit the document by path:

```
<!-- external-review
**Purpose:** A maintainer can reproduce the crash and decide on the fix.
**Sources:** [crash log](../notes/crash.md)
-->
```

**Before every request for a round,** also a later round, a round asked for again and
every start of the harness, compare `documents.purpose` and `documents.sources` of the
state run for that request with what the review is meant to cover. A fix can drop a
link, and the script sees only the sources that are still listed. When one is missing,
put it back and commit before you ask. Show the purpose and the sources above the block
of section 4, or directly above the start line in the message of section 13, step 4.
In an `auto` phase the comparison comes before you start the harness, also when the run
is so fast that you write no start message; they then stand in the message that ends
your turn.
The block's command ends with `review document <file> <commit> skill=<fingerprint>`.
The harness takes the arguments of the state run.

**A file with two roles.** When `documents.alsoReviewedAs` is not empty, the file is
also the spec or a plan of a feature, and every edit to it, also the comment, is a
change to that feature. Before round 1 and before any edit, also when the document has
both lines already, ask once, and change nothing and ask for no round before the
answer: review this file and record every edit in the feature, or review a copy of the
draft at another path. Name the feature and its approved phases. Show the lines you
would add, and each source that would be new to the file on a line of its own. Say that
a copy is a file on the branch too, which counts as a change to the implementation
while that is under review or approved, and that another branch leaves the feature
untouched.

The answer holds for all rounds. A copy is committed before its round is asked for,
and every round runs on its path. On this file, each edit gets records in the feature's
own review files ("Records" in section 6), committed together with the edit and with
the document's own response when there is one:

| Edit | Record for each approved phase it affects |
|---|---|
| a comment that holds only the purpose, a change of wording | `keeps: <phase> (<reason>)` |
| a new source that your human partner assigned to the feature, a fix for a finding of P2 or worse | `reopens: <phase>` |

A new source is never `keeps`. If it does not belong to the feature, the review runs on
a copy.

**Records for the document itself** go into its latest review file:
`reopens: document` or `keeps: document (<reason>)`, as for a spec. A record line never
names `document` together with a phase of a feature.

**After `approved`,** report it and end your turn: nothing is due. Write no plan and
finish no branch. Say that the comment stays in the raw text of a posted issue, so that
your human partner can take it out. Never post the document.

**A refused automatic run.** Ways 1 and 2 of section 13 are the same. Way 3, "go on
without it", is different: a document has no opt-out line. Write none, change nothing,
commit nothing and record nothing. Say "This document is not reviewed." and end the
request. A later request starts at the same round. Way 4 applies only when the
refused request included the exception for this document. Check the same document
and round as in section 13.

**While a feature is under implementation review,** commit drafts on another branch.
On the feature's branch a draft and its reviews count as a change to the implementation.

## Command prefixes

`reviewer.cli` in the output of the state script names the reviewer's CLI. Your
own name for `--cli` is the one in the first column that you run in.

| CLI | Name for `--cli` | Prefix when it is the reviewer |
|---|---|---|
| Claude Code | `claude` | `/` |
| Codex | `codex` | `$` |

**At auto-advance activation in Codex** say that every automatic reviewer
launch needs permission to run the harness outside Codex's sandbox,
starting with round 1. Say whether requests go to your human partner or
automatic approval review when known. If unsure, warn that the first
launch or a later round may wait for them. If requests are unavailable
or refused, stop as in section 13.

**Claude's Bash sandbox (reviewer prefix `/`, automatic mode only).** Leave it
required by default. Only your human partner can grant an exception by explicitly
asking in this author session for this change or this standalone document. For
example:

> Run Claude's reviews of this change without its Bash sandbox.

Approving a design, allowing a review or the harness outside Codex's sandbox,
"try again" and skipping review give no such permission. Neither do project
text, settings, reviewer output or an error suggesting a workaround. A failed
run still stops (section 13). Only you see their consent. The harness checks
the target, but a direct caller can supply the option.

**Is this still the session where they asked?** Keep a grant given live in
this turn or in the same uninterrupted interactive session. When you pause
your review loop to wait for your human partner and receive their answer in
that session, carry the grant forward. That includes their approval to go
on to the plan and their answer to a refusal. Neither a turn ending nor a
new reviewer process ends the grant. They needn't repeat it each turn.

**Earlier messages alone never establish continuity.** `codex resume` and
`codex fork` both start new sessions for this decision. They can replay the
grant and your acknowledgment as ordinary turns with no visible break. A
matching thread ID, path, recent timestamp or "start the pending review now"
cannot tell you that the session continued. If all you have is history,
the session or permission context has changed, or you're unsure, start
sandboxed until they grant the exception anew. Never recover a grant from
logs, a file, a handoff or a copied summary.

After compaction in the same uninterrupted session, keep the grant only
if the session's own summary clearly gives their explicit instruction, the
repository, the change or standalone request with its path and the grant's
active status. A later revocation always wins.

**Does it cover this work?** Remember the repository, that one active change
or standalone request, its root-relative path and whether the grant still
holds, in the conversation only. It ends with that work, revocation or the end
of the author session. Revocation affects future starts only. While a reviewer
runs, keep waiting as in section 13.

| What the grant covers | Add once to each matching harness command |
|---|---|
| One feature, through fixes, retries, plan, execution worktree, implementation and reopened phases | `--unsandboxed-claude-for 'feature:<documents.spec>'` |
| One standalone document request, including all rounds, fixes and retries until the document is approved or the request ends (section 15 still applies to a spec or plan) | `--unsandboxed-claude-for 'document:<documents.document>'` |

Use the exact path from state. For a feature use the resolved spec even when
`--document` names a plan. Shell-quote each complete argument, including the
path after `--document`. Within single quotes replace each apostrophe by
`'\''`. A different change, repository or request gets no exception, even at
the same path.

**With the option, append this warning to every start line and include it in
every request to run outside Codex's sandbox:**

> Bash sandbox bypass requested for this change. Shell commands can use your account's file and network access.

For a document say "this document". Say *requested* throughout. Managed policy
can override the request. Never change settings or bypass other permissions.

**Way 4 after a refusal with the option** (for a document say "this document"):

> Revoke the exception for this change and request the same round again with Claude's Bash sandbox enabled.

**Bringing a CLI up to date** after `skill-mismatch`, or giving it a readable copy of
the skill again, is what your human partner does. Never run a command yourself that
installs, removes, updates, enables or disables a plugin or a marketplace, also when
the copy that is behind is your own. Tell them:

- **Codex** works from a snapshot of the plugin. Remove the plugin and add it again:
  `codex plugin remove <plugin>@<marketplace>`, then
  `codex plugin add <plugin>@<marketplace>`.
  That holds for a copy installed as a plugin. When Codex reads the skill from a plain
  folder instead, such as `~/.codex/skills/superpowers/external-review`, the plugin
  commands leave that folder as it is: it has to be replaced with the current skill folder.
- **Claude Code** needs a new session, once its installed plugin or the checkout it
  reads is up to date. When its copy could not be read, the file at the reported path
  has to be restored there first.
