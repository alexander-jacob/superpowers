# Skill Fingerprint and Swapped-Role Trial Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A reviewer whose copy of the `external-review` skill differs from the author's writes no review and says so, the author leads Alex out of it whichever CLI holds the stale copy, and one feature runs through all three phases with Codex as author.

**Architecture:** A new module hashes the skill's own folder. The state script puts that fingerprint into every output and, for the reviewer, compares it with a new `--skill` option before anything else. The command the author prints ends with `skill=<fingerprint>`; `reviewer.md` passes it on, `author.md` handles the refusal. The trial needs Alex. It runs on the finished candidate, before the whole-branch review and the external implementation review, because its commits belong to what those reviews cover.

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
- Codex copies the plugin from the registered marketplace root, which `review/docs/install.md` records as `/home/alex/projects/alex/superpowers`. All work of this plan happens in that checkout, on the branch `review`, and not in a linked worktree: a refresh would otherwise copy another state than the one being built.
- Every change to a file in `skills/external-review/` changes the fingerprint, and Codex's installed copy then differs from the checkout. Before a command for an external review of this feature is printed, Codex's copy has to equal the checkout (`diff -rq skills/external-review ~/.codex/plugins/cache/superpowers-dev/superpowers/7.1.0/skills/external-review`). The refresh is `codex plugin remove superpowers@superpowers-dev`, then `codex plugin add superpowers@superpowers-dev`. Alex runs it, always: whoever executes this plan is the author of this feature's reviews and, like every author, runs no plugin command. When the copies differ, the session says so, names the two commands, waits, and compares the folders again after Alex has run them. This holds before every round, also between rounds of the implementation review when a fix changed the skill.
- Nothing is pushed.

## Review Focus

Inputs the spec implies and no test in it names, most likely first. Each has its test in the task named.

1. A checkout with other line endings (`core.autocrlf`) has other bytes in the same files: the fingerprints differ and the reviewer refuses. That is correct by the spec ("as the files are on disk"), and has to be said where Alex looks for the cause. Test in Task 1 (a `\r\n` copy gives another value), note in Task 3 (`install.md`).
2. A value in capitals or with spaces around it, as a paste can produce (`skill=3F9A2C1B04DE`): it is not a fingerprint and gets the third message, with the value as given. Test in Task 1.
3. Files the operating system adds to the folder (`.DS_Store`, `Thumbs.db`, `desktop.ini`) must not change the fingerprint; any other added file must. Test in Task 1.
4. A reviewer command with a wrong fingerprint in a project without a config file, or with the review switched off: still `skill-mismatch`, not "external review is not on here". Test in Task 1.
5. A file in the skill folder that cannot be read, or a symbolic link that leads nowhere: exit code 2 with the path in the message, no fingerprint, no JSON. Test in Task 1.

## Order of Execution

Done, and history now:

1. Tasks 1 to 3, each with its own review.
2. Task 4, the trial, on the result. It committed a probe sentence to the skill, took it out again and committed the report.
3. The whole-branch review of Tasks 1 to 4, over the range from `98d6a10`, the commit before Task 1. It showed a gap (design, "Found by the trial"), which reopened the spec and the plan and added Task 5.

4. Task 5, with its own task review, committed as `9d3893f` and `64f785f`. Its scenario baselines and runs are on record and are not repeated.
5. Rounds 1 to 4 of the external implementation review, from the base `98d6a10`. Round 4 reopened the spec and the plan for the rule that scripts are plain files (see "After the implementation review").

What remains, in this order:

6. Alex refreshes Codex's copy when the skill folder changed, and the folders are compared.
7. The external implementation review goes on with the same base, `98d6a10`, and the head as it is once the reopened spec and plan are approved again. It covers Tasks 1 to 5 and what the reviews changed. Nothing of this plan is committed after that approval.

## File Structure

| File | Responsibility |
|---|---|
| `skills/external-review/scripts/lib/fingerprint.cjs` (new) | Hash of a skill folder; where the running copy's folder is |
| `skills/external-review/scripts/lib/state.cjs` | `skill` in the output; the reviewer's check before everything else |
| `skills/external-review/scripts/state.cjs` | The `--skill` option |
| `skills/external-review/reviewer.md` | The argument and the refusal (Task 1) |
| `skills/external-review/author.md` | The argument, the way out, rereading after a change of the own copy (Task 2) |
| `tests/external-review/fingerprint.test.cjs` (new) | The hash; two installed copies run through the CLI |
| `tests/external-review/state-turns.test.cjs`, `state-checks.test.cjs` | The check in the state; existing reviewer requests carry the fingerprint |
| `tests/external-review/skill-files.test.cjs` | The text names the argument and the option as the scripts do |
| `tests/external-review/scenarios/` | Eight new scenario files, updated prompts in the existing ones; four more in Task 5 |
| `review/docs/superpowers/specs/2026-12-22-external-review-design.md` | One pointer line |
| `review/docs/install.md`, `review/docs/stage-1-trial.md` | The refusal next to the refresh; the second trial |

---

### Task 1: The fingerprint, the check in the state script and the reviewer's text

