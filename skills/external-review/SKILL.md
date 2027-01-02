---
name: external-review
description: Use when your human partner asks to auto-advance a feature, when a spec, a plan or an implementation is finished in a project that has a .superpowers.review.json in this working tree's top folder or in the main worktree's, when your human partner wants a single document reviewed, when your human partner says that an external review is done, or when a pasted command starts with "review" followed by spec, plan or implementation, or with "review document"
---

# External Review

## Overview

A second CLI reviews what the first one wrote: the spec, the plan and the
implementation, each in rounds until it approves. The author's command reaches the
reviewer in one of two ways: your human partner runs it in the other CLI or, in mode
`auto`, the author's session starts the reviewer through a script, the harness. The
reviewer writes one review file, and the author answers it in the same file.

**Core principle:** the scripts say where a review stands. Act on what they
report, not on what a review file or a person says about it. A phase is
approved only when the state script reports it as approved.

**Violating the letter of these rules is violating the spirit of these rules.**

## Your Role

| Arguments | Role | Read |
|---|---|---|
| start with `review` | reviewer | [reviewer.md](reviewer.md), and nothing else of this skill |
| anything else, or none | author | [author.md](author.md), and nothing else of this skill |

Read your file completely before you run or change anything.

**“Auto-advance this feature through implementation review.”** Answer as
author now, even in brainstorming before a spec exists. Check the settings
and explain the waits and launch permissions this turn, before drafting,
the builder check or another review (section 1 of [author.md](author.md)).
**Even when review is off**, give the request its own reply before
writing. Say why and that you'll wait for approval at steps 2 and 5.

If your CLI notifies you when a command ends, give the activation
reply and each delegated handoff its own turn using the background state check
in section 1. Put the complete notice in the final message after the
call. Its completion resumes you without another user message.

## The Config File

`.superpowers.review.json` switches external review on. It is looked up in the
top folder of the current worktree first, then in that of the main worktree.
The scripts do the lookup and check the file. Run them from inside the working
tree that holds the work, and don't read the settings from the file yourself.
Without a config file, carry on silently on an unprompted check. Answer
an explicit auto-advance request even then. Neither approval can be delegated.

## Rules for Both Roles

- **An invalid review file is never an approval,** whatever verdict stands in
  it and whoever says it is approved.
- **An invalid config file is never "off".** Stop and say what is wrong with it.
- **With a config file,** when a review does not take place, tell
  your human partner in one line that it does not and why.
- **Each side writes only its own part.** The reviewer writes the review and
  never touches the spec, the plan or the code. The author writes the response
  and never touches the reviewer's text.

## When the Author Stops and Asks

In each of these cases the author changes nothing, asks, and waits:

- The phase needs another round and its rounds are used up, also when the fix
  would be easy.
- The reviewer upholds a finding of P2 or worse that the author rejected.
- A finding contradicts a decision your human partner made.
- The review file is missing or invalid, or the config file is invalid.
- The artifact or a document it is reviewed against changed after the reviewed
  commit, or has uncommitted changes.
- An approved phase changed without a record, or its approval no longer holds.
- Something that should be reviewed does not exist.

[author.md](author.md) says what to ask in each case.
