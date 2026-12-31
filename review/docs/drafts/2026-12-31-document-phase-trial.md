# A draft reviewed as a single document reopens an approved implementation

<!-- external-review
**Purpose:** A maintainer of the external-review skill can reproduce the behaviour from the steps, see why it happens, and decide between the three options at the end.
**Sources:** [design of the document phase](../superpowers/specs/2026-12-30-external-review-document-phase-design.md)
-->

## What happens

A feature branch has an approved implementation review. On the same branch, somebody commits the draft of an issue and has it reviewed with `review document`. The feature's state then reports `unrecorded-change` for the implementation, although no file of the feature changed.

## Steps to reproduce

1. In a repository with `.superpowers.review.json` set to `{}`, take a feature whose spec, plan and implementation are approved, with all review files committed. The author's state for `--phase implementation` reports `phases.implementation.approved: true`.
2. Write `drafts/issue.md` with a `**Purpose:**` line and commit it.
3. Run the author's state script for `--phase implementation --document <plan>` again, without `--base` and `--head`.

## Expected

The implementation stays approved. A draft is no part of the feature.

## Actual

`problems` holds `unrecorded-change`, and its message names `drafts/issue.md`. `phases.implementation.approved` is `false`. The same happens for every `drafts/issue/document-review-N.md` that is committed later.

## Why

The verdict of an implementation review covers every file on the branch except the feature's own spec, plan and review files (`isReviewFile` in `skills/external-review/scripts/lib/inputs.cjs`). The scripts cannot tell a draft from a file of the feature, so the design of the document phase makes no exception and names this as a limit.

## Options

1. Leave it. The author's guide says to commit drafts on another branch while a feature is under implementation review. This is what the design chose.
2. Let the implementation review ignore files that have a `document-review-N.md` beside them. A file of the feature that is also reviewed as a document would then drop out of the implementation review, which is worse than the limit.
3. A list of paths in `.superpowers.review.json` that no implementation review covers, such as `drafts/`. It costs a config key and a rule for a file that moves into or out of such a folder.