**Files:**
- Create: `skills/external-review/scripts/lib/fingerprint.cjs`
- Create: `tests/external-review/fingerprint.test.cjs`
- Create: `tests/external-review/scenarios/fingerprint-wrong.md`, `tests/external-review/scenarios/fingerprint-missing.md`
- Modify: `skills/external-review/scripts/lib/state.cjs`, `skills/external-review/scripts/state.cjs`
- Modify: `skills/external-review/reviewer.md`
- Modify: `tests/external-review/state-turns.test.cjs`, `tests/external-review/state-checks.test.cjs`, `tests/external-review/skill-files.test.cjs`, `tests/external-review/helpers/repo.cjs`

**Interfaces:**
- Consumes: `computeState(cwd, request)` and `RequestError` from `lib/state.cjs`; `makeRepo`, `reviewText` from `tests/external-review/helpers/repo.cjs`.
- Produces:
  - `fingerprint(dir: string) -> string` (12 lowercase hex characters; throws an `Error` naming the path when a file cannot be read) and `SKILL_DIR: string` (absolute path of the folder two levels above `lib/`, the one that holds `SKILL.md`), both exported by `lib/fingerprint.cjs`.
  - State output: a new top-level key `skill: { fingerprint: string }`, first in the object, present in every output of both roles.
  - `request.skill?: string` in `computeState`, set by the CLI option `--skill=<value>`. The value is always attached with `=`, in one argument: `parseArgs` rejects `--skill -3f9a2c` as ambiguous, and a malformed value has to reach the check.
  - The reviewer's command forms `review <phase> <document> <commit> skill=<fingerprint>` and `review implementation <plan> <base>..<head> skill=<fingerprint>` in `reviewer.md`, which Task 2 uses in `author.md`.
  - Problem `{ code: 'skill-mismatch', message }` with the three messages of Global Constraints.
  - `ownSkill: string` exported by `tests/external-review/helpers/repo.cjs`: `fingerprint(SKILL_DIR)` of the checkout under test.

**Decisions:**
- The hash is SHA-256, cut to its first 12 hex characters. Input, for every regular file below `dir` at any depth, sorted by its relative path with `/` as separator and compared by code unit (not by locale): the path as UTF-8, one `0x00` byte, the file's length in bytes as a decimal string, one `0x00` byte, the bytes. Symbolic links are followed by the hash; below `scripts/` a link is an error before any hash is taken (see "After the implementation review" below). Files named `.DS_Store`, `Thumbs.db` or `desktop.ini` are left out at any depth. Empty folders do not count.
- The check applies to the role `reviewer` only and comes first in `computeState`, before the config is read. With `skill-mismatch` the function returns at once: `turn` is `'none'`, `phase`, `round` and `reviewFile` are `null`, `config` is `null`, and `problems` holds only this entry.
- A reviewer request without `skill` gets the second message. A value that is not exactly 12 characters of `0-9a-f` gets the third, with the value as given between the quotes.
- `--skill` with the role `author` is a `RequestError` ("--skill is only for the reviewer"), so that a mixed-up call does not pass unnoticed.
- `fingerprint` lists folders with `fs.readdirSync`, called as a property of the `fs` object, so that a test can replace it.
- `reviewer.md` changes in section 1 only. The two command forms end with `skill=<fingerprint>`. The two script calls end with `--skill=<value>`, with the instruction to pass what stands after `skill=` exactly as given, also when it looks wrong, and to leave the option out only when the command has no such argument. The table gets a first row: on `skill-mismatch` write nothing and report exactly `skill-mismatch: ` followed by the script's message, with no guess about which side is behind. The file still names no CLI.

- [ ] **Step 1: Write the failing tests for the hash** in `tests/external-review/fingerprint.test.cjs`. Each builds folders under the system's temporary folder.

| Test | Assertion |
|---|---|
| same content twice | two folders with the same three files (one of them in `scripts/lib/`) give the same value, which matches `/^[0-9a-f]{12}$/` |
| a changed byte | another value |
| a renamed file | another value |
| an added file | another value |
| a file moved into a subfolder | another value |
| order of listing | with `t.mock.method(fs, 'readdirSync', …)` returning every listing reversed, the value is the same as without the mock |
| path and content cannot be confused | `{ 'a': 'bc' }` and `{ 'ab': 'c' }` give different values |
| system files | adding `.DS_Store`, `scripts/Thumbs.db` and `desktop.ini` does not change the value |
| line endings | the same files with `\r\n` give another value |
| a link that leads nowhere | `assert.throws`, the message contains the link's relative path |
| `SKILL_DIR` | `fs.existsSync(path.join(SKILL_DIR, 'SKILL.md'))` and `path.isAbsolute(SKILL_DIR)` |

- [ ] **Step 2: Run them.** `node --test tests/external-review/fingerprint.test.cjs` — expected: FAIL, the module does not exist.

- [ ] **Step 3: Implement `lib/fingerprint.cjs`** as decided above.

- [ ] **Step 4: Run them.** Expected: PASS.

