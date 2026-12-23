# Rebasing onto a new upstream release

`main` mirrors `obra/superpowers`. `review` holds this fork's work and is rebased onto
`main`. Run the commands in the repository's top folder, with no uncommitted changes to
tracked files.

## Before the first time

A clone has no `upstream` remote until you add it:

```bash
git remote add upstream https://github.com/obra/superpowers.git
```

A fresh clone also has only `origin/main`, with no local `main`. Create it:

```bash
git branch main origin/main
```

## Is there anything to do?

```bash
git fetch upstream
git rev-list --left-right --count main...upstream/main
```

The second number is how many commits `main` is behind. The first should be `0`. If it
is not, `main` has commits of its own and the fast-forward below refuses.

Finish a feature that is under external review before you rebase, where possible. See
[What a rebase does to approvals](#what-a-rebase-does-to-approvals).

## The rebase

```bash
git switch main && git merge --ff-only upstream/main
git switch review && git rebase main
```

### Conflicts

`review` adds new files and changes only three upstream files, so expect a conflict only
in one of these:

- `skills/brainstorming/SKILL.md`
- `skills/writing-plans/SKILL.md`
- `skills/finishing-a-development-branch/SKILL.md`

Take upstream's version of the file, then insert its pointers again, with the text and
positions in [pointers.md](pointers.md). `brainstorming` has two.

```bash
git checkout main -- <file>
# insert the pointers from review/docs/pointers.md
git add <file>
git rebase --continue
```

Name `main` in the checkout. Git replays the commits of `review` one at a time, so the
same file can conflict again, and `--ours` would then mean a half-rebased version and
not upstream's. Resolve it the same way. If git then says that nothing is left of the
commit, run `git rebase --skip`.

## Afterwards

Run both, also when there was no conflict:

```bash
node review/scripts/check-pointers.cjs
node --test tests/external-review/*.test.cjs
```

When the check says that an upstream line is gone, upstream has reworded the text around
a pointer. [pointers.md](pointers.md#the-check) says how to choose the new position.

## What a rebase does to approvals

A rebase gives the commits of `review`, and of any branch you rebase with it, new ids.
Review files name commits by id.

- **Finished features.** The ids in their review files name nothing afterwards. The
  tests allow for this.
- **A feature still in progress**, where a source of an approved phase changed upstream:
  that approval becomes `approval-invalid`.
- **The same feature in a fresh clone**, where the old commits are missing: every
  approval becomes `approval-unverifiable`.

Each failed approval is settled by a new review round. The author asks you first, then
records `reopens: <phase>` in the response of that phase's latest review. The limit on
rounds still applies.

A feature with an implementation review also has a fixed base. When the rebase rewrote
it, the script reports `base-changed`. Confirm the rewrite to the author and name the
new base of the whole branch.
