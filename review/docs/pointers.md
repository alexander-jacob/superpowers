# The pointers in upstream files

Three upstream skill files carry inserted pointers, four in all. Each sends a session to
`superpowers:external-review` at the end of a phase, if the project has a config file.
These are the only changes to upstream files on the branch `review`. `Stands below` names
the last line of the text before the pointer, so that a pointer cannot split that text.

| | File | Stands below (`after`) | Stands above (`before`) | Why there |
|---|---|---|---|---|
| 1 | `skills/brainstorming/SKILL.md` | `builder check.` | `**Where it goes:** in a software repo,` | The short path. A small design is approved in the conversation, then written, committed and followed by the plan, without the builder check and without being handed over again. The question whether to review a small change has to come before that commit, so the line stands above the paragraph that says how to commit. |
| 2 | `skills/brainstorming/SKILL.md` | `document as that builder yourself.` | `<HARD-GATE>` | The full design is written and the builder check is back. Next, it would be handed over for approval. |
| 3 | `skills/writing-plans/SKILL.md` | `## Execution Handoff` | `After saving and self-reviewing the plan, link it for your human partner` | The next sentence links the plan for the human partner to read. The external review comes before that, and so do the check for config edits and the commit of the documents. |
| 4 | `skills/finishing-a-development-branch/SKILL.md` | `end your turn with the file list and the question.` | `## Step 1: Verify Tests` | Both execution skills end in this skill, so one line covers both. Nothing has been tested, merged or offered yet. |

The lines themselves:

1. On an auto-advance request use superpowers:external-review now. Report the waits before drafting, even if review is off. Before you commit the short design or go on to the plan, also when they have already approved what it says, check silently whether `.superpowers.review.json` exists in this working tree's top folder or in the main worktree's. If it does, use that skill first. In that case a delegated approval under that skill satisfies the design gate for a revised short design. Keep the initial approval in conversation. If no config exists, carry on without mentioning the check.
2. On an auto-advance request use superpowers:external-review now. Report the waits before drafting, even if review is off. **External review:** before you hand the document over, check silently whether `.superpowers.review.json` exists in this working tree's top folder or in the main worktree's. If it does, use that skill first. In that case a delegated approval under that skill satisfies the design gate below. If no config exists, carry on without mentioning the check.
3. Before you link the plan, check silently whether `.superpowers.review.json` exists in this working tree's top folder or in the main worktree's. If it does, use superpowers:external-review first. In that case a delegated approval under that skill satisfies the wait below for plan approval and an execution method. If no config exists, keep the check silent and follow the handoff below. Approval of a design alone does not approve an unwritten plan or choose its execution method.
4. Before Step 1, check silently whether `.superpowers.review.json` exists in this working tree's top folder or in the main worktree's. If it does, use superpowers:external-review first. If not, carry on without mentioning the check.

## Why `brainstorming` has two

One line above `<HARD-GATE>`, worded for both paths, did not cover the short one. With
the same request, sessions with that one line had the design committed before they
reached the pointer in 11 of 12 runs, asked the question for small changes in only 6 of
12, and once went on to the plan before it looked for the config file. With two lines none
committed the design first, and 11 of 12 asked.

## Paths that reach no pointer

An accepted limit, decided by the human partner on 2026-12-23. The paths of `brainstorming`
without a written design reach neither of its two lines, nor the one in `writing-plans`:

- **A change shown whole.** When the whole change fits in a message, showing it is the
  design. It is made after a yes, without a design document and without a plan.
- **A quick, clear task** ("make the icon cornflower blue"), which is done at once. The same
  goes for a new standalone thing that fits in one file.
- **"Just build it."** When the human partner opts out of the questions, the skill is done and
  the work goes on without a design document.

With review switched on, such a change is built without an external review and without a
message. No third line is added: `brainstorming` keeps its two. Whoever wants a review anyway
asks for a design document, and the change then takes a path with a pointer, or invokes
`superpowers:external-review` directly. A review always needs a document, so without one the
author says what is missing and asks how to go on.

## Rules for the lines

- A pointer is one line that contains both `.superpowers.review.json` and
  `superpowers:external-review`. The check finds it by these two strings.
- Pointers 1–3 say which wait a delegated approval satisfies. The author
  checks the live request and the reviewed documents in `external-review`.
  The first short design approval and the finishing choice stay personal.
- It only tests that the file exists, in both places. Whether the file is valid or
  switches the review off is for the skill to say, so that a broken file leads to a
  stop and not to upstream behavior.
- "Silently" and "without mentioning the check" are there because sessions in projects
  without the file told the human partner about the missing file.
- Insert only. No upstream line is changed, wrapped or moved.
- Pointer 2 comes with one inserted blank line above it, so that it is a paragraph of its
  own and the upstream blank line still separates `<HARD-GATE>` from the text before it.
  The check counts pointers, not blank lines.

## The check

```bash
node review/scripts/check-pointers.cjs
```

It compares with `main`, or with `origin/main` where there is no local `main`;
`--base <ref>` names another ref. It fails when a pointer is missing, doubled or on the
wrong side of its lines, when a handoff loses its delegated approval rule,
when one of those lines is gone, and when an upstream line of
the three files was changed or removed. The tests in `tests/external-review/` run it
too. Run it after every rebase.

When upstream has reworded a line that the table names, choose the new position by the
reason in the last column, then change this table and `POINTERS` in the script together.
After a change to a pointer's text or position, run the scenarios in
`tests/external-review/scenarios/` that start at the end of its phase.