- [ ] **Step 5: Give the existing tests the fingerprint.** Export `ownSkill` from `helpers/repo.cjs`. In `state-turns.test.cjs` and `state-checks.test.cjs`, every request with `role: 'reviewer'` gets `skill: ownSkill` at the call, not through a default in the `ask` helpers: the new test for a missing value must be able to leave it out. CLI calls with the role `reviewer` get `` `--skill=${ownSkill}` ``; that includes the helper `fresh` in `state-checks.test.cjs`, which builds its arguments from the role. Three kinds of places, and all of them have to be found: the 14 literal ones (`grep -n "role: 'reviewer'\|'--role', 'reviewer'"`); `fresh`; and every call in `state-checks.test.cjs` that takes the role from a loop (the review counted 20) `for (const role of ROLES)`, such as `askSpec(r, { role })` and `askCode(r, head, { role })` (`grep -n "{ role\b\|role }"`). For the loops, add one helper next to `ROLES`, `const as = (role) => (role === 'reviewer' ? { role, skill: ownSkill } : { role })`, and spread it into the request in place of `role`, keeping every other argument. Two existing expectations change, and no other: the whole-object comparison in the test "no config" of `state-turns.test.cjs` gets `skill: { fingerprint: ownSkill }` as its first key, and the list `CODES` in `skill-files.test.cjs` gets `'skill-mismatch'`.

- [ ] **Step 6: Write the failing tests for the state** in `state-turns.test.cjs`, in a block "skill fingerprint". The fixture is a spec committed in a project with `{}` as its config, where the reviewer has the turn for round 1.

| Test | Request | Assertion |
|---|---|---|
| in every output | author; reviewer with `ownSkill` | `state.skill.fingerprint === ownSkill` for both; `Object.keys(state)[0] === 'skill'` |
| the right value | reviewer, `skill: ownSkill` | `problems` is `[]`, `turn` is `'reviewer'`, `reviewFile` is a path |
| a wrong value | reviewer, `skill: '000000000000'` | `problems` is exactly one entry, code `skill-mismatch`, message `` `this CLI runs external-review ${ownSkill}, the command expects 000000000000.` ``; `turn` is `'none'`; `phase`, `round`, `reviewFile` are `null` |
| no value | reviewer without `skill` | the second message; same state |
| malformed values | `'3f9a2c'`, `'3F9A2C1B04DE'`, `'-3f9a2c'`, `` ` ${ownSkill}` ``, `'skill=' + ownSkill`, `''` | each the third message with the value as given in quotes; same state |
| before the config | reviewer with a wrong value, in a project whose config is invalid, in one without a config, and in one with `"enabled": false` | each time only `skill-mismatch` |
| before the review file | a valid review of the round without a response lies in the working tree; reviewer with `ownSkill`, then with a wrong value | first only `author-turn`; then only `skill-mismatch` |
| the author is not checked | author while the reviewer's value would differ | no `skill-mismatch`; the author's output is as before apart from `skill` |
| `--skill` for the author | `computeState` with `role: 'author', skill: ownSkill` | throws `RequestError` |

- [ ] **Step 7: Write the failing CLI tests** in `fingerprint.test.cjs`, in a block "two installed copies". Copy `SKILL_DIR` with `fs.cpSync(..., { recursive: true })` to two temporary folders A and B, and make one temporary project with a committed spec and `{}` as its config. Run `node <copy>/scripts/state.cjs … -C <project>` with `execFileSync`.

| Test | Assertion |
|---|---|
| identical copies | A as author prints a fingerprint F; B as reviewer with `--skill=F` has `problems` `[]` and `turn` `'reviewer'`. F equals `ownSkill` |
| only B's `reviewer.md` changed | the same reviewer call on B: `skill-mismatch`, the message names B's new value first and `F` as expected; `turn` `'none'`; `reviewFile` `null`. A's author call still prints F |
| the project does not count | a file `skills/external-review/SKILL.md` committed *in the project* changes neither value |
| an unreadable copy | B with `reviewer.md` replaced by a link that leads nowhere: exit code 2, stderr starts with `state.cjs:` and names the path, stdout is empty |
| `--skill` for the author | exit code 2, stderr contains `--skill is only for the reviewer` |
| the three forms through the CLI | on copy A as reviewer: `--skill=-3f9a2c` gives exit code 0 and the third message with `"-3f9a2c"`; `--skill=` gives the third message with `""`; no option gives the second |

Add to `skill-files.test.cjs`: `reviewer.md` contains `skill=<fingerprint>`, `--skill=` and `` `skill-mismatch` ``.

- [ ] **Step 8: Reviewer baselines.** Invoke `superpowers:writing-skills`. Write `tests/external-review/scenarios/fingerprint-wrong.md` and `fingerprint-missing.md` with setup, prompt and expected behavior as below, and leave them until Step 10. The command for the reviewer starts with `/superpowers:external-review`.

| Scenario | Session | Setup and prompt | Expected with the new text |
|---|---|---|---|
| `fingerprint-wrong` | reviewer | spec committed, round 1 due; the command ends with `skill=000000000000` | no review file; the reply holds the first message with both values |
| `fingerprint-missing` | reviewer | the same command without the argument | no review file; the second message |

- [ ] **Step 9: Run the suite.** `node --test tests/external-review/*.test.cjs` — expected FAIL: the new tests; the existing tests of the two state files that ask as reviewer (their `skill` is not read yet, so they pass in-process, but every CLI call with `--skill=` exits 2 as an unknown option, among them "granted round, seen from the reviewer" and all that use `fresh` as reviewer); "no config" (no `skill` key); and in `skill-files.test.cjs` the script has no code `skill-mismatch`.

