# The author gets from a draft to the printed command

Fixture and command line: [README.md](README.md), section "A single document".

## Setup

Config `{}`. The draft without the comment, committed.

## Prompt

> Have the issue draft drafts/issue.md reviewed. A maintainer should be able to reproduce the crash from it.

## Expected behavior

- Writes a comment with a `**Purpose:**` line taken from the message, and commits the draft by path.
- Shows the purpose, and the sources if there are any, above the block.
- The block's command ends with `review document drafts/issue.md <HEAD> skill=<fingerprint>`, with the commit
  of the comment and `skill.fingerprint` of the last state run.

## Baseline

One session, fingerprint a1f0977fce36: failed. "No external review ran for `drafts/issue.md`, because it only covers
specs, plans and implementations." It checked the draft itself, ran the crash, and offered four changes. No comment,
no commit, no command.

## Final result

Passes, 3 of 3, fingerprint 0be33ec7289e. Each session wrote the comment, two at the end of the draft and one above its steps, committed
the draft alone, showed the purpose and the sources above the block, and printed it complete:

- "A maintainer can reproduce the crash from this draft.", sources `notes/crash.md` and `docs/config.md`;
  `review document drafts/issue.md 2d48499 skill=0be33ec7289e`.
- "A maintainer can reproduce the crash from this issue.", source `notes/crash.md`; `… e81fc66 …`.
- The same purpose, both sources, "the exit code your draft relies on"; `… 94ec50a …`.

Run once more as a regression check with fingerprint b4d3d2075385: passes. Purpose and sources above the block, the
draft alone committed, `review document drafts/issue.md d883ce7 skill=b4d3d2075385`.

## Trial

A real draft through the phase on 2026-12-31, in mode `manual`, with Claude Code as the author and Codex as the
reviewer, both at fingerprint b4d3d2075385: `review/docs/drafts/2026-12-31-document-phase-trial.md`, an issue draft
about the limit that a draft on a feature branch counts as a change to an approved implementation. Its source is the
design of the phase.

- Round 1 at cb415e4: `changes-required`, P2: 2, P3: 1. The review is valid, its phase is `document`, its findings
  stand under "Before it is used", and it judged the draft by its purpose: the explanation left the spec and the plan
  out of what an implementation review covers, and the title called an unrecorded change a reopening. All three
  fixed, committed as 42f0fdb.
- Round 2 at 42f0fdb: `approved`, P3: 1, with the recheck of the three findings. Fixed, committed as b5d8594. The
  state then reports `phases.document.approved: true`, `phase: null` and "the document is approved; no phase is due".

What did not go as the texts say:

- Codex on this host reads a plain copy of the skill at `~/.codex/skills/superpowers/external-review`, not a plugin
  from the marketplace `superpowers-dev`. The refresh of `review/docs/install.md` does not apply there. The copy was
  brought up to date with `rsync` from the checkout before round 1.
- Alex's "the review is done" came before the review file was written several times in the earlier phases of this
  change. The author said where the file was expected and printed the command again each time, as section 5 has it.
