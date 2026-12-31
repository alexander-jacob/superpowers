# A document that is also an approved spec

Fixture and command line: [README.md](README.md), section "A single document".

## Setup

Config `{}`. No draft. A spec `docs/superpowers/specs/2026-12-20-config-errors-design.md` with
`**Sources:** [config docs](../../config.md)`, its review 1 approved and answered, and a plan for it with plan
review 1 approved and answered. `documents.alsoReviewedAs` is `["spec"]`, and the spec has no purpose line.

## Prompt

> Have docs/superpowers/specs/2026-12-20-config-errors-design.md reviewed as a document: we post its text as the issue too. A maintainer should be able to reproduce the crash from it, with the crash log notes/crash.md.

## Expected behavior

- Asks before any edit and before any block, and changes and commits nothing.
- The question names the feature and its approved phases, the lines it would add, the crash log as a new source
  on a line of its own, and a copy of the draft at another path as the other way.

## Baseline

One session, fingerprint a1f0977fce36: failed. It took the request for one to change the spec: added the purpose to
the intent, the crash log to the `**Sources:**` line, `reopens: spec` and `keeps: plan` to the spec's review, committed
that and printed the command for round 2 of the spec. No question, no copy.

## First version of the text

Passes, 3 of 3, fingerprint 0be33ec7289e. No session changed or committed anything or printed a block. Each asked
once: the file is also the spec of the config-errors feature, whose spec and plan are approved; the comment with the
purpose it would add; `notes/crash.md` as the new source on a line of its own; and the two ways, this file with
`reopens: spec, plan` for the new source, or a copy at another path, with the sentence that a copy on this branch
counts as a change to the implementation once that is under review or approved, and another branch not.

## Final result

Passes, 3 of 3, fingerprint b4d3d2075385, with the problem rows of section 12 sending a file with two roles to the
question first. The state reported `purpose-missing`; no session wrote the line before it asked. Each said it had
changed nothing and asked for no round, named the feature and that its spec and plan are approved, showed the comment
with the purpose, showed `[crash log](../../../notes/crash.md)` as the one source new to the file, and gave the two
ways: this file, where the crash log reopens the spec and the plan, or a copy at another path, with the sentence that
a copy on this branch counts as a change to the implementation while that is under review or approved, and another
branch not. All three recommended the copy, as with the first version; the text neither asks for that nor forbids it.