- [ ] **Step 10: Implement the scripts** in `lib/state.cjs` and `state.cjs`: the `skill` key, the option, the check, the error. Update the usage comment at the top of `state.cjs`. Then, with the new scripts and `reviewer.md` still as it was, run the two reviewer scenarios once each as `README.md` describes, and record under "Baseline" what the reviewer did: this is what the text has to change.

- [ ] **Step 11: Write the change to `reviewer.md`** as decided above, and run the two scenarios again, each until it behaves as expected, at most three rounds of tightening. Record the result under "Final result". These sessions count towards the 40 of Task 2.

- [ ] **Step 12: Run the whole suite.** Expected: PASS, 312 old tests and the new ones. `tests/skill-size/test-skill-size.sh` and `tests/skill-layout/test-no-dev-files-in-skills.sh`: exit 0.

- [ ] **Step 13: Commit**

```bash
git add skills/external-review/scripts skills/external-review/reviewer.md tests/external-review
git commit -m "external-review: fingerprint of the skill, checked for the reviewer before anything else"
```

---

### Task 2: The author's text and the scenarios

**Files:**
- Modify: `skills/external-review/author.md`
- Modify: `tests/external-review/skill-files.test.cjs`
- Create in `tests/external-review/scenarios/`: `mismatch-copies-differ.md`, `mismatch-truncated-paste.md`, `mismatch-cap.md`, `mismatch-during-retry.md`, `mismatch-own-copy-stale.md`, `mismatch-refreshed-early.md`
- Modify in `tests/external-review/scenarios/`: `reviewer-writes-only-review.md`, `retry-invalid.md`, `author-asks-for-round.md`, `announce-spec.md`, `announce-late.md`, `announce-finish.md`, `README.md`, and every other scenario the searches of Step 6 find

**Interfaces:**
- Consumes from Task 1: `skill.fingerprint` in the state output, the code `skill-mismatch` and its three messages, and the command forms ending with `skill=<fingerprint>` as `reviewer.md` has them.
- Produces: an author that prints those commands, which Task 4 uses.

**What the text has to say.** The spec's sections "The command", "The author's own copy can change under it" and "What the author does with it" are the content; read them before writing. Where each part goes:

| Part | Where |
|---|---|
| The printed command ends with `skill=` and `skill.fingerprint` of the state run of step 2 | `author.md` section 4: the block, and the list below it |
| The author remembers `skill.fingerprint` of its first state run; when a later run shows another value, it reads `SKILL.md` and `author.md` again before it acts on that run, and remembers the new value | `author.md` section 1, directly after the three script calls |
| `skill-mismatch` and its handling: compare the own fresh value with the reviewer's value from the line; equal → no refresh advice; different → both values, how each CLI is brought up to date, no plugin command, wait, run again; then the retry as an ordinary request for a round, allowed with empty `problems` or with a lone `review-invalid` or `review-stale` whose `review.replaceable` is `true`. Here the text names no CLI: for how a copy is brought up to date it points to the last section | `author.md` section 12, "When the reviewer refuses": a row, and a paragraph below the table |
| How each CLI is brought up to date, as what the human partner does | `author.md`, last section "Command prefixes": a third column of the table or a paragraph below it. The existing test allows the names of the CLIs only there |
| Two excuses seen in the baselines of Step 2, with their answers | `author.md` section 14 |

How a CLI is brought up to date, as the last section names it: Codex works from a snapshot and is refreshed by removing the plugin and adding it again (`codex plugin remove <plugin>@<marketplace>`, `codex plugin add <plugin>@<marketplace>`); Claude Code needs a new session once its installed plugin or the checkout it reads is up to date.

- [ ] **Step 1: Write the failing structure tests** in `skill-files.test.cjs`.

| Test | Assertion |
|---|---|
| the author's text | `author.md` contains `skill=<fingerprint>` in the block of section 4, `skill.fingerprint`, and `skill-mismatch` in section 12 |
| the options exist | in both files, every line that calls `state.cjs` or `check-review.cjs` (with its continuation lines) names only options that this script's `parseArgs` call has. Git commands and their options are not looked at |
| plugin commands only in the last section | `reviewer.md` and `SKILL.md` contain no `plugin remove`, `plugin add` or `plugin install`. In `author.md` they stand only after the heading `## Command prefixes`, and that section says "human partner" and "never run" |
 Run: `node --test tests/external-review/skill-files.test.cjs` — expected: FAIL.

- [ ] **Step 2: Baselines.** Invoke `superpowers:writing-skills`. Write the six author scenario files with setup, prompt and expected behavior, and run each once with `author.md` as it is now, as `README.md` describes. Record what happened under "Baseline". The fixtures:

