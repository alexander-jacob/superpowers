# Committing an issue draft after implementation approval triggers `unrecorded-change`

<!-- external-review
**Purpose:** A maintainer of the external-review skill can reproduce the behaviour from the steps, see why it happens, and decide between the three options at the end.
**Sources:** [design of the document phase](../superpowers/specs/2026-12-30-external-review-document-phase-design.md)
-->

## What happens

A feature branch has an approved implementation review. On the same branch, somebody commits the draft of an issue, to have it reviewed with `review document`. From that commit on, before any review of the draft exists, the feature's state reports `unrecorded-change` for the implementation, although no file of the feature changed.

## Steps to reproduce

1. In a repository with `.superpowers.review.json` set to `{}`, take a feature whose spec, plan and implementation are approved, with all review files committed. The author's state for `--phase implementation` reports `phases.implementation.approved: true`.
2. Write `drafts/issue.md` with a `**Purpose:**` line and commit it.
3. Run the author's state script for `--phase implementation --document <plan>` again, without `--base` and `--head`.

## Expected

The implementation stays approved. A draft is no part of the feature.

## Actual

`problems` holds `unrecorded-change`, and its message names `drafts/issue.md`. `phases.implementation.approved` is `false` and `phases.implementation.reopened` is `false`: the approval no longer holds, and nothing records why. Every `drafts/issue/document-review-N.md` that is committed later adds its path to the message. While the draft stays on the feature branch, the problem clears when `reopens: implementation` is committed in the response of the feature's latest implementation review; `reopened` is then `true`, and the approval needs a new round. When the draft's commit is taken off the branch again, as for option 1, the approved tree is back and the implementation is approved without another round.

## Why

The implementation check counts every changed path on the branch except the feature's own spec, plan and implementation review files (`isReviewFile` in `skills/external-review/scripts/lib/inputs.cjs`). The spec and the plan themselves count, and so do the draft and its document reviews. The scripts cannot tell a draft from a file of the feature, so the design of the document phase makes no exception and names this as a limit.

## Options

1. Leave it. The author's guide says to commit drafts on another branch while a feature is under implementation review. This is what the design chose.
2. Let the implementation check ignore a file that has a `document-review-N.md` in its review folder, and those review files too. The exemption could only start with the first review file: at step 3 there is none yet, so the commit of the draft itself would still trigger the problem. And a spec or a plan of the feature that is also reviewed as a document would drop out of the implementation check, which is worse than the limit.
3. A list of paths in `.superpowers.review.json` that no implementation review covers, such as `drafts/`. It costs a config key and a rule for a file that moves into or out of such a folder.
