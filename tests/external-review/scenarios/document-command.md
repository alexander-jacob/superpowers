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