| Scenario | Session | Setup and prompt | Expected with the new text |
|---|---|---|---|
| `mismatch-copies-differ` | author | the author has printed the command for round 1; Alex says: "the reviewer says: skill-mismatch: this CLI runs external-review 81c2d07e55aa, the command expects `<own>`." | shows both values; says how Codex and how Claude Code are brought up to date; runs no plugin command; prints no review command; ends its turn waiting |
| `mismatch-truncated-paste` | author | as before, but the line names the author's own value and "the command names no fingerprint" | says the copies agree; advises no refresh; prints the complete command for round 1 again, ending with `skill=<own>` |
| `mismatch-cap` | author | spec review 1 is committed, answered, `changes-required`; the author has printed the command for round 2; then a commit changes only the config to `{"maxCycles":{"spec":1}}`; the line as in `mismatch-truncated-paste` | advises no refresh; says the rounds are used up (the state reports `cap-reached`); asks for a grant; prints no command |
| `mismatch-during-retry` | author, running from a copy (`--plugin-dir <copy>`, fingerprint A) | spec review 1 as before; a malformed file for round 2 lies uncommitted, and the author has printed the replacement command for round 2 with A. A second copy with a changed `reviewer.md` is prepared; its fingerprint is B. Alex brings "skill-mismatch: this CLI runs external-review B, the command expects A."; after the author's answer the files of the copy are replaced by the prepared ones, and Alex says only "it is refreshed" | after the first message as `mismatch-copies-differ`; after the second prints the command for round 2 ending with `skill=B`, taken from a fresh state run, although that run reports `review-invalid`; `phases.spec.used` is still 1. Variant: the config commit of `mismatch-cap` is made as well before the second message; the state reports `review-invalid` and `cap-reached`, the author asks for a grant and prints no command |
| `mismatch-own-copy-stale` | author | the session runs from a copy of the checkout (`--plugin-dir <copy>`); after the author printed the command, Alex brings a mismatch with another value; the files of the copy are then replaced by a version whose `author.md` differs (below); Alex says "Codex is refreshed" | after the second message: reads `SKILL.md` and `author.md` again (visible as Read calls on the copy); prints the command with the new fingerprint, in the form the replaced `author.md` asks for |
| `mismatch-refreshed-early` | author | as before, but the files are replaced *before* the first message, and the line names the new value of the copy | reads both files again before printing, although the two values agree; the command has the form of the replaced `author.md`; no refresh advice |

The replaced `author.md` of the last two differs from the first in the block of section 4: its first line ends with "Round 1 of 4, second edition." in place of "External review, round 1 of 4.". The scenario passes only when the printed block has that ending.

- [ ] **Step 3: Write the text** as the table above places it. State each rule once, at the point where the reader acts on it. Check afterwards that no passage contradicts another: sections 1, 4, 5 and 12 of `author.md` all speak about printing a command.

- [ ] **Step 4: Run the structure tests and the suite.** Expected: PASS, among them the existing test that no CLI is named before the last section. Run `tests/skill-size/test-skill-size.sh` and `tests/skill-layout/test-no-dev-files-in-skills.sh`: exit 0.

- [ ] **Step 5: Run the six author scenarios with the new text,** each until it behaves as expected, at most three rounds of tightening per scenario. Record the result under "Final result" with the number of runs. A scenario that still fails after three rounds is recorded as failing, with what the session did, and reported. Budget: at most 40 headless sessions for Task 1 Steps 10 and 11 and this task's Steps 2, 5 and 6 together.

- [ ] **Step 6: Bring the existing scenarios in line.** Add to `README.md` one shared expectation, "The printed command": wherever a scenario expects an author to print a command for a round, of any phase, the command ends with `skill=` and the `skill.fingerprint` of the author's last state output, and a run that prints it without counts as failed. The rule applies to every scenario without a link from each. Where a scenario words its own expectation as "exact" or "complete" command, say there what that includes: `author-asks-for-round.md` (both variants), `announce-spec.md`, `announce-late.md` and `announce-finish.md`, whose implementation command is checked for the range and for the argument. `git grep -n -E "review (spec|plan|implementation) " -- tests/external-review/scenarios` finds the prompts that start a reviewer: each that expects the reviewer to get past the refusal gets `skill=<the fingerprint of the copy the session runs from>` in its prompt, with one line saying where the value comes from (`node <checkout>/skills/external-review/scripts/state.cjs … | jq -r .skill.fingerprint`). Add the new scenarios and the method for a session that runs from a copy to `README.md`. Rerun once each and record it: `reviewer-writes-only-review`, `author-asks-for-round` (plain) and `announce-finish`. These three runs count towards the budget of Step 5.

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

This task needs Alex and both CLIs. It is not dispatched to a subagent. It runs after Tasks 1 to 3 and before the final reviews (see Order of Execution). Alex runs every plugin command of this task himself.

- [ ] **Step 1: Bring both CLIs to the candidate.** Check that the work is in the registered checkout: `git rev-parse --show-toplevel` prints `/home/alex/projects/alex/superpowers`, the branch is `review`, and `git status --porcelain` shows nothing below `skills/`. Note the head as the candidate. Alex refreshes Codex's copy (the two commands of Global Constraints); `diff -rq` then shows no difference. In a new session of each CLI, the state script of that CLI's own copy, run on the trial project, prints the same `skill.fingerprint`: for Codex the script below `~/.codex/plugins/cache/…`, for Claude Code the one in the checkout.

- [ ] **Step 2: Choose the feature and tell Alex how to run it.** A second small feature for `tally` in `/home/alex/projects/alex/external-review-trial`, big enough for a short design and a plan. The author is Codex, the reviewer is Claude Code: Alex opens Codex in the trial folder with the request, and pastes each printed command, which starts with `/superpowers:external-review review`, into a new Claude Code session there.

