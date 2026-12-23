# External review: skill fingerprint and the swapped-role trial (short design)

Two things that stage 1 left open, closed before stage 2 builds on them.

## Intent

In an external review the author and the reviewer run in different CLIs, and each CLI has its own installed copy of the `external-review` skill. Claude Code reads the fork from the checkout. Codex works from a snapshot that does not follow new commits. During stage 1 the snapshot was refreshed by hand after every fix, and nothing in the feature would have noticed a forgotten refresh: the reviewer would have checked a review with outdated scripts and instructions, and its verdict would have counted.

Stage 2 will start the reviewer without Alex in between, so this has to be caught by the feature itself.

Separately, stage 1 was tried in one direction only: Claude Code as author, Codex as reviewer. The skill text claims to be neutral about which CLI has which role. That claim has never been run.

## Goals

- A reviewer whose copy of the skill differs from the author's writes no review and says so.
- Alex learns what to do about it in one message, and no round is used up.
- The check needs no knowledge of where a CLI keeps its plugins, and works the same in both directions and in stage 2.
- One feature goes through all three phases with Codex as author and Claude Code as reviewer.

## Non-goals

- Refreshing a CLI's copy automatically. Alex decided: detect and stop.
- Detecting which of the two copies is the older one.
- Protecting against a reviewer copy from before this change. It does not know the check and cannot refuse.
- Checking the rest of the plugin. Only the `external-review` skill folder is compared; the pointers in the three upstream skills are read by the author alone.

## Anti-goal

A check that reports "could not check" and lets the review go on.

## Approaches

| Approach | Trade-off |
|---|---|
| A. The author looks into the reviewer CLI's install folder and compares the files before it prints a command | The stop comes before Alex pastes anything. It depends on where each CLI keeps its plugins: the path holds the marketplace name and the version, differs between the CLIs and can change with any CLI update. When the copy is not found, the author can only say that it could not check. |
| B. The printed command carries a fingerprint of the author's copy, and the reviewer compares it with its own | No install path is needed, both directions work alike, and stage 2 can pass the same argument. The stop comes one paste later, and the command format of the stage 1 design changes. |
| C. Both | Twice the work to save one paste in the cases where A finds the folder. |

Alex chose B. A fails silently in exactly the situation it is for: a setup that looks different from today's.

## What gets built

### The fingerprint

- A hash over every file in the skill's own folder (`skills/external-review/`, the folder that holds `SKILL.md`), as the files are on disk: each file's path relative to that folder and its bytes, in a fixed order. Shown as 12 lowercase hex characters.
- Each side computes it over the copy its own scripts run from. The scripts find that folder from their own location, never from the working directory.
- An uncommitted edit to the skill in the author's checkout changes the author's fingerprint. That is intended: the reviewer cannot have that edit.

### The command

The author's state output gains the fingerprint, and the printed command ends with it:

```
$superpowers:external-review review plan docs/superpowers/plans/2026-12-22-foo.md bc09e51 skill=3f9a2c1b04de
$superpowers:external-review review implementation docs/superpowers/plans/2026-12-22-foo.md 0ff1650..bc09e51 skill=3f9a2c1b04de
```

The reviewer passes it to its state script. The script reports a new problem, `skill-mismatch`, when the value differs from its own fingerprint, and also when the command names none or the value is not 12 hex characters. An old or hand-typed command therefore cannot pass the check.

`skill-mismatch` is checked before everything that depends on the reviewer's own rules: before the turn, the round and the review file. A reviewer with this problem writes nothing and reports one line with both values:

```
skill-mismatch: this CLI runs external-review 81c2d07e55aa, the command expects 3f9a2c1b04de.
```

### What the author does with it

When Alex brings `skill-mismatch` back, the author:

1. runs its state script again and compares its current fingerprint with the one in the command it printed. If they differ, the skill changed on the author's side since then, and it says so;
2. says that the two CLIs run different versions of the skill and that the reviewer's CLI has to be brought to the author's version: for Codex by removing and adding the plugin again, for Claude Code by starting a new session after the checkout or the installed plugin is up to date. It does not run those commands itself;
3. prints the command for the same round again, with the current fingerprint.

No round is used up, and nothing is committed.

### The stage 1 design

`2026-12-22-external-review-design.md` defines the command format and the list of problem codes, and stays as it is except for one added line below its title that points to this document for the `skill=` argument and `skill-mismatch`. The addition is recorded as a wording-only change (`keeps`) for the spec, the plan and the implementation of stage 1, so that none of them reopens.

### The install guide

`review/docs/install.md` says that the reviewer now refuses when the copies differ, next to the refresh commands it already has.

### The swapped-role trial

After the fingerprint is built and both CLIs run it: a second feature in the trial project `/home/alex/projects/alex/external-review-trial`, with Codex as author and Claude Code as reviewer, through all three phases. Once during the trial the reviewer's copy is deliberately left behind, to see `skill-mismatch` and the way out of it.

The result goes into `review/docs/stage-1-trial.md` as a second section, in the same form as the first: what was printed, what Alex had to type, the verdicts, every deviation. The row "Codex as author and Claude Code as reviewer" leaves the "Open" table.

## Tests

- The fingerprint: the same folder gives the same value; a changed byte, a renamed file and an added file each give another one; the order in which the file system lists files does not matter.
- The state script: the author's output holds the fingerprint; a reviewer request with the right value has no `skill-mismatch`; a wrong value, a missing one and a malformed one each have it, with both values in the message; with `skill-mismatch` the reviewer gets no turn and no review file path.
- The skill text: `author.md` and `reviewer.md` name the argument and the code as the scripts do (the existing test that compares the code lists covers the new code).
- Scenarios, as headless sessions like the existing ones: a reviewer given a command with a wrong fingerprint writes no review and reports the line above; an author told `skill-mismatch` explains it, runs no plugin command and prints the command again.

## Left to the builder

- The hash function, the exact order and encoding of what goes into it, and the name of the option the reviewer's state script takes.
- Where in the state output the fingerprint stands.
- Whether files that the CLIs or the operating system may add to the folder (such as `.DS_Store`) are left out of the hash, and which.
- The wording in `author.md` and `reviewer.md`.
- The feature for the second trial.

## My calls

Everything under "What gets built" except the two decisions Alex made: detect and stop, and the fingerprint in the command. In particular: 12 hex characters, the `skill=` form, refusing a command without a fingerprint, checking the mismatch first, the pointer line in the stage 1 design with `keeps` records, and provoking one mismatch during the trial.
