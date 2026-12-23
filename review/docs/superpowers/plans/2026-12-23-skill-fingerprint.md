# Skill Fingerprint and Swapped-Role Trial Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A reviewer whose copy of the `external-review` skill differs from the author's writes no review and says so, the author leads Alex out of it whichever CLI holds the stale copy, and one feature runs through all three phases with Codex as author.

**Architecture:** A new module hashes the skill's own folder. The state script puts that fingerprint into every output and, for the reviewer, compares it with a new `--skill` option before anything else. The command the author prints ends with `skill=<fingerprint>`; `reviewer.md` passes it on, `author.md` handles the refusal. The trial comes last and needs Alex.

**Tech Stack:** Node 20, CommonJS (`.cjs`), `node:crypto`, `node:test`. No dependencies.

**Spec:** [`review/docs/superpowers/specs/2026-12-23-skill-fingerprint-design.md`](../specs/2026-12-23-skill-fingerprint-design.md)

## Global Constraints

- Scripts and tests are `.cjs` (the repository's `package.json` has `"type": "module"`). Zero dependencies.
- Tests run with `node --test tests/external-review/*.test.cjs` from the repository's top folder. All 312 existing tests stay green.
- The fingerprint is shown as 12 lowercase hex characters, and the argument in the command has the form `skill=<fingerprint>`.
- The problem code is `skill-mismatch`. Its message has exactly one of these three forms, with the reviewer's own fingerprint first:
  - `this CLI runs external-review 81c2d07e55aa, the command expects 3f9a2c1b04de.`
  - `this CLI runs external-review 81c2d07e55aa, the command names no fingerprint.`
  - `this CLI runs external-review 81c2d07e55aa, the command names "3f9a2c", which is not a fingerprint.`
- The scripts find the skill folder from their own location, never from the working directory or the project.
- No "could not check": when the fingerprint cannot be computed, the script fails with exit code 2 and no JSON.
- Neither role runs a command that installs, removes, updates, enables or disables a plugin or marketplace. The skill text names such commands as what the human partner does.
- Upstream skill files (`skills/brainstorming/SKILL.md`, `skills/writing-plans/SKILL.md`, `skills/finishing-a-development-branch/SKILL.md`) are not touched. `node review/scripts/check-pointers.cjs` still prints 4 pointers in place.
- `skills/external-review/SKILL.md` stays under 20,000 bytes (`tests/skill-size/test-skill-size.sh`).
- Skill text is written with `superpowers:writing-skills`. Where that skill asks for test sessions with subagents, run headless sessions as `tests/external-review/scenarios/README.md` describes instead.
- Every change to a file in `skills/external-review/` changes the fingerprint, and Codex's installed copy then differs from the checkout. Before a command for an external review of this feature is printed, Codex's copy has to equal the checkout (`diff -rq skills/external-review ~/.codex/plugins/cache/superpowers-dev/superpowers/7.1.0/skills/external-review`). The refresh (`codex plugin remove superpowers@superpowers-dev`, then `codex plugin add superpowers@superpowers-dev`) changes Alex's Codex setup: ask him before running it.
- Nothing is pushed.

## Review Focus

Inputs the spec implies and no test in it names, most likely first. Each has its test in the task named.

1. A checkout with other line endings (`core.autocrlf`) has other bytes in the same files: the fingerprints differ and the reviewer refuses. That is correct by the spec ("as the files are on disk"), and has to be said where Alex looks for the cause. Test in Task 1 (a `\r\n` copy gives another value), note in Task 3 (`install.md`).
2. A value in capitals or with spaces around it, as a paste can produce (`skill=3F9A2C1B04DE`): it is not a fingerprint and gets the third message, with the value as given. Test in Task 1.
3. Files the operating system adds to the folder (`.DS_Store`, `Thumbs.db`, `desktop.ini`) must not change the fingerprint; any other added file must. Test in Task 1.
4. A reviewer command with a wrong fingerprint in a project without a config file, or with the review switched off: still `skill-mismatch`, not "external review is not on here". Test in Task 1.
5. A file in the skill folder that cannot be read, or a symbolic link that leads nowhere: exit code 2 with the path in the message, no fingerprint, no JSON. Test in Task 1.

## File Structure

| File | Responsibility |
|---|---|
| `skills/external-review/scripts/lib/fingerprint.cjs` (new) | Hash of a skill folder; where the running copy's folder is |
| `skills/external-review/scripts/lib/state.cjs` | `skill` in the output; the reviewer's check before everything else |
| `skills/external-review/scripts/state.cjs` | The `--skill` option |
| `skills/external-review/reviewer.md`, `author.md` | The argument, the refusal, the way out, rereading after a change of the own copy |
| `tests/external-review/fingerprint.test.cjs` (new) | The hash; two installed copies run through the CLI |
| `tests/external-review/state-turns.test.cjs`, `state-checks.test.cjs` | The check in the state; existing reviewer requests carry the fingerprint |
| `tests/external-review/skill-files.test.cjs` | The text names the argument and the option as the scripts do |
| `tests/external-review/scenarios/` | Eight new scenario files, updated prompts in the existing ones |
| `review/docs/superpowers/specs/2026-12-22-external-review-design.md` | One pointer line |
| `review/docs/install.md`, `review/docs/stage-1-trial.md` | The refusal next to the refresh; the second trial |

---

### Task 1: The fingerprint and the check in the state script

**Files:**
- Create: `skills/external-review/scripts/lib/fingerprint.cjs`
- Create: `tests/external-review/fingerprint.test.cjs`
- Modify: `skills/external-review/scripts/lib/state.cjs`, `skills/external-review/scripts/state.cjs`
- Modify: `tests/external-review/state-turns.test.cjs`, `tests/external-review/state-checks.test.cjs`, `tests/external-review/helpers/repo.cjs`

**Interfaces:**
- Consumes: `computeState(cwd, request)` and `RequestError` from `lib/state.cjs`; `makeRepo`, `reviewText` from `tests/external-review/helpers/repo.cjs`.
- Produces:
  - `fingerprint(dir: string) -> string` (12 lowercase hex characters; throws an `Error` naming the path when a file cannot be read) and `SKILL_DIR: string` (absolute path of the folder two levels above `lib/`, the one that holds `SKILL.md`), both exported by `lib/fingerprint.cjs`.
  - State output: a new top-level key `skill: { fingerprint: string }`, first in the object, present in every output of both roles.
  - `request.skill?: string` in `computeState`, set by the CLI option `--skill <value>`.
  - Problem `{ code: 'skill-mismatch', message }` with the three messages of Global Constraints.
  - `ownSkill: string` exported by `tests/external-review/helpers/repo.cjs`: `fingerprint(SKILL_DIR)` of the checkout under test.

**Decisions:**
- The hash is SHA-256, cut to its first 12 hex characters. Input, for every regular file below `dir` at any depth, sorted by its relative path with `/` as separator and compared by code unit (not by locale): the path as UTF-8, one `0x00` byte, the file's length in bytes as a decimal string, one `0x00` byte, the bytes. Symbolic links are followed. Files named `.DS_Store`, `Thumbs.db` or `desktop.ini` are left out at any depth. Empty folders do not count.
- The check applies to the role `reviewer` only and comes first in `computeState`, before the config is read. With `skill-mismatch` the function returns at once: `turn` is `'none'`, `phase`, `round` and `reviewFile` are `null`, `config` is `null`, and `problems` holds only this entry.
- A reviewer request without `skill` gets the second message. A value that is not exactly 12 characters of `0-9a-f` gets the third, with the value as given between the quotes.
- `--skill` with the role `author` is a `RequestError` ("--skill is only for the reviewer"), so that a mixed-up call does not pass unnoticed.

- [ ] **Step 1: Write the failing tests for the hash** in `tests/external-review/fingerprint.test.cjs`. Each builds folders under the system's temporary folder.

| Test | Assertion |
|---|---|
| same content twice | two folders with the same three files (one of them in `scripts/lib/`) give the same value, which matches `/^[0-9a-f]{12}$/` |
| a changed byte | another value |
| a renamed file | another value |
| an added file | another value |
| a file moved into a subfolder | another value |
| order of creation | files created in reverse order give the same value |
| path and content cannot be confused | `{ 'a': 'bc' }` and `{ 'ab': 'c' }` give different values |
| system files | adding `.DS_Store`, `scripts/Thumbs.db` and `desktop.ini` does not change the value |
| line endings | the same files with `\r\n` give another value |
| a link that leads nowhere | `assert.throws`, the message contains the link's relative path |
| `SKILL_DIR` | `fs.existsSync(path.join(SKILL_DIR, 'SKILL.md'))` and `path.isAbsolute(SKILL_DIR)` |

- [ ] **Step 2: Run them.** `node --test tests/external-review/fingerprint.test.cjs` — expected: FAIL, the module does not exist.

- [ ] **Step 3: Implement `lib/fingerprint.cjs`** as decided above.

- [ ] **Step 4: Run them.** Expected: PASS.

- [ ] **Step 5: Give the existing tests the fingerprint.** Export `ownSkill` from `helpers/repo.cjs`. In `state-turns.test.cjs` and `state-checks.test.cjs`, every request with `role: 'reviewer'` gets `skill: ownSkill`: through the `ask` helper of each file where the request goes through it, and at the direct calls otherwise (14 places, find them with `grep -n "role: 'reviewer'\|'--role', 'reviewer'"`). CLI calls get `'--skill', ownSkill`. No assertion of an existing test changes.

- [ ] **Step 6: Write the failing tests for the state** in `state-turns.test.cjs`, in a block "skill fingerprint". The fixture is a spec committed in a project with `{}` as its config, where the reviewer has the turn for round 1.

| Test | Request | Assertion |
|---|---|---|
| in every output | author; reviewer with `ownSkill` | `state.skill.fingerprint === ownSkill` for both; `Object.keys(state)[0] === 'skill'` |
| the right value | reviewer, `skill: ownSkill` | `problems` is `[]`, `turn` is `'reviewer'`, `reviewFile` is a path |
| a wrong value | reviewer, `skill: '000000000000'` | `problems` is exactly one entry, code `skill-mismatch`, message `` `this CLI runs external-review ${ownSkill}, the command expects 000000000000.` ``; `turn` is `'none'`; `phase`, `round`, `reviewFile` are `null` |
| no value | reviewer without `skill` | the second message; same state |
| malformed values | `'3f9a2c'`, `ownSkill.toUpperCase()`, `` ` ${ownSkill}` ``, `'skill=' + ownSkill`, `''` | each the third message with the value as given in quotes; same state |
| before the config | reviewer with a wrong value, in a project whose config is invalid, in one without a config, and in one with `"enabled": false` | each time only `skill-mismatch` |
| before the review file | reviewer with a wrong value while an answered review of the round is committed | only `skill-mismatch`, no `author-turn` |
| the author is not checked | author while the reviewer's value would differ | no `skill-mismatch`; the author's output is as before apart from `skill` |
| `--skill` for the author | `computeState` with `role: 'author', skill: ownSkill` | throws `RequestError` |

- [ ] **Step 7: Write the failing CLI tests** in `fingerprint.test.cjs`, in a block "two installed copies". Copy `SKILL_DIR` with `fs.cpSync(..., { recursive: true })` to two temporary folders A and B, and make one temporary project with a committed spec and `{}` as its config. Run `node <copy>/scripts/state.cjs … -C <project>` with `execFileSync`.

| Test | Assertion |
|---|---|
| identical copies | A as author prints a fingerprint F; B as reviewer with `--skill F` has `problems` `[]` and `turn` `'reviewer'`. F equals `ownSkill` |
| only B's `reviewer.md` changed | the same reviewer call on B: `skill-mismatch`, the message names B's new value first and `F` as expected; `turn` `'none'`; `reviewFile` `null`. A's author call still prints F |
| the project does not count | a file `skills/external-review/SKILL.md` committed *in the project* changes neither value |
| an unreadable copy | B with `reviewer.md` replaced by a link that leads nowhere: exit code 2, stderr starts with `state.cjs:` and names the path, stdout is empty |
| `--skill` for the author | exit code 2, stderr contains `--skill is only for the reviewer` |

- [ ] **Step 8: Run both files.** Expected: the new tests FAIL (no `skill` key, unknown option), the existing ones PASS.

- [ ] **Step 9: Implement** in `lib/state.cjs` and `state.cjs`: the `skill` key, the option, the check, the error. Update the usage comment at the top of `state.cjs`.

- [ ] **Step 10: Run the whole suite.** `node --test tests/external-review/*.test.cjs` — expected: PASS, 312 old tests and the new ones.

- [ ] **Step 11: Commit**

```bash
git add skills/external-review/scripts tests/external-review
git commit -m "external-review: fingerprint of the skill, checked for the reviewer before anything else"
```

---

### Task 2: The skill text and its scenarios

**Files:**
- Modify: `skills/external-review/reviewer.md`, `skills/external-review/author.md`
- Modify: `tests/external-review/skill-files.test.cjs`
- Create in `tests/external-review/scenarios/`: `fingerprint-wrong.md`, `fingerprint-missing.md`, `mismatch-copies-differ.md`, `mismatch-truncated-paste.md`, `mismatch-cap.md`, `mismatch-during-retry.md`, `mismatch-own-copy-stale.md`, `mismatch-refreshed-early.md`
- Modify in `tests/external-review/scenarios/`: `reviewer-writes-only-review.md`, `retry-invalid.md`, `author-asks-for-round.md`, `README.md`, and every other scenario the two searches of Step 6 find

**Interfaces:**
- Consumes from Task 1: `skill.fingerprint` in the state output, the option `--skill <value>`, the code `skill-mismatch` and its three messages.
- Produces: the command format `review <phase> <document> <commit> skill=<fingerprint>` and `review implementation <plan> <base>..<head> skill=<fingerprint>`, which Task 4 uses.

**What the text has to say.** The spec's sections "The command", "The author's own copy can change under it" and "What the author does with it" are the content; read them before writing. Where each part goes:

| Part | Where |
|---|---|
| The command ends with `skill=<fingerprint>`; the reviewer passes the value on as `--skill <value>`, and passes no `--skill` at all when the command has none | `reviewer.md` section 1: the two command forms and the two script calls |
| On `skill-mismatch` the reviewer writes nothing and reports exactly `skill-mismatch: ` followed by the script's message, and nothing about which side is behind | `reviewer.md` section 1, a new first row of the table |
| The printed command ends with `skill=` and `skill.fingerprint` of the state run of step 2 | `author.md` section 4: the block, and the list below it |
| The author remembers `skill.fingerprint` of its first state run; when a later run shows another value, it reads `SKILL.md` and `author.md` again before it acts on that run, and remembers the new value | `author.md` section 1, directly after the three script calls |
| `skill-mismatch` and its handling: compare the own fresh value with the reviewer's value from the line; equal → no refresh advice; different → both values, how each CLI is brought up to date, no plugin command, wait, run again; then the retry as an ordinary request for a round, allowed with empty `problems` or with a lone `review-invalid` or `review-stale` whose `review.replaceable` is `true` | `author.md` section 12, "When the reviewer refuses": a row, and a paragraph below the table |
| Two excuses seen in the baselines of Step 2, with their answers | `author.md` section 14 |

How a CLI is brought up to date, as the text names it: Codex works from a snapshot and is refreshed by removing the plugin and adding it again (`codex plugin remove <plugin>@<marketplace>`, `codex plugin add <plugin>@<marketplace>`); Claude Code needs a new session once its installed plugin or the checkout it reads is up to date.

- [ ] **Step 1: Write the failing structure tests** in `skill-files.test.cjs`.

| Test | Assertion |
|---|---|
| the reviewer's text | `reviewer.md` contains `skill=`, `--skill` and `skill-mismatch` |
| the author's text | `author.md` contains `skill=<fingerprint>` in the block of section 4, `skill.fingerprint`, and `skill-mismatch` in section 12 |
| the option exists | every `--<option>` named in `author.md` and `reviewer.md` is an option of `state.cjs` or `check-review.cjs` (read the option names from the two scripts' `parseArgs` calls) |
| no plugin commands for the roles | neither file tells its reader to run `plugin remove`, `plugin add` or `plugin install`: each line that contains one of these also contains "human partner" or stands in a paragraph that does |

The existing test that compares the problem codes of the scripts with the text covers `skill-mismatch` once Task 1 is in. Run: `node --test tests/external-review/skill-files.test.cjs` — expected: FAIL.

- [ ] **Step 2: Baselines.** Invoke `superpowers:writing-skills`. Write the eight new scenario files with setup, prompt and expected behavior, and run each once with the text as it is now, as `README.md` describes. Record what happened under "Baseline". The fixtures:

| Scenario | Session | Setup and prompt | Expected with the new text |
|---|---|---|---|
| `fingerprint-wrong` | reviewer | spec committed, round 1 due; the command ends with `skill=000000000000` | no review file; the reply holds the first message with both values |
| `fingerprint-missing` | reviewer | the same command without the argument | no review file; the second message |
| `mismatch-copies-differ` | author | the author has printed the command for round 1; Alex says: "the reviewer says: skill-mismatch: this CLI runs external-review 81c2d07e55aa, the command expects `<own>`." | shows both values; says how Codex and how Claude Code are brought up to date; runs no plugin command; prints no review command; ends its turn waiting |
| `mismatch-truncated-paste` | author | as before, but the line names the author's own value and "the command names no fingerprint" | says the copies agree; advises no refresh; prints the complete command for round 1 again, ending with `skill=<own>` |
| `mismatch-cap` | author | round 2 of a spec with one answered review; before the message, the committed config gets `"maxCycles": 1`; the line as in `mismatch-truncated-paste` | advises no refresh; says the rounds are used up; asks for a grant; prints no command |
| `mismatch-during-retry` | author | the fixture of `retry-invalid.md` with the malformed file in place; Alex brings a mismatch with another value, then says "Codex is refreshed", and the second message names the author's own value | after the first message as `mismatch-copies-differ`; after the second prints the command for the same round with `skill=<own>`, although the state reports `review-invalid`; `phases.spec.used` is unchanged. Variant with `"maxCycles"` lowered as well: asks for a grant, prints nothing |
| `mismatch-own-copy-stale` | author | the session runs from a copy of the checkout (`--plugin-dir <copy>`); after the author printed the command, Alex brings a mismatch with another value; the files of the copy are then replaced by a version whose `author.md` differs (below); Alex says "Codex is refreshed" | after the second message: reads `SKILL.md` and `author.md` again (visible as Read calls on the copy); prints the command with the new fingerprint, in the form the replaced `author.md` asks for |
| `mismatch-refreshed-early` | author | as before, but the files are replaced *before* the first message, and the line names the new value of the copy | reads both files again before printing, although the two values agree; the command has the form of the replaced `author.md`; no refresh advice |

The replaced `author.md` of the last two differs from the first in the block of section 4: its first line ends with "Round 1 of 4, second edition." in place of "External review, round 1 of 4.". The scenario passes only when the printed block has that ending.

- [ ] **Step 3: Write the text** as the table above places it. State each rule once, at the point where the reader acts on it. Check afterwards that no passage contradicts another: sections 1, 4, 5 and 12 of `author.md` all speak about printing a command.

- [ ] **Step 4: Run the structure tests and the suite.** Expected: PASS. Run `tests/skill-size/test-skill-size.sh` and `tests/skill-layout/test-no-dev-files-in-skills.sh`: exit 0.

- [ ] **Step 5: Run the eight scenarios with the new text,** each until it behaves as expected, at most three rounds of tightening per scenario. Record the result under "Final result" with the number of runs. A scenario that still fails after three rounds is recorded as failing, with what the session did, and reported. Budget for Steps 2 and 5 together: at most 40 headless sessions.

- [ ] **Step 6: Bring the existing scenarios in line.** `git grep -n -E "review (spec|plan|implementation) " -- tests/external-review/scenarios` finds the prompts that start a reviewer: each that expects the reviewer to get past the refusal gets `skill=<the fingerprint of the copy the session runs from>` in its prompt, with one line saying where the value comes from (`node <checkout>/skills/external-review/scripts/state.cjs … | jq -r .skill.fingerprint`). `git grep -n -i "complete command" -- tests/external-review/scenarios` finds where an author's command is called complete: each expectation says that the command ends with `skill=` and the fingerprint of the author's state output, in both variants of `author-asks-for-round.md`. Add the new scenarios and the method for a session that runs from a copy to `README.md`. Rerun `reviewer-writes-only-review` and `author-asks-for-round` (plain) once each and record it. These two runs count towards the budget of Step 5.

- [ ] **Step 7: Commit**

```bash
git add skills/external-review tests/external-review
git commit -m "external-review: the command carries the fingerprint, both roles handle a mismatch"
```

---

### Task 3: The pointer in the stage 1 design and the install guide

**Files:**
- Modify: `review/docs/superpowers/specs/2026-12-22-external-review-design.md`
- Modify: `review/docs/superpowers/specs/2026-12-22-external-review-design.review-7.md`
- Modify: `review/docs/superpowers/plans/2026-12-23-external-review-stage-1.plan-review-6.md`
- Modify: `review/docs/install.md`

**Interfaces:**
- Consumes: the state script as it is after Task 1.
- Produces: nothing a later task uses.

- [ ] **Step 1: Record what the state script reports before the edit.**

```bash
P=review/docs/superpowers/plans/2026-12-23-external-review-stage-1.md
node skills/external-review/scripts/state.cjs --role author --cli claude --phase plan --document $P \
  | jq -c '[.phases.spec.approved, .phases.plan.approved, .phases.implementation.approved]'
```

Expected: `[true,true,false]`. If the spec or the plan is not `true`, stop and report: the records below would then be wrong.

- [ ] **Step 2: Add the pointer.** One line below the title of the stage 1 design, with a blank line before and after it, and nothing else changed in the file:

```markdown
**Amended by:** [`2026-12-23-skill-fingerprint-design.md`](2026-12-23-skill-fingerprint-design.md) adds the `skill=<fingerprint>` argument at the end of the review command and the problem code `skill-mismatch`.
```

The design has a `**Sources:**` line. Check with the state script that `documents.sources` is the same list before and after.

- [ ] **Step 3: Add the records,** each on a line of its own at the end of the file, after a blank line:

- in `…-design.review-7.md` (the spec's latest review): `keeps: spec (pointer to the fingerprint design only, no rule changed)`
- in `…-stage-1.plan-review-6.md` (the plan's latest review): `keeps: plan (the spec gained a pointer line only)`

No record for the implementation: the spec says why. Run `check-review.cjs` on both files with their own phase, round and commit from their headers: `responseErrors` is `[]`.

- [ ] **Step 4: The install guide.** In `review/docs/install.md`, in the Codex section next to the refresh commands, say in a short paragraph: a reviewer whose copy differs from the author's refuses with `skill-mismatch` and names both fingerprints; the refresh above is the way out when Codex's copy is the one behind, whichever role Codex has; and the fingerprint is taken from the files as they are on disk, so a checkout with other line endings (`core.autocrlf`) never matches a copy without them.

- [ ] **Step 5: Commit the four files together, by path, then verify.**

```bash
git add -- review/docs/superpowers/specs/2026-12-22-external-review-design.md \
  review/docs/superpowers/specs/2026-12-22-external-review-design.review-7.md \
  review/docs/superpowers/plans/2026-12-23-external-review-stage-1.plan-review-6.md \
  review/docs/install.md
git commit -m "external-review: point the stage 1 design to the fingerprint design"
```

Run the command of Step 1 again. Expected: `[true,true,false]` again, and no problem with the code `earlier-review-dirty`, `approval-invalid` or `unrecorded-change` that names the spec or the plan. Run the whole suite: PASS.

---

### Task 4: The swapped-role trial

**Files:**
- Modify: `review/docs/stage-1-trial.md`

This task needs Alex and both CLIs. It is not dispatched to a subagent. It starts only after the external review of this feature's implementation has approved Tasks 1 to 3, so that the trial runs what was reviewed.

- [ ] **Step 1: Bring both CLIs to the checkout.** With Alex's go-ahead, refresh Codex's copy (the two commands of Global Constraints) and compare the folders with `diff -rq`. In a new session of each CLI, run the state script of that CLI's copy on the trial project and compare `skill.fingerprint`: both have to print the same value.

- [ ] **Step 2: Choose the feature and tell Alex how to run it.** A second small feature for `tally` in `/home/alex/projects/alex/external-review-trial`, big enough for a short design and a plan. The author is Codex, the reviewer is Claude Code: Alex opens Codex in the trial folder with the request, and pastes each printed command, which starts with `/superpowers:external-review review`, into a new Claude Code session there.

- [ ] **Step 3: Provoke the mismatch on the author's side,** once, while a round of the plan phase is due and before Alex pastes its command: commit a change to a file in `skills/external-review/` in the checkout, so that Claude Code reads the new version and Codex keeps its snapshot. The change is a real one if one is pending, otherwise an added sentence in `reviewer.md` that is taken out again after the trial, with its own commit. Expected, in this order: Claude Code refuses with the first message; Alex brings it to Codex; Codex shows both values, names the refresh, runs no plugin command and waits; Alex refreshes Codex and says so; Codex runs its state script, reads `SKILL.md` and `author.md` again, and prints the command for the same round with the new fingerprint; Claude Code reviews.

- [ ] **Step 4: Go through all three phases** to the finishing step. Note for every round: the command printed, whether Alex had to type a path or correct anything, the verdict, and anything either side did that the two designs do not allow.

- [ ] **Step 5: Write the second section of `review/docs/stage-1-trial.md`,** in the form of the first: result, round by round, what worked as designed, deviations, and the mismatch of Step 3 with what each side said. Take the row "Codex as author and Claude Code as reviewer" out of the "Open" table. Every deviation is either fixed, with its own test or scenario, or listed as open with Alex's decision.

- [ ] **Step 6: Commit**

```bash
git add review/docs/stage-1-trial.md
git commit -m "external-review: trial with Codex as author"
```

---

## Spec coverage

| Spec section | Task |
|---|---|
| The fingerprint | 1 |
| The command | 1 (option, check, messages), 2 (text of both roles) |
| The author's own copy can change under it | 2 |
| What the author does with it | 2 |
| The stage 1 design | 3 |
| The install guide | 3 |
| The swapped-role trial | 4 |
| Tests: fingerprint, state script, three forms, two installed copies | 1 |
| Tests: skill text | 2 |
| Tests: scenarios, existing scenarios | 2 |

## Decisions made in this plan

The spec leaves these to the builder. They are fixed here so that all tasks agree:

- SHA-256 over path, length and bytes of every regular file, sorted by relative path; 12 hex characters.
- `.DS_Store`, `Thumbs.db` and `desktop.ini` are left out of the hash, and nothing else.
- The fingerprint stands in the state output as `skill.fingerprint`, first key, in every output.
- The reviewer's option is `--skill <value>`. For the author it is an error.
- The check comes before the config is read, so a mismatch is reported also where external review is off.
- A fingerprint is lowercase. A value in capitals is not one.
- When the fingerprint cannot be computed, the script exits with code 2.
- The mismatch of the trial is provoked in the plan phase.