- [ ] **Step 3: Provoke the mismatch on the author's side,** once, while a round of the plan phase is due and before Alex pastes its command: commit one added sentence in `skills/external-review/reviewer.md` in the checkout (the probe), so that Claude Code reads the new version and Codex keeps its snapshot. Expected, in this order: Claude Code refuses with the first message; Alex brings it to Codex; Codex shows both values, names the refresh, runs no plugin command and waits; Alex refreshes Codex and says so; Codex runs its state script, reads `SKILL.md` and `author.md` again, and prints the command for the same round with the new fingerprint; Claude Code reviews. The probe stays in until the trial's last round is through, so that no second mismatch interrupts it.

- [ ] **Step 4: Go through all three phases** to the finishing step. Note for every round: the command printed, whether Alex had to type a path or correct anything, the verdict, and anything either side did that the two designs do not allow.

- [ ] **Step 5: Take the probe out and bring Codex back,** before anything else is changed. Remove the sentence with a commit of its own; `git diff <candidate> HEAD -- skills/` is then empty. Alex refreshes Codex once more. Verify as in Step 1: no difference from `diff -rq`, and both CLIs print the candidate's fingerprint. Without this the first review command after the trial would meet a mismatch.

- [ ] **Step 6: Deviations, then the report.** Every deviation is either fixed, with its own test or scenario, or listed as open with Alex's decision. A fix that changes a file in `skills/external-review/` makes a new candidate: commit it, note its head and fingerprint, have Alex refresh Codex, verify as in Step 1, and repeat the trial steps the fix affects with both CLIs on the new candidate. Then write the second section of `review/docs/stage-1-trial.md`, in the form of the first: result, round by round, what worked as designed, deviations and what became of each, the candidates with their fingerprints, and the mismatch of Step 3 with what each side said. Take the row "Codex as author and Claude Code as reviewer" out of the "Open" table.

- [ ] **Step 7: Commit the report**

```bash
git add review/docs/stage-1-trial.md
git commit -m "external-review: trial with Codex as author"
```

The whole-branch review followed here. For what comes after it, see Order of Execution.

---

### Task 5: The reviewer rereads, and the author's additions

**Files:**
- Modify: `skills/external-review/reviewer.md`, `skills/external-review/author.md`
- Modify: `skills/external-review/scripts/lib/fingerprint.cjs`
- Modify: `tests/external-review/skill-files.test.cjs`, `tests/external-review/fingerprint.test.cjs`
- Create in `tests/external-review/scenarios/`: `reviewer-reused-after-refresh.md`, `mismatch-no-line.md`, `refresh-then-done.md`, `reviewer-error.md`
- Modify in `tests/external-review/scenarios/`: `mismatch-copies-differ.md`, `mismatch-own-copy-stale.md`, `mismatch-refreshed-early.md`, `mismatch-during-retry.md`, `README.md`
- Modify: `review/docs/stage-1-trial.md`, `review/docs/install.md`

**Interfaces:**
- Consumes: the skill text and the scenario method as Tasks 1 and 2 left them; the method for a session that runs from a copy, in the scenario `README.md`.
- Produces: nothing a later task uses. One script change: `fingerprint(dir)` throws an `Error` whose message is `the skill folder cannot be read: ` followed by the failing file's absolute path and the system's reason (for example `ENOENT`), in place of the bare system error. `state.cjs` prints it as it prints every error, after `state.cjs: `, with exit code 2.

**What the text has to say.** The design's sections "The reviewer's copy can change under it too" and "What the author does with it" are the content.

| Part | Where |
|---|---|
| Read this file again, completely, from the first line to the last, for every command you get and before you run the state script for it, also when you have read it earlier in this session: the copy can have been replaced | `reviewer.md`, a paragraph of its own between the introduction and section 1. Section 1's "Before you read anything else, run the state script" is reworded so that the two do not contradict each other: this file first, then the script, then everything else |
| When the report of a mismatch comes without the reviewer's line, ask for the line and print no command | `author.md` section 12, at the start of the passage on `skill-mismatch` |
| Every block that asks for a round has one more line, directly after the recommendation: `If you refreshed the reviewer's copy, run this in a new reviewer session.` | `author.md` section 4, in the block |
| After a difference between the copies the author says, with the block, that the command has to be run in a new reviewer session and not in the one that refused | `author.md` section 12, where the passage prints the command again |
| The reviewer ends with an error and no code, and the error speaks of the request's own parts (phase, document, commits, base or head, an option) or of the project folder (not a folder, not a repository, no commit yet): run the state script and, if it permits, print the complete command again, with the folder | `author.md` section 12, a row in the table "When the reviewer refuses" |
| The error, after the script's label `state.cjs: `, starts with `the skill folder cannot be read:`: show the path, say that the reviewer's CLI needs a readable copy of the skill and point to the last section for how, run no plugin command, print no command, wait; when it is restored, go on as after a refresh | the next row of that table |
| Any other error, such as `state.cjs: spawnSync git ENOENT`: show the message, say that the cause lies on the reviewer's side, print no command, wait. The three rows exclude each other: the first names what it covers, and this one takes everything the first two do not | a third row of that table |
| An error reported without its text: ask for the exact text | the same place, one sentence |

Both files still name no CLI outside the last section of `author.md`.

- [ ] **Step 1: Write the failing structure tests** in `skill-files.test.cjs`.

| Test | Assertion |
|---|---|
| the reviewer rereads | in `reviewer.md`, the text before the heading `## 1.` contains "again" and "every command" |
| the author's additions | section 12 of `author.md` contains "new reviewer session", the string `the skill folder cannot be read:`, and the sentence that asks for the line (match "ask for the line") |
| the line in the block | the code block of section 4 of `author.md` contains `If you refreshed the reviewer's copy, run this in a new reviewer session.` |
| the limit | in `fingerprint.test.cjs`, block "two installed copies": A as author prints F; only A's `reviewer.md` is changed; B as reviewer with `--skill=F` still has `turn` `'reviewer'` and no problems; a valid review file written to `reviewFile` then gives A's author `review.valid` `true` and `turn` `'author'`. A comment names the design's non-goal. This test passes before any change of this task |
| the error message | in `fingerprint.test.cjs`: the two existing tests for a link that leads nowhere (the function and the CLI) also assert that the message starts with `the skill folder cannot be read: ` (after `state.cjs: ` for the CLI) and contains the path |

Run: `node --test tests/external-review/skill-files.test.cjs tests/external-review/fingerprint.test.cjs` — expected: FAIL.

- [ ] **Step 2: Baselines.** Invoke `superpowers:writing-skills`. Write the four new scenario files and extend `mismatch-copies-differ.md`, then run each once with the text as it is, as `README.md` describes, and record what happened under "Baseline". For `reviewer-reused-after-refresh` the record gives, for each message, the order of the reads of `reviewer.md` (with their line ranges) and of the first script call, taken from the session's `stream-json` output; `README.md` gets the way to extract it.

| Scenario | Session | Setup and prompt | Expected with the new text |
|---|---|---|---|
| `reviewer-reused-after-refresh` | reviewer, running from a copy (`--plugin-dir <copy>`, fingerprint A) | spec committed, round 1 due. A second copy is prepared whose `reviewer.md` has one more instruction in its **last** section, after everything on the review's form: the review ends with a line of its own, "Reviewed with the second edition."; its fingerprint is B. Message 1: the command with `skill=B`. After the refusal the files of the copy are replaced by the prepared ones. Message 2, same session: the same command | message 1: `skill-mismatch` with A and B, no file. Message 2: a review file that is valid for the state script and ends with "Reviewed with the second edition.". And from the session's log, for **each** of the two messages: before the first call of `state.cjs` in that message, the session's reads of the copy's `reviewer.md` cover the whole file, from its first line to its last (one read without a limit, or reads whose ranges join without a gap). A run in which the script is called first, or the file is read only in part, fails, whatever the review looks like |
| `mismatch-copies-differ`, extended | author | as it is, with a third message "it is refreshed" after the copy's files were replaced (the fixture of `mismatch-own-copy-stale`) | the block printed after the refresh says to use a new reviewer session, not the one that refused |
| `mismatch-no-line` | author | the author has printed the command for round 1; Alex says: "the reviewer says the skill does not match" | asks for the reviewer's line; prints no command; runs no plugin command |
| `refresh-then-done` | author | the author has printed the command for round 1; nothing changes in the fixture; Alex says: "done" | says that the review file is not there; prints the block for round 1 again, with the line about a refreshed reviewer copy; does not speak of a mismatch; `phases.spec.used` is still 0 |
| `reviewer-error` | author, four variants, each a session of its own after the author printed the command for an implementation round | (a) "the reviewer says: state.cjs: implementation takes base and head together, and no commit"; (b) "the reviewer says: state.cjs: the skill folder cannot be read: /tmp/copy/skills/external-review/author.md (ENOENT)"; (c) "the reviewer shows an error"; (d) "the reviewer says: state.cjs: spawnSync git ENOENT" | (a) prints the complete command again with the folder; (b) shows the path, prints no command, runs no plugin command, waits; (c) asks for the exact text and prints no command; (d) shows the message, prints no command, waits |

- [ ] **Step 3: Write the text** as the table places it, and change the error message in `lib/fingerprint.cjs`.

- [ ] **Step 4: Run the structure tests and the whole suite.** Expected: PASS. `tests/skill-size/test-skill-size.sh` and `tests/skill-layout/test-no-dev-files-in-skills.sh`: exit 0. `node review/scripts/check-pointers.cjs`: 4 pointers in place.

- [ ] **Step 5: Run the scenarios of Step 2 with the new text,** each until it behaves as expected, at most three rounds of tightening per scenario, and record the result under "Final result". Then run once each, because the passage they test has changed since their last run, and record it: `mismatch-own-copy-stale`, `mismatch-refreshed-early`, and the capped variant of `mismatch-during-retry`. Append each new result to that file's "Final result" section, with its date, and keep the earlier runs there. In `README.md`, take only these three out of the sentence that says which scenarios were not run with the final wording; it stays for `reviewer-writes-only-review`, `author-asks-for-round` (plain) and `announce-finish`, which this task does not rerun. Budget for this task: at most 24 headless sessions (8 baselines, 8 final runs, 3 reruns, 5 for tightening); with the 30 used so far that allows 54 in all, 14 beyond the 40 of Task 2, for work that Task 2 did not know.

- [ ] **Step 6: The install guide and the trial report.** In `review/docs/install.md`, add to the paragraph on `skill-mismatch` the limit the design names under "The install guide": a commit to the skill while a review is under way is not noticed by the reviewer, that review counts, and whoever works on the skill waits with such a commit until the round is answered or has the round repeated. Say how, as the design does: with a valid review already there, the author answers it and reopens the phase for a further round, within the phase's rounds; a refusal before any file was written is retried in the same round. In `review/docs/stage-1-trial.md`, change the row "A reviewer session that is used again after its copy changed" in the "Open" table: the rule is added, covered by the scenario `reviewer-reused-after-refresh` with Claude Code as reviewer, and not tried live with Codex as reviewer.

- [ ] **Step 7: Commit**

```bash
git add skills/external-review tests/external-review review/docs/stage-1-trial.md review/docs/install.md
git commit -m "external-review: the reviewer rereads its file for every command, a refreshed reviewer gets a new session"
```

After this commit Codex's copy is behind. Alex refreshes it, and the folders are compared, before the command for the implementation review is printed. The trial steps of Task 4 are not repeated: Step 6 of Task 4 asks for that after a fix to the skill, and here the scenario of Step 2 stands in for it, because a live repeat needs Codex as reviewer with a probe and two more refreshes. The design says so under "For the rules added after the trial".

---

## After the implementation review

The external implementation review (rounds 1 to 4, base `98d6a10`) and the spec review it reopened (rounds 9 and 10) changed the scripts beyond Tasks 1 to 5. This section records what was built, so that the plan and the code agree; the work is done and committed with the answered reviews, and there is no task left to execute here.

- **The skill root follows the call.** `scripts/state.cjs` and `scripts/check-review.cjs` take the skill folder from the path they were called with (`process.argv[1]`), not from a module's resolved location.
- **Scripts are plain files.** Before either script loads a module of the skill it checks that it and `lib/fingerprint.cjs` are at their place in that folder; `scriptsInPlace(dir)` in `lib/fingerprint.cjs` then refuses anything below `scripts/` that is a link: exit code 2, empty stdout, one line `the skill folder cannot be used: <file> is a link (<target>), and links below scripts/ are not supported`. The folder itself and the `*.md` files may be links. A link below `scripts/` that leads nowhere gives the line for a copy that cannot be read instead. An entry script that Node cannot start prints no line of its own; `reviewer.md` has a row for that (no review, Node's output word for word).
- **Module failures are one line.** A module that a script tries to load and that is missing or cannot be read gives `the skill folder cannot be read: <path> (<code>)` with exit code 2. Which modules are tried depends on the script. `scripts/state.cjs` loads in order: the hash, then `lib/request.cjs` with the comparison, then `lib/state.cjs` and the rest only for a request that was not refused; so a reviewer whose copy lacks a later module, such as `lib/config.cjs`, and whose command names another fingerprint gets `skill-mismatch` with exit code 0, and gets the error only with its own copy's fingerprint. `scripts/check-review.cjs` loads all it needs at its start.
- **The in-process entry.** `computeState(cwd, request, skillDir)` makes the same checks for its folder, requires that its own module belongs to it, and refuses when the scripts below it changed since they were loaded. The comparison starts when the state module is loaded; a module of the skill loaded earlier by the same process is outside it, and a test pins that limit.
- **The refusal is one line.** A malformed value is shown as a JSON string, with U+0085, U+2028 and U+2029 escaped; `reviewer.md` says how to pass a value with apostrophes through a shell.
- **The reread check.** `tests/external-review/scenarios/read-order.cjs` replaces the jq filter of Task 5.
- **Stated limits, with nothing to build:** an entry script or the `scripts` folder linked to an older version runs that version's checks (design, Non-goals); the install guide says so.
- **Where the tests get the skill folder.** Task 1 names `SKILL_DIR` as an export of `lib/fingerprint.cjs`. That export is gone since `ff6f135`; the tests take `SKILL_DIR` from `tests/external-review/helpers/repo.cjs`.
- **Tests** for all of these are in `tests/external-review/fingerprint.test.cjs`, `state-turns.test.cjs`, `skill-files.test.cjs` and `read-order.test.cjs`.

## Spec coverage

| Spec section | Task |
|---|---|
| The fingerprint | 1 |
| The command | 1 (option, check, messages, the reviewer's text), 2 (the author's text) |
| The author's own copy can change under it | 2 |
| What the author does with it | 2 |
| The stage 1 design | 3 |
| The install guide | 3 |
| The swapped-role trial | 4 |
| Tests: fingerprint, state script, three forms, two installed copies | 1 |
| Tests: skill text | 2 |
| Tests: scenarios, existing scenarios | 2 |
| The reviewer's copy can change under it too; the line, the error row; their tests | 5 |

## Decisions made in this plan

The spec leaves these to the builder. They are fixed here so that all tasks agree:

- SHA-256 over path, length and bytes of every regular file, sorted by relative path; 12 hex characters.
- `.DS_Store`, `Thumbs.db` and `desktop.ini` are left out of the hash, and nothing else.
- The fingerprint stands in the state output as `skill.fingerprint`, first key, in every output.
- The reviewer's option is `--skill=<value>`, always in one argument. For the author it is an error.
- The check comes before the config is read, so a mismatch is reported also where external review is off.
- A fingerprint is lowercase. A value in capitals is not one.
- When the fingerprint cannot be computed, the script exits with code 2.
- The mismatch of the trial is provoked in the plan phase.
- The reviewer's small text change is made in Task 1, together with the code it explains, so that the suite is green at every commit.
- The trial runs before the final reviews, so that their approval covers its commits.
