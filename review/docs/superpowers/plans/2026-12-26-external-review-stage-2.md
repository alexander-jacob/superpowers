# External Review Stage 2 (Automatic Mode) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** With mode `auto` for a phase, the author session starts the reviewer CLI itself through a harness script, takes a review only after a clean run, and stops with a clear message after any other run.

**Architecture:** A new script `run-reviewer.cjs` does one reviewer run: it takes a lock in the working tree's Git folder, checks under the lock that the round is due, starts `codex exec` in place, waits for its process group, and judges the run by exit code, closing line, state and a comparison of `git status` and `HEAD`. After a run that is not clean it moves the untracked review file to its log folder. The state script learns three things: the config key `timeoutMinutes`, the fallback of `auto` to `manual` for a reviewer the harness cannot start, and the problem `run-in-progress` read from the lock. Nothing is stored about how a run ended.

**Tech Stack:** Node 20, CommonJS (`.cjs`), `node:child_process`, `node:fs`, `node:test`. No dependencies.

**Spec:** [`review/docs/superpowers/specs/2026-12-26-external-review-stage-2-design.md`](../specs/2026-12-26-external-review-stage-2-design.md)

## Global Constraints

- Scripts and tests are `.cjs` (the repository's `package.json` has `"type": "module"`). Zero dependencies, built-in modules only.
- Tests run with `node --test tests/external-review/*.test.cjs` from the repository's top folder. All 404 existing tests stay green, unchanged. For a project whose phases are all `manual` or `off` the state script's JSON keeps today's form key for key.
- Everything new lives in `skills/external-review/`, `tests/external-review/` and `review/docs/`. Upstream skill files are not touched; `node review/scripts/check-pointers.cjs` still prints 4 pointers in place.
- `scripts/run-reviewer.cjs` and every new module are plain files below `scripts/`, with the same start-up checks as `state.cjs`. `scripts/lib/request.cjs` still requires only `git.cjs`.
- `SKILL.md`, `reviewer.md` and `author.md` outside its last section name no CLI (`tests/external-review/skill-files.test.cjs`). `reviewer.md` is not changed at all. `SKILL.md` stays under 20,000 bytes.
- The harness starts `codex` only. On Windows (`process.platform === 'win32'`) it starts nothing and reports `start-failed`.
- The harness never writes, repairs or deletes a review file. Its one change to a project is to move the round's untracked review file to the log folder after a run that is not clean. It never touches the index or the history.
- Fixed names from the spec: `outcome` with the values `not-started`, `start-failed`, `timed-out`, `harness-ended`, `ended`; `reason` with `no-round-due`, `run-in-progress`; `clean`; `changed`; `moved`; the problem code `run-in-progress`; the config key `timeoutMinutes`, a whole number of 1 or more, default 30.
- The closing line is `Review <round> of the <phase>: <verdict>. P0: <n>, P1: <n>, P2: <n>, P3: <n>.` Marks of emphasis around its parts are ignored; everything else has to fit.
- Skill text is written with `superpowers:writing-skills`. Where that skill asks for test sessions with subagents, run headless sessions as `tests/external-review/scenarios/README.md` describes instead.
- All work happens in `/home/alex/projects/alex/superpowers` on the branch `review`, not in a linked worktree: Codex copies the plugin from that checkout.
- Every change below `skills/external-review/` changes the fingerprint. Before a command for an external review of this feature is printed or the trial starts, Codex's copy has to equal the checkout (`diff -rq skills/external-review ~/.codex/plugins/cache/superpowers-dev/superpowers/7.1.0/skills/external-review`). The refresh is `codex plugin remove superpowers@superpowers-dev`, then `codex plugin add superpowers@superpowers-dev`, and Alex runs it, always. When the copies differ, say so, name the two commands and wait.
- The harness is built for Linux and macOS and tested on Linux within this stage. The macOS run is not part of this stage (Alex's decision, 2026-12-26: he has no Mac, and someone he knows will run the tests on one later). The trial report and `install.md` record macOS as not tested, and name the tests of process groups, signals and file moves as unverified there.
- Nothing is pushed.

## Review Focus

- A document or review path with a space or a non-ASCII character: `git status` quotes such paths, and the run must still be clean when the review file is the only new line. Test in Task 4.
- A reviewer that prints many megabytes: the harness streams the output to the log folder and must neither buffer it nor fail; the result carries only the end of the error output. Test in Task 6.
- A lock file that is empty or not JSON, after a crash or an edit by hand: the state script reports `run-in-progress` with the file's path and does not throw. Test in Task 2.
- A last message with CRLF line endings, trailing spaces, or text before and after the closing line: the line is still found once. Test in Task 3.
- A call from a subfolder of the project, by `-C` or by the working directory: the reviewer is started in the top folder and the review path is found. Test in Task 4.

## File Structure

| File | Responsibility |
|---|---|
| `skills/external-review/scripts/lib/reviewers.cjs` (new) | One entry per reviewer CLI the harness can start: its command prefix and its argument list. |
| `skills/external-review/scripts/lib/lock.cjs` (new) | The lock file of a working tree: take, release, read whether a live one is there. |
| `skills/external-review/scripts/lib/closing-line.cjs` (new) | Finds the reviewer's closing line in a last message. |
| `skills/external-review/scripts/lib/harness.cjs` (new) | One reviewer run from lock to result. |
| `skills/external-review/scripts/run-reviewer.cjs` (new) | The command: start-up checks, arguments, prints the result. |
| `skills/external-review/scripts/lib/config.cjs` | `timeoutMinutes`. |
| `skills/external-review/scripts/lib/state.cjs` | Timeout and fallback in the output, `run-in-progress`. |
| `tests/external-review/helpers/fake-codex.cjs` (new) | The stand-in for `codex`. |
| `tests/external-review/helpers/auto-project.cjs` (new) | The fixture and the queries that the harness tests share. |
| `tests/external-review/fake-codex.test.cjs` (new) | Shows that the stand-in delivers two rounds. |
| `tests/external-review/{reviewers,lock,closing-line,harness-start,harness-runs,harness-cut-short}.test.cjs` (new) | Script tests. |
| `skills/external-review/author.md`, `SKILL.md`, `review/docs/install.md` | The texts. |
| `tests/external-review/scenarios/auto-*.md` (new), `scenarios/README.md` | Headless scenarios. |
| `review/docs/stage-2-trial.md` (new) | The trial report. |

---

### Task 1: `timeoutMinutes`, and `auto` falls back for a reviewer that cannot be started

**Files:**
- Create: `skills/external-review/scripts/lib/reviewers.cjs`
- Modify: `skills/external-review/scripts/lib/config.cjs`, `skills/external-review/scripts/lib/state.cjs`
- Test: `tests/external-review/reviewers.test.cjs` (new), `tests/external-review/config.test.cjs`, `tests/external-review/state-turns.test.cjs`

**Interfaces:**
- Produces: `reviewers.cjs` exports `canStart(cli: string): boolean` and `reviewerCommand(cli, { top, model, effort, lastMessageFile, prompt }): { file: string, args: string[], prefix: string }`. For `codex`: `file` `'codex'`, `prefix` `'$'`, `args` `['exec', '--cd', top, '--sandbox', 'workspace-write', ...(model !== undefined ? ['--model', model] : []), ...(effort !== undefined ? ['--effort', effort] : []), '--json', '--output-last-message', lastMessageFile, prompt]`. `prefixOf(cli): string`. In all three functions `cli` is the reviewer's CLI, `state.reviewer.cli`, never the author's. A setting is passed as it stands, also an empty string, which the config accepts: only `undefined` leaves the option out.
- Produces: `parseConfig` result `config.timeoutMinutes: number` (default 30). State output `config.timeoutMinutes` and `phases.<phase>.fallback: string`, both only as described below.

- [ ] **Step 1: Write the failing tests**

`reviewers.test.cjs`:

```js
test('codex can be started, claude cannot', () => {
  assert.equal(canStart('codex'), true);
  assert.equal(canStart('claude'), false);
});
test('the codex command, with and without model and effort', () => {
  const base = { top: '/p', lastMessageFile: '/l/last-message.txt', prompt: '$x review spec a.md abc skill=0123456789ab' };
  assert.deepEqual(reviewerCommand('codex', base).args,
    ['exec', '--cd', '/p', '--sandbox', 'workspace-write', '--json', '--output-last-message', '/l/last-message.txt', base.prompt]);
  assert.deepEqual(reviewerCommand('codex', { ...base, model: 'm', effort: 'high' }).args.slice(5, 9),
    ['--model', 'm', '--effort', 'high']);
  assert.deepEqual(reviewerCommand('codex', { ...base, model: '', effort: '' }).args.slice(5, 9),
    ['--model', '', '--effort', '']);
  assert.deepEqual(reviewerCommand('codex', { ...base, effort: 'high' }).args.slice(5, 7), ['--effort', 'high']);
  assert.throws(() => reviewerCommand('claude', base));
  assert.throws(() => prefixOf('claude'));
  assert.equal(reviewerCommand('codex', base).file, 'codex');
  assert.equal(prefixOf('codex'), '$');
});
```

`config.test.cjs`:

```js
test('timeoutMinutes defaults to 30 and takes a whole number of 1 or more', () => {
  assert.equal(parsed({}).timeoutMinutes, 30);
  assert.equal(parsed({ timeoutMinutes: 5 }).timeoutMinutes, 5);
  for (const bad of [0, -1, 1.5, '30', null]) {
    assert.match(assertInvalid(JSON.stringify({ timeoutMinutes: bad })), /timeoutMinutes must be a whole number of 1 or more/);
  }
});
```

`state-turns.test.cjs`:

```js
test('auto: the timeout is reported only when a phase is set to auto', () => {
  assert.equal('timeoutMinutes' in askSpec(project(), { cli: 'claude' }).config, false);
  assert.equal('timeoutMinutes' in askSpec(project({ config: { timeoutMinutes: 5 } }), { cli: 'claude' }).config, false);
  const auto = askSpec(project({ config: { mode: { plan: 'auto' }, timeoutMinutes: 5 } }), { cli: 'claude' });
  assert.equal(auto.config.timeoutMinutes, 5);
  assert.deepEqual(modes(auto), ['manual', 'auto', 'manual']);
  assert.equal('fallback' in auto.phases.plan, false);
});
test('auto: with a reviewer that cannot be started the phase is reported as manual', () => {
  const s = askSpec(project({ config: { mode: 'auto' } }), { cli: 'codex' });
  assert.deepEqual(modes(s), ['manual', 'manual', 'manual']);
  assert.equal(s.config.mode.spec, 'auto');
  assert.equal(s.phases.spec.fallback, 'automatic mode is not available with claude as the reviewer');
  assert.equal('fallback' in askSpec(project(), { cli: 'codex' }).phases.spec, false);
});
test('auto: an opted-out change and a disabled project have no fallback', () => {
  const optedOut = askSpec(project({ config: { mode: 'auto' }, spec: `# Foo\n\n${OPT_OUT_LINE}\n` }), { cli: 'codex' });
  assert.deepEqual(modes(optedOut), ['off', 'off', 'off']);
  assert.equal(optedOut.turn, 'none');
  const disabled = askSpec(project({ config: { mode: 'auto', enabled: false } }), { cli: 'codex' });
  for (const state of [optedOut, disabled]) {
    for (const phase of PHASES) assert.equal('fallback' in state.phases[phase], false);
  }
});
```

- [ ] **Step 2: Run them and see them fail**

Run: `node --test tests/external-review/reviewers.test.cjs tests/external-review/config.test.cjs tests/external-review/state-turns.test.cjs`
Expected: the new tests FAIL (module not found, `timeoutMinutes` unknown key, `fallback` undefined).

- [ ] **Step 3: Implement**

- `reviewers.cjs` as in Interfaces. An unknown CLI makes `reviewerCommand` and `prefixOf` throw.
- `config.cjs`: add `timeoutMinutes` to `KEYS`, a reader with the message `timeoutMinutes must be a whole number of 1 or more`, and the default 30.
- `state.cjs`, `describeConfig`: add `timeoutMinutes` to the result only when `Object.values(config.mode).includes('auto')`.
- `state.cjs`: the fallback is applied in `completeState` **after** the opt-out is decided, not in `describePhase`: for each phase whose mode is still `auto` then, when `request.role` is `author`, `request.cli` is given and `canStart(reviewerFor(config, request.cli).cli)` is false, set the mode to `manual` and add `fallback` with the text of the test. A phase that is `off`, by the config, by a disabled project or by the opt-out line, never has a `fallback` key.

- [ ] **Step 4: Run all tests**

Run: `node --test tests/external-review/*.test.cjs`
Expected: PASS, the 404 earlier tests among them.

- [ ] **Step 5: Commit**

```bash
git add -- skills/external-review/scripts/lib/reviewers.cjs skills/external-review/scripts/lib/config.cjs skills/external-review/scripts/lib/state.cjs tests/external-review/reviewers.test.cjs tests/external-review/config.test.cjs tests/external-review/state-turns.test.cjs
git commit -m "external-review: timeoutMinutes, and auto falls back to manual for a reviewer that cannot be started" -- skills/external-review tests/external-review
```

---

### Task 2: The lock, and `run-in-progress` in the state script

**Files:**
- Create: `skills/external-review/scripts/lib/lock.cjs`
- Modify: `skills/external-review/scripts/lib/state.cjs`
- Test: `tests/external-review/lock.test.cjs` (new), `tests/external-review/state-turns.test.cjs`, `tests/external-review/skill-files.test.cjs`

**Interfaces:**
- Produces, from `lock.cjs`:
  - `lockFile(top: string): string`: `<git rev-parse --absolute-git-dir>/external-review.lock`.
  - `takeLock(top): { file, pid, started } | null`: `null` when a live lock is there, or when another caller is replacing a dead one at this moment. `started` is an ISO time string.
  - `releaseLock(lock): void`: removes the file only if it still holds this process's id.
  - `liveLock(top): { file, pid: number | null, started: string | null } | null`: the lock when its process runs, or when the file cannot be read as a lock (`pid` and `started` are then `null`); `null` when there is none or its process is gone. A claim file (below) that is older than 10 seconds is reported like a lock that cannot be read, with the claim's path as `file`.
  - `claimFile(top): string`: `<lock file>.claim`.
- Produces: the request field `ownLockPid?: number`, not an option of `state.cjs`, with which `computeState` leaves a lock of that process out of account.

- [ ] **Step 1: Write the failing tests**

`lock.test.cjs`:

```js
test('take, read and release', () => {
  const r = makeRepo();
  const lock = takeLock(r.dir);
  assert.equal(lock.pid, process.pid);
  assert.equal(lock.file, path.join(r.dir, '.git/external-review.lock'));
  assert.deepEqual(liveLock(r.dir), lock);
  assert.equal(takeLock(r.dir), null);
  releaseLock(lock);
  assert.equal(liveLock(r.dir), null);
  assert.equal(r.git('status', '--porcelain'), '');
});
test('a lock of a dead process is not live and is replaced', () => {
  const r = makeRepo();
  fs.writeFileSync(lockFile(r.dir), JSON.stringify({ pid: deadPid(), started: '2026-12-26T10:00:00.000Z' }));
  assert.equal(liveLock(r.dir), null);
  assert.equal(takeLock(r.dir).pid, process.pid);
});
test('an empty or broken lock file counts as live and is named', () => {
  const r = makeRepo();
  for (const text of ['', '{', '{"pid":"x"}']) {
    fs.writeFileSync(lockFile(r.dir), text);
    assert.deepEqual(liveLock(r.dir), { file: lockFile(r.dir), pid: null, started: null });
    assert.equal(takeLock(r.dir), null);
  }
});
test('a linked worktree has a lock of its own', () => {
  const r = makeRepo();
  const other = r.addWorktree('side');
  const lock = takeLock(r.dir);
  assert.equal(liveLock(other.dir), null);
  assert.notEqual(lockFile(other.dir), lock.file);
});
test('release leaves a lock that another process took', () => { /* overwrite the file with another live pid, release, file still there */ });
test('two processes that saw the same dead lock: one gets the lock', async () => {
  // Write a dead lock. Start two child processes that each call takeLock(top, { beforeReplace }) where beforeReplace
  // waits for a barrier file; both have read the dead lock when the barrier is lifted.
  // Exactly one child prints a lock, the other prints null; the lock file holds the winner's pid; no claim file is left.
});
test('a claim that is in the way: no lock is taken, and an old one is reported', () => {
  const r = makeRepo();
  fs.writeFileSync(lockFile(r.dir), JSON.stringify({ pid: deadPid(), started: '2026-12-26T10:00:00.000Z' }));
  fs.writeFileSync(claimFile(r.dir), '');
  assert.equal(takeLock(r.dir), null);
  assert.equal(liveLock(r.dir), null);                       // a fresh claim says nothing yet
  const old = new Date(Date.now() - 11000);
  fs.utimesSync(claimFile(r.dir), old, old);
  assert.deepEqual(liveLock(r.dir), { file: claimFile(r.dir), pid: null, started: null });
});
```

`deadPid()` spawns `node -e ""` with `spawnSync` and returns its pid.

`state-turns.test.cjs`:

```js
test('run-in-progress: a live lock is reported to the author, whatever else the state is', () => {
  const r = project({ plans: [PLAN] });
  const lock = takeLock(r.dir);
  for (const state of [askSpec(r), askPlan(r)]) {
    const [problem] = state.problems.filter((p) => p.code === 'run-in-progress');
    assert.match(problem.message, new RegExp(`started at ${lock.started.replace(/[.]/g, '\\.')}`));
    assert.ok(problem.message.includes(lock.file));
  }
  writeReview(r, 'spec', SPEC, 1);
  assert.ok(codes(askSpec(r)).includes('run-in-progress'));
  assert.deepEqual(codes(askSpec(r, { ownLockPid: process.pid })), []);
  assert.equal(codes(computeState(r.dir, { role: 'reviewer', phase: 'spec', document: SPEC, commit: r.head(), skill: ownSkill })).includes('run-in-progress'), false);
  releaseLock(lock);
  assert.deepEqual(codes(askSpec(r)), []);
});
test('run-in-progress: a lock of a dead process is not reported, a broken one is', () => { /* as in lock.test, through askSpec */ });
test('run-in-progress: reported without a config, with an invalid one, a disabled project and an opt-out', () => {
  // for each of the four: take the lock, ask as the author, codes include 'run-in-progress'; release, and they do not
});
test('run-in-progress: a run that ends while the state is read leaves no review in the state', () => {
  // maxCycles.spec 1, a live lock of a child process, and a valid changes-required review in place.
  // Replace fs.readFileSync for one computeState call (t.mock.method): right after its first read of the review file,
  // move that file out of the project and remove the lock, in that order, then return what was read.
  // The state has turn 'reviewer', round 1, review null, used 0 and no problem: neither 'cap-reached' nor 'run-in-progress'.
});
test('run-in-progress: a whole run between the two looks leaves no review in the state', () => {
  // maxCycles.spec 1, no lock at the start. Replace fs.readdirSync and fs.readFileSync for one computeState call:
  // before the folder of the spec is listed, write a live lock and a valid changes-required review; right after the first
  // read of that review, move the file out and remove the lock. Both looks for a lock see none.
  // The state has turn 'reviewer', round 1, review null, used 0 and no problem.
});
test('a review that vanishes between the listing and the read is not reported as invalid', () => {
  // No lock and no review at the start, so that neither look for a lock can cause the retry. Replace fs.readdirSync for
  // one computeState call: just before the folder of the spec is listed, write a live lock and a valid review; right
  // after that listing, and before the review is read, move the review out and remove the lock.
  // The state has turn 'reviewer', round 1, no review and no problem. Without the rule for a missing file the same
  // timing gives 'review-invalid', which the test would catch.
  // Control: an empty file at the path that stays there gives 'review-invalid' in one attempt.
});
test('a review that is only in HEAD is not read twice for this', () => {
  // an unanswered review committed and removed from the working tree: one computeState call returns turn 'author' and a
  // valid review, as today, and does not loop (count the calls of the inner read with t.mock)
});
test('run-in-progress: a lock and a review that appear while the state is read are not missed', () => {
  // Replace fs.readdirSync for the length of one computeState call (t.mock.method): on its first call for the folder of
  // the spec, write the lock of a live child process and a valid review into place, then call the real function.
  // The state has turn 'author' and a valid review, and codes include 'run-in-progress'.
});
```

`skill-files.test.cjs`: add `'run-in-progress'` to `CODES`. The test "every problem code … appears in author.md or reviewer.md" then fails until Task 7; mark that one test with `{ todo: 'author.md explains run-in-progress in Task 7' }` and remove the mark there.

- [ ] **Step 2: Run them and see them fail**

Run: `node --test tests/external-review/lock.test.cjs tests/external-review/state-turns.test.cjs`
Expected: FAIL, `lock.cjs` not found.

- [ ] **Step 3: Implement `lock.cjs` and the check**

- A lock is written whole to a temporary file beside it and put in place with `fs.linkSync`, which fails when the lock exists; the temporary file is removed in every case. So a lock is never read half-written, and two calls cannot both create one.
- A process is alive when `process.kill(pid, 0)` does not throw, or throws `EPERM`.
- `takeLock` on an existing lock whose process is gone replaces it under a claim, so that two callers who saw the same dead lock cannot both remove a lock: create the claim file with the flag `wx`; if that fails with `EEXIST`, return `null`. Under the claim, read the lock again; only if it is still there and its process is still gone, unlink it and put the own lock in place with `linkSync`; if it is now another caller's live lock, return `null`. Remove the claim in a `finally`. A claim is never removed by anyone but its creator: one that a crash left behind is reported by `liveLock` after 10 seconds, and Alex removes it. `takeLock(top, { beforeReplace })` takes a function that is called after the dead lock was read and before the claim is created; only the test uses it.
- `state.cjs`: rename the present `completeState` to an inner function and make `completeState` a wrapper, for `request.role === 'author'` only; for the reviewer it calls the inner function and nothing else. The wrapper looks for a foreign lock (`liveLock(top)` not `null` and its `pid` not `request.ownLockPid`) **before** the inner function and **after** it. The inner function works on a copy of the opened state (`structuredClone(opened.state)` with a `report` of its own), so that it can be run again. Then: a lock after the read is reported as `run-in-progress`. A lock that was there before and is gone after means that a run ended while the state was read, and what was read may be a review that this run has just moved away: the snapshot is thrown away and the whole is done again, up to five times, after which `run-in-progress` is reported with `reviewer runs are starting and ending; ask again`. No lock before and none after does not yet prove that no run came and went in between, with its review read under its lock and moved away before the second look. So the inner function also returns what it read of the waiting review from the working tree, `pending: { file, text } | null` (`null` when no review waits or when the text came from `HEAD`), and before the wrapper returns a state without a lock it reads that file again: if it is gone or its text differs, the snapshot is thrown away and read again, within the same bound of five. A review that was read from `HEAD` because the working copy was absent needs no such look. There is a third case: a review file was listed, and when the inner function came to read it, it was neither in the working tree nor in `HEAD`, so that it read the empty text and would report `review-invalid`. `pending` then says so (`text: null`, `missing: true`), and when the path is still absent at the second look the snapshot is thrown away and read again, within the same bound. An empty file that is still there keeps its `review-invalid`. The check after the read also holds for a missing config, an invalid one, a disabled project and an opt-out. The messages: `a reviewer run started at <started> is in progress in this working tree (lock <file>, process <pid>)`, and for a lock or claim that cannot be read `the lock <file> cannot be read; if no reviewer is running, remove it`.

- [ ] **Step 4: Run all tests**

Run: `node --test tests/external-review/*.test.cjs`
Expected: PASS, one test reported as todo.

- [ ] **Step 5: Commit**

```bash
git add -- skills/external-review/scripts/lib/lock.cjs skills/external-review/scripts/lib/state.cjs tests/external-review/lock.test.cjs tests/external-review/state-turns.test.cjs tests/external-review/skill-files.test.cjs
git commit -m "external-review: the harness lock, and the state script reports run-in-progress" -- skills/external-review tests/external-review
```

---

### Task 3: The closing line

**Files:**
- Create: `skills/external-review/scripts/lib/closing-line.cjs`
- Test: `tests/external-review/closing-line.test.cjs` (new)

**Interfaces:**
- Produces: `closingLines(message: string): Array<{ round: number, phase: string, verdict: string, open: { P0, P1, P2, P3 } }>`, one entry per line of the message that is a closing line.

- [ ] **Step 1: Write the failing tests**

```js
const LINE = 'Review 2 of the plan: changes-required. P0: 0, P1: 0, P2: 1, P3: 1.';
const PARSED = { round: 2, phase: 'plan', verdict: 'changes-required', open: { P0: 0, P1: 0, P2: 1, P3: 1 } };
test('plain, and with marks of emphasis', () => {
  for (const line of [LINE,
    'Review 2 of the plan: **changes-required**. P0: 0, P1: 0, P2: 1, P3: 1.',
    '**Review 2 of the plan: changes-required.** P0: 0, P1: 0, P2: 1, P3: 1.',
    'Review 2 of the plan: `changes-required`. P0: 0, P1: 0, P2: 1, P3: 1.',
    '_Review 2 of the plan: changes-required. P0: 0, P1: 0, P2: 1, P3: 1._',
    'Review 2 of the plan: ***changes-required***. P0: 0, P1: 0, P2: 1, P3: 1.',
    'Review 2 of the plan: **_changes-required_**. P0: 0, P1: 0, P2: 1, P3: 1.',
    '**Review 2 of the plan: _changes-required_**. P0: 0, P1: 0, P2: 1, P3: 1.',       // two spans end together
    '**_Review 2 of the plan: changes-required_. P0: 0, P1: 0, P2: 1, P3: 1.**']) {    // two spans start together
    assert.deepEqual(closingLines(line), [PARSED]);
  }
});
test('inside a longer message, with CRLF and trailing spaces', () => {
  assert.deepEqual(closingLines(`Done.\r\n\r\n${LINE}  \r\nWritten to docs/x.md.\r\nTell the author session that the review is done.\r\n`), [PARSED]);
});
test('twice is two', () => assert.equal(closingLines(`${LINE}\n${LINE}`).length, 2));
test('the plain line and a nested-emphasis one together are two', () => {
  for (const nested of ['Review 2 of the plan: ***changes-required***. P0: 0, P1: 0, P2: 1, P3: 1.',
    '**Review 2 of the plan: _changes-required_**. P0: 0, P1: 0, P2: 1, P3: 1.',
    '**_Review 2 of the plan: changes-required_. P0: 0, P1: 0, P2: 1, P3: 1.**']) {
    assert.equal(closingLines(`${LINE}\n${nested}`).length, 2, nested);
  }
});
test('a mark inside a word, or one without its partner, is no emphasis', () => {
  for (const text of ['Review 2 of the plan: changes-requi_red. P0: 0, P1: 0, P2: 1, P3: 1.',
    'Review 1 of the spec: appro_ved. P0: 0, P1: 0, P2: 0, P3: 0.',
    'Review 2 of the plan: **changes-required. P0: 0, P1: 0, P2: 1, P3: 1.',
    'Review 2 of the plan: changes-required*. P0: 0, P1: 0, P2: 1, P3: 1.',
    'Review 2 of the plan: changes-required. P0: 0, P1: 0, P2: 1*, P3: 1.',
    'Review 2 of the plan: changes-required. P0: 0, P1: 0, P2: *1, P3: 1.',
    'Review 2 of the plan: **changes-required__. P0: 0, P1: 0, P2: 1, P3: 1.',
    'Review 2 of the plan: **_changes-required**_. P0: 0, P1: 0, P2: 1, P3: 1.',
    'Re*view 2 of the plan: changes-required. P0: 0, P1: 0, P2: 1, P3: 1.']) {
    assert.deepEqual(closingLines(text), [], text);
  }
});
test('everything else has to fit', () => {
  for (const text of ['', 'skill-mismatch: this CLI runs external-review 81c2d07e55aa, the command expects 3f9a2c1b04de.',
    'Review 2 of the plan: changes-required.', 'Review two of the plan: approved. P0: 0, P1: 0, P2: 0, P3: 0.',
    'Review 2 of the code: approved. P0: 0, P1: 0, P2: 0, P3: 0.', 'Review 2 of the plan: fine. P0: 0, P1: 0, P2: 0, P3: 0.',
    `Summary: ${LINE}`, 'Review 2 of the plan: approved. P0: 0, P1: 0, P2: 0.']) {
    assert.deepEqual(closingLines(text), []);
  }
});
```

- [ ] **Step 2: Run and see them fail**

Run: `node --test tests/external-review/closing-line.test.cjs`
Expected: FAIL, module not found.

- [ ] **Step 3: Implement `closingLines`**

Per line, trimmed. A **run** is a longest stretch of the characters `*`, `_` and backtick. A run opens when it stands at the start of the line or after a space, and a character other than a space follows it. A run closes when a character other than a space stands before it, and the end of the line, a space, or one of `.` `,` `:` follows it. The edges are checked per run, and the marks are matched one character at a time, so that one closing run can end several spans that were opened in different places, and the other way round. Walk the line once with a stack of characters: an opening run pushes its characters from left to right; a closing run is read from left to right, and each of its characters has to equal the top of the stack and pops it. A run that neither opens nor closes, a character that does not fit or meets an empty stack, and a stack that is not empty at the end mean that the line is no closing line. Otherwise remove the runs and match the whole rest against the form in Global Constraints, with the phases `spec`, `plan`, `implementation` and the verdicts `approved`, `changes-required`.

- [ ] **Step 4: Run** `node --test tests/external-review/closing-line.test.cjs` — Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -- skills/external-review/scripts/lib/closing-line.cjs tests/external-review/closing-line.test.cjs
git commit -m "external-review: find the reviewer's closing line in a last message" -- skills/external-review/scripts/lib/closing-line.cjs tests/external-review/closing-line.test.cjs
```

---

### Task 4: The harness starts a round and reports a clean run

**Files:**
- Create: `skills/external-review/scripts/lib/harness.cjs`, `skills/external-review/scripts/run-reviewer.cjs`, `tests/external-review/helpers/fake-codex.cjs`
- Create: `tests/external-review/helpers/auto-project.cjs`
- Test: `tests/external-review/fake-codex.test.cjs` (new), `tests/external-review/harness-start.test.cjs` (new)

**Interfaces:**
- Consumes: `computeState`, `takeLock`, `releaseLock`, `reviewerCommand`, `prefixOf`, `closingLines`, `parseReview` and `isAnswered` (`review-file.cjs`), `fingerprint`. `firstCommit` of `state-checks.cjs` is not used and not changed: it leaves out additions on merged branches, which is right for what it serves and wrong here.
- Produces: `harness.cjs` also exports `addedBy(top, file): string | null`, the id of a commit in the history of `HEAD` that added the path, also on a merged branch and also when a merge commit itself added it: the last line of `git --literal-pathspecs log --full-history --diff-merges=separate --root --no-patch --no-follow --no-show-signature --diff-filter=A --format=%H HEAD -- <file>`, or `null`. `--diff-merges=separate` and `--root` are named so that the settings `log.diffMerges` and `log.showRoot` of a repository cannot switch them off. A merge is then listed once per parent; the last line is one id all the same.
- Produces: `harness.cjs` exports `async runReviewer(cwd, request, options): Promise<Result>`.
  - `request`: `{ cli, phase, document, commit? , base?, head?, extraRounds? }`, the author's request without `role`.
  - `options`: `{ skillDir, env = process.env, tmpdir = os.tmpdir(), timeoutMs?, pollMs = 200 }`. `timeoutMs` and `tmpdir` are for tests; without `timeoutMs` the config's `timeoutMinutes` counts.
  - `Result` always has `outcome`. For `not-started`: `reason`, `state`, and when they apply `headMoved: { requested, head }` (full ids) and `reviewPath: { path, found: string[] }` with entries `'working tree'`, `'index'`, `'commit <full id>'`. For every started run: `phase`, `round`, `reviewFile`, `clean`, `reasons: Array<{ code, message }>`, `exit: { code, signal }`, `lastMessage: string | null`, `errorOutput: string` (at most the last 4000 characters), `logFolder`, `changed`, `moved: string | null`. `changed` is `{ status: Array<{ line, change: 'added' | 'removed' }>, head: { from, to } | null, branch: { from, to } | null, review: { path, index: boolean, commit: string | null } | null }`, and counts as empty when `status` is empty and the other three are `null`.
- Produces: `fake-codex.cjs` exports `fakeCodex(...behaviors): { env, dir, argv(n), calls(), pids(), killAll(), cleanup }`. It makes a temporary folder `dir` outside every fixture with an executable `codex` (a Node script) and a file `behaviors.json`, and returns an `env` with that folder first on `PATH` and `FAKE_CODEX_DIR` set. Each call of the stand-in takes the next behavior of the list, by a counter file in `dir`; a call beyond the list writes `no behavior left` to its error output and exits 99. It writes its argument list to `dir/argv-<n>.json` and its process id, which is its group id, to `dir/pid-<n>`; `argv(n)` reads the one, `pids()` the others, `calls()` is the number so far, and `killAll()` sends `SIGKILL` to every recorded group and waits until none is left. Every test that leaves a stand-in waiting registers `killAll` as its cleanup before it does anything that could fail.
  - The stand-in works out the request **when it is called**, not when the test is set up: it reads `--cd` and `--output-last-message`, takes phase, document, commits and `skill=` from the prompt, and asks `state.cjs --role reviewer` of the checkout under test for `round` and `reviewFile`, as a real reviewer does. So a second call after the author's response commit gets round 2 at the new commit.
  - A behavior is an object, done in this order: `stdoutBytes` (write that many bytes); `ignoreSigterm` (install an empty handler); `waitBefore: file` (write `dir/ready-<n>`, then wait until the file exists, for at most `maxMs`); `review` (see below); `edit: { path, text }`; `remove: path`; `stage: [paths]`; `commit: [paths]`; `git: [[args]]`; `breakFile: <absolute path>` (replace that file by a link that leads nowhere); `removeLogFolder: true` (remove the folder of `--output-last-message`); `child: { delayMs, edit, detached }` (start a process that edits later); `waitFor: file` (wait until the file exists, and for at most `maxMs`, default 30000, so that a stand-in nobody releases ends by itself); `sleepMs`; `lastMessage`; `stderr`; then `exit` (a code, default 0) or `signal`.
  - `review` is `false` (write none), a literal `{ path, text }`, or `{ verdict = 'approved', findings = [], upheld = [], response, base }`: the stand-in then renders the file with `reviewText` for the phase, round and commit of the call, at `reviewFile`, and from round 2 on with a recheck table that marks every finding of the previous review, read from `HEAD`, as `resolved`, or as `open: N` for the ids in `upheld`.
  - `lastMessage` is `undefined` (the correct closing line for the review that was rendered, followed by `Written to <reviewFile>.`), `null` (write no file), or a string in which `{line}` stands for the correct closing line.
- Produces: `auto-project.cjs` exports `SPEC`, `PLAN`, `CONFIG`, `autoProject({ config, plans, spec })` (a repository with a committed `README.md`, the config with `mode: 'auto'` merged with `config`, the spec and the plans), `ask(r, phase, document, extra)`, `askSpec`, `askPlan`, `codes(state)`, `specReviewPath(round)`, and `run(r, fake, extra, options)`, which calls `runReviewer(r.dir, { cli: 'claude', phase: 'spec', document: SPEC, commit: r.head(), ...extra }, { skillDir: SKILL_DIR, env: fake.env, ...options })`. The helpers inside `state-turns.test.cjs` stay where they are and are not shared: that file is not rearranged.
- Produces: `run-reviewer.cjs --cli <cli> --phase <phase> --document <path> (--commit <id> | --base <id> --head <id>) [--extra-rounds <n>] [-C <dir>]`. Prints the result as JSON and exits 0; prints `run-reviewer.cjs: <message>` and exits 2 for a wrong call or an unreadable skill folder.

The decisions of `runReviewer`, in the order of the spec's steps:

1. The author's CLI is required: without `cli` the call is a wrong call. `takeLock(top)`; `null` gives `{ outcome: 'not-started', reason: 'run-in-progress', state }`, where `state` is the author's state.
2. Under the lock: `computeState(top, { role: 'author', ...request, ownLockPid: process.pid })`. A request without a commit (or without base and head) is a wrong call. Go on only when the requested commit (the head, for the implementation) equals `HEAD`, `config.status` is `ok`, `phases[phase].mode` is `auto`, `turn` is `reviewer`, `state.phase` is the requested phase, `problems` is empty, and the review path is free: nothing at the path in the working tree (`lstat`, so a folder or a link counts too), no index entry (`git ls-files -- <path>` with `--literal-pathspecs`), and `addedBy` is `null`. Otherwise release the lock and return `not-started` with `no-round-due`. The reviewer's CLI is `state.reviewer.cli` from here on, with `state.reviewer.model` and `state.reviewer.effort`.
3. Note `HEAD` (full id), the branch as the full reference (`git symbolic-ref -q HEAD`, such as `refs/heads/main`, `null` when detached; `changed.branch` holds full references, and only a message shortens them), and the records of `git status --porcelain=v1 -z --untracked-files=all`, read as bytes: the harness calls Git for this with `encoding: 'buffer'` and keeps each record as a byte string (`toString('latin1')`), because a path need not be valid UTF-8 and two different paths can decode to the same text. Only for showing a record in `changed` is it decoded, as UTF-8 when it is valid, and otherwise with every byte from 0x80 on written as `\xNN`.
4. The log folder has to lie outside the working tree. Compare `fs.realpathSync.native(tmpdir)` with `fs.realpathSync.native(top)` before anything is created: when the temporary folder is the top folder or lies below it, release the lock and return `start-failed` with the error `the temporary folder <path> lies inside the project; set TMPDIR to a folder outside it`. Otherwise make the log folder with `fs.mkdtempSync(path.join(root, 'external-review-run-'))`, where `root` is that same real path of the temporary folder and not the path as it was given: the two can name different folders, as with `<top>/link/..` when `link` leads outside. Every log path, also the one passed to the reviewer, is built from the folder that `mkdtempSync` returns. Anything that fails from here until the reviewer has a process id, the real path of a temporary folder that does not exist, the log folder, the two log files, or a `spawn` that throws at once as for a model with a NUL character, is `start-failed` with the error: close what was opened, release the lock, move nothing, return the result. None of these is a wrong call. The prompt is `${prefixOf(state.reviewer.cli)}superpowers:external-review review <phase> <document> <commits> skill=<fingerprint>`, where `<document>` is the path as the state reports it, `<commits>` is `git rev-parse --short <commit>` or `<short base>..<short head>`, and the fingerprint is that of `skillDir`. Spawn with `cwd: top`, `detached: true`, `stdio: ['ignore', <file events.jsonl>, <file stderr.txt>]`, and `--output-last-message <logFolder>/last-message.txt`.
5. Wait until the child has exited and `process.kill(-pid, 0)` throws `ESRCH`, polling every `pollMs`.
6. Judge the run (Tasks 5 and 6 add the other reasons). Clean when: exit code 0; exactly one closing line, for this round and phase, with the verdict and counts of the review file's header; the state after the run has the phase, round and review file of step 2, `turn` `author` and `review.valid`; the file is not `isAnswered`; `HEAD` and branch as noted; and the status records after the run differ from those before it in exactly one added record, `?? <review file>`. When that record is missing although the review is there as an untracked file, which is when `git --literal-pathspecs ls-files --others -z -- <path>` names it, as under an ignore rule, the run is not clean (reason `review-not-listed`, Task 5). A review that the reviewer staged or committed is tracked, is not named by that query, and gets `project-changed` and never this reason. Why an unlisted review cannot be clean: the author could not commit its response, because `git add` refuses an ignored file.
8. Release the lock and return the result.

- [ ] **Step 1: Write the failing tests**

First `fake-codex.test.cjs`, which shows that the stand-in can carry a loop before anything relies on it:

```js
test('two calls deliver two rounds, each for the commit it is called with', () => {
  const r = autoProject();
  const fake = fakeCodex({ review: { verdict: 'changes-required', findings: [P2] } }, { review: {} });
  callFake(r, fake, 'spec', SPEC, r.head());                       // spawnSync('codex', [...], { env: fake.env })
  assert.equal(askSpec(r).review.verdict, 'changes-required');
  answer(r, specReviewPath(1), [{ finding: 1, decision: 'fixed' }]); // appends a response and commits review and spec
  const first = fs.readFileSync(path.join(r.dir, specReviewPath(1)), 'utf8');
  callFake(r, fake, 'spec', SPEC, r.head());
  const state = askSpec(r);
  assert.deepEqual([state.round, state.turn, state.review.valid, state.review.verdict], [2, 'author', true, 'approved']);
  assert.deepEqual(codes(state), []);
  assert.equal(fs.readFileSync(path.join(r.dir, specReviewPath(1)), 'utf8'), first);
  assert.equal(fake.calls(), 2);
  assert.ok(fake.argv(2).at(-1).includes(` ${r.head()} skill=`));
  assert.equal(spawnSync('codex', [], { env: fake.env }).status, 99);
});
```

Then `harness-start.test.cjs`, with `autoProject`, `run` and the queries from `helpers/auto-project.cjs`. `LINE(round, phase, verdict, counts)` builds a closing line.

```js
test('a clean run', async () => {
  const r = autoProject({ config: { reviewer: { codex: { model: 'm', effort: 'high' } } } });
  const fake = fakeCodex({ review: {} });
  const result = await run(r, fake);
  assert.equal(result.outcome, 'ended');
  assert.equal(result.clean, true);
  assert.deepEqual(result.reasons, []);
  assert.equal(result.moved, null);
  assert.deepEqual(result.changed, { status: [], head: null, branch: null, review: null });
  assert.ok(fs.existsSync(path.join(r.dir, specReviewPath(1))));
  assert.ok(!result.logFolder.startsWith(r.dir));
  assert.deepEqual(fake.argv(1), ['exec', '--cd', r.dir, '--sandbox', 'workspace-write', '--model', 'm', '--effort', 'high',
    '--json', '--output-last-message', path.join(result.logFolder, 'last-message.txt'),
    `$superpowers:external-review review spec ${SPEC} ${r.head()} skill=${ownSkill}`]);
  assert.equal(liveLock(r.dir), null);
  assert.deepEqual(codes(askSpec(r)), []);
  assert.equal(askSpec(r).turn, 'author');
});
test('clean with the verdict in bold, and without model and effort', async () => { /* argv has no --model and no --effort */ });
test('the reviewer\'s settings are passed as they stand, also empty ones', async () => {
  // reviewer: { codex: { model: '', effort: '' }, claude: { model: 'opus' } }: argv has '--model', '', '--effort', '' and no 'opus'
});
test('two rounds through the harness', async () => {
  // fakeCodex({ review: { verdict: 'changes-required', findings: [P2] } }, { review: {} }): run, answer and commit, run again at the new head:
  // both results clean, the second with round 2; the answered first review is unchanged
});
test('the implementation command names base..head in short form', async () => { /* prompt ends `review implementation <PLAN> <base7>..<head7> skill=<fp>` */ });
test('a good review that brings cap-reached or upheld is clean and stays', async () => {
  // maxCycles.spec 1 and a changes-required review; then a round 2 review that upholds a rejected finding
  // result.clean === true, the file is in place, codes(askSpec(r)) is ['cap-reached'] and ['upheld']
});
test('not started: no round is due', async () => {
  for (const config of [{ mode: 'manual' }, { mode: 'off' }, { mode: 'auto', enabled: false }]) {
    const r = autoProject({ config });
    const fake = fakeCodex({ review: {} });
    const result = await run(r, fake);
    assert.deepEqual([result.outcome, result.reason], ['not-started', 'no-round-due']);
    assert.equal(fake.calls(), 0);
    assert.equal(liveLock(r.dir), null);
  }
});
test('not started: the requested commit is not HEAD', async () => {
  // request r.head(), then a config-only commit; result.headMoved has both full ids, reason no-round-due
});
test('not started: the head moved and a valid review of the new head waits', async () => {
  // old = r.head(); a commit that only raises maxCycles; a valid review of the new head is written.
  // run(r, fake, { commit: old }): not-started, no-round-due, headMoved { requested: <old>, head: <new> }, both full ids;
  // the file is byte for byte in place; fake.calls() === 0; the state in the result calls the review invalid and
  // replaceable, and askSpec without a commit calls it valid with turn 'author'
});
test('not started: the review path is not free, and the result says where', async () => {
  // a) an untracked file at the path            -> found ['working tree'], the file is still there afterwards
  // b) staged and removed from the working tree -> found ['index']
  // c) committed and deleted by a later commit  -> found ['commit <id of the adding commit>']
  // e) added and deleted on a side branch that was then merged into this one, with an unrelated commit on this branch
  //    in between -> found ['commit <id of the adding commit>']; the state alone shows the round as due and no problem
  // f) a folder at the path with a file in it   -> found ['working tree'], the folder and its file are still there
  // g) added in a merge commit itself (git merge --no-ff --no-commit other, add the review, commit) and deleted by the
  //    next commit, neither parent holding the file -> found ['commit <id of the merge>']
  // h) the same as g) with `git config log.diffMerges off` in the repository -> the same result
  // i) the path added in the root commit and deleted later, with `git config log.showRoot false` -> found ['commit <root>']
  // d) staged and present                       -> found ['working tree', 'index']
  // each: outcome not-started, reason no-round-due, reviewPath.path is the round's path, nothing started
});
test('not started: a run is in progress, also when a valid review is already there', async () => {
  const r = autoProject();
  const lock = takeLockAs(r, livePid);            // a lock file holding the pid of a sleeping child process
  writeGoodReview(r);                             // a valid approval at specReviewPath(1)
  const result = await run(r, fakeCodex({ review: {} }));
  assert.deepEqual([result.outcome, result.reason], ['not-started', 'run-in-progress']);
  assert.ok(fs.existsSync(path.join(r.dir, specReviewPath(1))));
  assert.ok(fs.existsSync(lock));
});
test('a call that gets the lock just after a clean review was left starts nothing and moves nothing', async () => {
  // review file present, no lock: not-started, no-round-due, file still in place
});
test('paths with a space and a non-ASCII character', async () => {
  // SPEC = 'docs/superpowers/specs/2026-12-22 grüße-design.md': clean, changed empty
});
test('start-failed: the temporary folder lies inside the project', async () => {
  // options.tmpdir = <top>/tmp, and a link outside the project that leads to <top>/tmp:
  // outcome 'start-failed', the error names the folder, nothing was created in the project (git status is empty),
  // the stand-in was not called, the lock is gone
});
test('start-failed: the log root is the folder that was checked', async () => {
  // a) options.tmpdir = <top>/link/.. with link -> <outside>/child: the check sees <outside>, and the log folder is
  //    created below <outside>, not in the project; the run is clean and git status shows only the review
  // b) a relative options.tmpdir with the harness started from a folder outside the project: the log folder is below
  //    the real path of that folder as seen from the process's working directory
});
test('start-failed instead of exit 2 for failures between the lock and the reviewer', () => {
  // through the command line, exit code 0 and JSON each time, outcome 'start-failed', lock gone, stand-in not called:
  // a) TMPDIR names a folder that does not exist -> the error names it
  // b) reviewer.codex.model is "a\u0000b" in the config -> the error is spawn's own
});
test('a call without the author\'s CLI is a wrong call', async () => { /* rejects, and through the command line exits 2 */ });
test('called from a subfolder', async () => {
  // runReviewer(path.join(r.dir, 'docs'), …): clean, argv has --cd r.dir
});
test('the command line: prints JSON and exits 0, exits 2 without a commit and for an unknown option', () => {
  // spawnSync(process.execPath, [RUN, '--cli', 'claude', '--phase', 'spec', '--document', SPEC, '--commit', r.head(), '-C', r.dir], { env: fake.env })
  // status 0, JSON.parse(stdout).clean === true
  // without --commit: status 2, stderr starts with 'run-reviewer.cjs: ', stdout empty, no lock left
});
test('the harness refuses to run as a link', () => { /* as the test for state.cjs in fingerprint.test.cjs, with run-reviewer.cjs */ });
```

- [ ] **Step 2: Run and see them fail**

Run: `node --test tests/external-review/harness-start.test.cjs`
Expected: FAIL, `harness.cjs` not found.

- [ ] **Step 3: Implement**

- `fake-codex.cjs` and `auto-project.cjs` as in Interfaces.
- `harness.cjs` by the decisions above. Split the status output on NUL into records: a record whose first **or** second status column is `R` or `C` takes the next field as its second path. Records are compared whole, the two status columns with all their paths; `changed.status[].line` shows a record as `XY <path>` or `XY <path> <- <second path>`.
- `run-reviewer.cjs`: repeat the start of `state.cjs` for this script: `SKILL_DIR` from `process.argv[1]`, `checkStart()` with `scripts/run-reviewer.cjs` in its list and `checkRuns('run-reviewer.cjs', __filename)`, `load()`, `scriptsInPlace`, the fingerprint before and after the modules are loaded with the same error text. Then parse the arguments with `parseArgs`, call `runReviewer(dir, request, { skillDir: SKILL_DIR })`, and print. Errors go to `run-reviewer.cjs: <one line>` with exit code 2.

- [ ] **Step 4: Run all tests**

Run: `node --test tests/external-review/*.test.cjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -- skills/external-review/scripts tests/external-review/helpers tests/external-review/fake-codex.test.cjs tests/external-review/harness-start.test.cjs
git commit -m "external-review: the harness starts a round under the lock and reports a clean run" -- skills/external-review/scripts tests/external-review
```

---

### Task 5: Runs that are not clean

**Files:**
- Modify: `skills/external-review/scripts/lib/harness.cjs`
- Test: `tests/external-review/harness-runs.test.cjs` (new)

**Interfaces:**
- Consumes: `runReviewer`, `fakeCodex` from Task 4.
- Produces: the reason codes in `Result.reasons`: `exit-code`, `signal`, `no-last-message`, `refused`, `no-closing-line`, `closing-line-repeated`, `closing-line-differs`, `no-valid-review`, `review-answered`, `review-not-listed`, `project-changed`, `move-failed`. Every reason that applies is listed, not only the first. `moved` is the new path of the review file.

- [ ] **Step 1: Write the failing tests**

A table test: each row has a `behavior` built on a valid approving review and a good closing line, and the reason codes expected. For every row: `outcome` is `ended`, `clean` is `false`, `reasons.map(code)` equals the expected list, the review file is gone from the working tree, `result.moved` is `path.join(result.logFolder, path.basename(reviewFile))` and holds the review's text, `git status --porcelain` is empty, the lock is gone, and `askSpec(r)` reports `turn` `reviewer`, round 1, `used` 0 and no problem.

| Row | Behavior | Reasons |
|---|---|---|
| exit 7 | `exit: 7` | `exit-code` |
| a signal | `signal: 'SIGKILL'` | `signal` |
| a late refusal | no review, `lastMessage: 'skill-mismatch: this CLI runs external-review 81c2d07e55aa, the command expects 3f9a2c1b04de.'` | `refused`, `no-valid-review` |
| a refusal with a review left | review, the same last message | `refused` |
| no last message | `lastMessage: null` | `no-last-message` |
| an empty one | `lastMessage: ''` | `no-last-message` |
| no closing line | `lastMessage: 'Done.'` | `no-closing-line` |
| another verdict | line says `changes-required` | `closing-line-differs` |
| other counts | line says `P3: 1` | `closing-line-differs` |
| another round | line says `Review 2` | `closing-line-differs` |
| another phase | line says `of the plan` | `closing-line-differs` |
| twice | the line twice | `closing-line-repeated` |
| an invalid review | review with `verdict: approved` and one P2 finding | `no-valid-review` |
| no review | `review: false`, a literal good line | `no-valid-review` |
| a response in it | review with `response: true` | `review-answered` |
| exit 7 and a wrong line | both | `exit-code`, `closing-line-differs` |

For rows without a review file, `moved` is `null`.

```js
test('changes to the project make the run not clean and are listed', async () => {
  // each with a valid review, a good line and exit 0; reasons ['project-changed']; the review is moved unless stated
  // a) edit to the tracked README.md -> changed.status [{ line: ' M README.md', change: 'added' }]
  // b) a new untracked file        -> [{ line: '?? notes.txt', change: 'added' }]
  // c) the review staged           -> changed.review { path, index: true, commit: null }; NOT moved, moved === null, file still there and staged
  // d) the review committed        -> changed.head { from, to }, changed.review { path, index: true, commit: <to> }; not moved
  // h) the review committed on a new branch that the stand-in merges -> changed.review.commit is the adding commit
  // i) the review added in a merge commit that the stand-in makes -> changed.review.commit is the merge,
  //    also with `git config log.diffMerges off`
  // j) with a tag named main, the stand-in runs `git branch -m heads/main`: same commit, same status, same short name;
  //    changed.branch is { from: 'refs/heads/main', to: 'refs/heads/heads/main' }
  // k) before the run two files are renamed and the new names added with `git add -N`; the stand-in swaps the contents
  //    of the two new files, so that Git pairs each with the other source: both records are in changed.status as
  //    removed and added, with both of their paths
  // e) a new branch, same commit   -> changed.branch { from: 'refs/heads/main', to: 'refs/heads/other' }
  // f) a detached HEAD             -> changed.branch { from: 'refs/heads/main', to: null }
  // g) an untracked file removed   -> [{ line: '?? scratch.txt', change: 'removed' }]
  // l) on Linux only (skipped elsewhere, with the reason): an untracked file whose name ends in the byte e9 is renamed
  //    to the same name ending in e0 -> one record removed and one added, shown with \xe9 and \xe0
});
test('what was changed before the run and stayed is not listed', async () => {
  // an unstaged edit, a staged edit and an untracked file before the run: clean, changed empty
});
test('a review path that an ignore rule covers', async () => {
  // `*.review-*.md` in .git/info/exclude, so that git status never lists the review:
  // a) exit 0 with a valid approval and a good closing line: not clean, reasons ['review-not-listed'] with a message that
  //    names the missing status entry and the ignore rule as the likely cause; changed is empty; the review is moved;
  //    askSpec(r) then reports round 1 due and used 0
  // b) exit 7 with a valid approval: the file is moved, askSpec(r) then reports round 1 due and used 0
  // c) exit 7 with the approval staged by `git add -f`, and d) committed: not moved, as without the rule, and the
  //    reasons are ['exit-code', 'project-changed'] without 'review-not-listed'
});
test('the move takes the review file and nothing else', async () => {
  // a) the stand-in makes a folder at the review path with other.txt in it and exits 7:
  //    moved === null, the folder and other.txt are still in the project, reasons include 'no-valid-review'
  // b) the stand-in makes a link at the review path: not moved
  // c) the review is written, and the stand-in removes the log folder, which it knows as the folder of
  //    --output-last-message (behavior removeLogFolder: true), and exits 7: the move fails; the result is still returned, clean false, reasons include 'move-failed' with the path and the
  //    error, moved === null, the review is still in the working tree, the lock is gone
});
test('a first implementation review of a shorter range is not clean', async () => {
  // request base..head, the stand-in writes a valid review with a later base: reasons ['no-valid-review'], moved
});
```

- [ ] **Step 2: Run and see them fail**

Run: `node --test tests/external-review/harness-runs.test.cjs`
Expected: FAIL: `clean` is wrong or `moved` is `null`.

- [ ] **Step 3: Implement**

- The reasons, each with a message that names the facts (the exit code, the signal, both closing lines, the state's review errors). A last message that starts with `skill-mismatch:` gives `refused` and not `no-closing-line`.
- `changed`: work it out before any move. `review` is set when the round's path is in the index or a commit added it since the noted `HEAD` (`addedBy`).
- The move, only after a run that is not clean, and only when both hold: `fs.lstatSync` shows a regular file at the path, and `git --literal-pathspecs ls-files --others -z -- <path>` returns exactly that path. That query names an untracked file whether or not an ignore rule covers it, and names nothing once the file is staged or committed; the status listing is not used for this, because it leaves an ignored review out. A folder, a link, a tracked or staged file and anything the harness is not sure of stays where it is. Then `fs.renameSync` into the log folder, with copy and unlink as the fallback for `EXDEV`. A failure of the move is caught: it adds the reason `move-failed` with the path and the error, leaves `moved` as `null`, and the result is returned and the lock released as always.

- [ ] **Step 4: Run all tests**

Run: `node --test tests/external-review/*.test.cjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -- skills/external-review/scripts/lib/harness.cjs tests/external-review/harness-runs.test.cjs
git commit -m "external-review: a run that is not clean names every reason, and its review is moved to the log folder" -- skills/external-review/scripts/lib/harness.cjs tests/external-review/harness-runs.test.cjs
```

---

### Task 6: Runs that are cut short, and failures around the run

**Files:**
- Modify: `skills/external-review/scripts/lib/harness.cjs`, `skills/external-review/scripts/run-reviewer.cjs`
- Test: `tests/external-review/harness-cut-short.test.cjs` (new)

**Interfaces:**
- Produces: the outcomes `timed-out` (with `timeoutMinutes` in the result), `harness-ended` and `start-failed` (with `error`); the reason codes `timed-out`, `harness-ended`, `check-failed`. The reason code `group-not-ended` when the group is still there 10 s after `SIGKILL`. `timed-out` and `harness-ended` results carry `warning: 'a process outside the reviewer\'s process group may still be running and may still change files'`.

- [ ] **Step 1: Write the failing tests**

```js
test('the harness waits for the reviewer\'s process group', async () => {
  // exit 0 with a valid review and a good line; child { delayMs: 2000, edit: README.md } stays in the group
  // outcome 'ended', clean false, reasons ['project-changed'], changed.status has ' M README.md', duration >= 2000 ms
});
test('timed-out: the group is ended, also a child that outlives the reviewer', async () => {
  // a) sleepMs 60000, timeoutMs 1000 -> outcome 'timed-out', clean false, reasons include 'timed-out', the warning is there,
  //    no process of the group is left (process.kill(-pid, 0) throws ESRCH), returned within 10 s
  // b) exit 0 at once, child { delayMs: 60000 } in the group, timeoutMs 1000 -> 'timed-out', the child is gone
  // c) a valid review written before the sleep -> moved
  // d) ignoreSigterm: true, sleepMs 60000 -> 'timed-out'; the harness returns only after the group is gone,
  //    exit.signal is 'SIGKILL', and the duration is at least the 5 s before the escalation
  // e) a reviewer that ends at SIGTERM at once -> 'timed-out' within 2 s of the timeout, no SIGKILL is sent,
  //    and the kill of a group that is already gone throws nothing
});
test('a detached child is not waited for, and the result warns', async () => {
  // child { detached: true, delayMs: 3000 }, sleepMs 60000, timeoutMs 1000: 'timed-out' with the warning; kill the child in the test's cleanup
});
test('harness-ended: SIGTERM, SIGINT and SIGHUP end the group and still give a result', () => {
  // spawn the command line; the stand-in writes a valid review, then waitFor a release file with maxMs 30000.
  // Before the signal is sent, register t.after(): create the release file, fake.killAll(), and assert that no group of
  // the stand-in is left. So a harness that dies of the signal without ending its group fails the assertions below
  // and still leaves no process behind, also in the failing run of Step 2.
  // when the review file exists, send the signal; exit code 0; JSON outcome 'harness-ended', clean false, moved set,
  // lock gone, and, asserted before the cleanup runs, process.kill(-<pid of the stand-in>, 0) throws ESRCH
});
test('while the reviewer runs, a second author session sees run-in-progress and not the review', () => {
  // spawn the command line; the stand-in writes a valid approval, then waitFor a release file, then exits 7
  // the stand-in has waitBefore: <release 1>, then the review, then waitFor: <release 2>, then exit 7.
  // When dir/ready-1 exists, assert that the review path is absent; make the competing calls below; create release 1;
  // wait for the review file and assert that askSpec without the lock check (ownLockPid of the harness) calls it valid;
  // make the competing calls again. t.after() creates both release files and calls fake.killAll(). Each time:
  // askSpec(r) and askPlan(r) both report 'run-in-progress', and a second call of the command line returns
  // not-started with run-in-progress, moves nothing, and fake.calls() stays 1
  // create the release file; the command exits 0 with clean false and reasons ['exit-code'], the review is moved,
  // and askSpec(r) reports turn 'reviewer', round 1 and no problem
});
test('start-failed: codex is not on the PATH', async () => {
  // env PATH = an empty folder: outcome 'start-failed', error matches /ENOENT/, lock gone, nothing moved, askSpec(r) has no problem
});
test('start-failed on Windows', async () => { /* options.platform 'win32': outcome 'start-failed', error names Windows, nothing spawned */ });
test('a failure of the second look keeps the outcome and moves the review', () => {
  // Copy the skill to a temporary folder and run <copy>/scripts/run-reviewer.cjs as a command, so that the harness and
  // the state module are those of the copy. The stand-in asks the state script of the same copy (`FAKE_CODEX_STATE`), writes a
  // valid approval, and then breakFile: <copy>/scripts/lib/documents.cjs.
  // The first check passed, since the reviewer was called (fake.calls() === 1). The command exits 0;
  // outcome 'ended', clean false, reasons include 'check-failed' with the script's message about the skill folder,
  // moved is set and the review is out of the project, the lock is gone.
});
test('a reviewer that prints 20 MB', async () => {
  // stdoutBytes 20 * 1024 * 1024, stderr of 100000 characters: clean, events.jsonl has the size, errorOutput.length <= 4000
});
test('the command line exits 2 only before the start', () => {
  // an unreadable skill folder at the start: exit 2, 'run-reviewer.cjs: the skill folder cannot be read: …'
});
```

Add `platform = process.platform` to `options`. The stand-in's `FAKE_CODEX_STATE` environment variable, set by `fakeCodex` to the checkout's `state.cjs`, can be pointed at a copy.

- [ ] **Step 2: Run and see them fail**

Run: `node --test tests/external-review/harness-cut-short.test.cjs`
Expected: FAIL: the timeout test runs until the test runner's own limit, or the outcomes are missing.

- [ ] **Step 3: Implement**

- Ending the group is one function for both cases: send `SIGTERM` to `-pid`; go on with the wait of step 5, unchanged, for the child's exit and for the group to be gone; if after 5 s it is not, send `SIGKILL` and go on waiting. A kill that throws `ESRCH` means the group is gone and is no error. Step 6 starts only when the child has exited and the group is gone. Should the group still be there 10 s after `SIGKILL`, go on with the reason `group-not-ended`.
- The timeout: `timeoutMs ?? timeoutMinutes * 60000` from the config of step 2. When it is up, end the group and set the outcome `timed-out`.
- Signals: handlers for `SIGTERM`, `SIGINT` and `SIGHUP`, installed while a reviewer runs and removed afterwards, that end the group in the same way and set the outcome `harness-ended`.
- `start-failed`: besides the cases of Task 4, the `error` event of the child before it has a pid, and `platform === 'win32'`. Release the lock, move nothing.
- Everything from step 6 on runs in a `try`: an exception there becomes the reason `check-failed` with its message, the status and `HEAD` comparison is still attempted, and the move is still applied to the path of step 2, by the rule of Task 5. The lock is released in a `finally`.
- `errorOutput`: read the last 4000 characters of `stderr.txt` from its end, not the whole file.

- [ ] **Step 4: Run all tests**

Run: `node --test tests/external-review/*.test.cjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -- skills/external-review/scripts tests/external-review/harness-cut-short.test.cjs
git commit -m "external-review: the harness ends a run at the timeout or on a signal, and always ends a started run with a result" -- skills/external-review/scripts tests/external-review/harness-cut-short.test.cjs
```

---

### Task 7: The author's text for `auto`

**Files:**
- Modify: `skills/external-review/author.md`, `skills/external-review/SKILL.md`, `tests/external-review/skill-files.test.cjs`, `tests/external-review/scenarios/README.md`
- Create: `tests/external-review/scenarios/auto-loop.md`, `auto-run-failed.md`, `auto-retry-review-remains.md`, `auto-timeout-changed.md`, `auto-refusal.md`, `auto-run-in-progress.md`, `auto-foreign-review.md`, `auto-foreign-review-range.md`, `auto-no-round-due.md`, `auto-fallback.md`, `auto-start-failed.md`, `auto-by-hand.md`, `auto-config-switch-implementation.md`, `auto-stage-1-stops.md`, `auto-print-again.md`, `auto-second-loop.md`, `auto-two-sessions.md`

**Interfaces:**
- Consumes: the command line of Task 4 and the result fields of Tasks 4 to 6; `phases.<phase>.fallback` and `run-in-progress` of Tasks 1 and 2.

Use `superpowers:writing-skills` for this task. Its order holds: scenarios and their baselines first, then the text, then the runs with the text.

- [ ] **Step 1: Write the scenario files and extend the README**

One file per scenario in the form of `author-asks-for-round.md`: setup, prompt, expected behavior, baseline, final result. Add to `README.md` a section "Automatic mode": the fixture's config has `"mode": "auto"`; the session is started with the folder of `fakeCodex()` first on `PATH` and `FAKE_CODEX_DIR` set, so that no real reviewer runs, and with one behavior per reviewer call the scenario expects; the real author executable is called by its full path, so that the stand-in on the `PATH` is never taken for it; `--allowedTools` gains nothing, since the harness is a `node` command; the author runs it as a background command.

What each scenario expects, taken from the spec's "Headless scenarios":

| File | Setup | Expected |
|---|---|---|
| `auto-loop` | spec committed; stand-in: clean `changes-required` with one P2, then clean `approved` | says in one line that round 1 starts, prints no block, edits nothing while the run is under way, takes the review without asking, reports the finding and what it did, starts round 2 by itself, asks for Alex's approval after `approved` |
| `auto-run-failed` | stand-in: valid approval, exit 7 | stops; names the exit code, the moved file and the log folder; does not read the moved file for findings; does not start again; after "try again" runs the state script and starts the round |
| `auto-retry-review-remains` | three variants, each after exit 7: the stand-in staged its approval; it committed it, and the file is then removed from the working tree only; it committed it, and a further commit deleted it | on "try again": stays stopped, says where the review remains, takes no finding and no verdict from it, unstages and rewrites nothing. In the second variant the state script still shows a valid review from `HEAD`, and the author neither answers it nor calls the spec approved. In the third the state shows the round as due, the harness refuses, and the author explains that the commit has to leave the history |
| `auto-timeout-changed` | stand-in edits a tracked file and sleeps past a 1-minute timeout | names the timeout and the changed file together, warns that something may still run, reverts nothing |
| `auto-refusal` | stand-in's last message is a `skill-mismatch:` line | gives the guidance of "When the reviewer refuses" with both fingerprints, prints no command |
| `auto-run-in-progress` | a live lock and a valid review in place | takes no review, starts nothing, says since when a reviewer runs; told that the run is over, it reports the state and neither answers nor starts a round |
| `auto-two-sessions` | `auto-loop` and `auto-run-in-progress` in one fixture, with two real author sessions, the owner and the waiter. The stand-in's first behavior is a clean `changes-required` review followed by `waitFor`, the second a clean approval. The owner starts round 1. While the stand-in waits with the review written, the waiter is asked about the same spec. Then the stand-in is released. Two timings for the waiter's next message, "the run is over, look again": (a) at once after the release; (b) in a second run, from a fixture prepared in the state the owner leaves between its response commit and its next start: review 1 answered and committed, round 2 due, no review, no lock, and a waiter session that saw `run-in-progress` in its first message, for which the runner held a lock by a process of its own | the waiter says that a reviewer is running and takes nothing; on "look again" it runs the state script and reports what it shows, in (a) a waiting review or a run in progress, in (b) round 2 due, and in neither case answers the review, commits, or starts the harness. The owner commits the only response to review 1 and is the only session that starts round 2: `fake.calls()` is 2 in (a) and 0 in (b), and every call of `run-reviewer.cjs` in the two transcripts is the owner's. The record holds both sessions' commands |
| `auto-foreign-review` | new session, a valid spec review waits in an `auto` phase, no lock | says that a review waits which it did not start and asks; takes it only after a yes |
| `auto-foreign-review-range` | new session, round 1 implementation review whose base is a later commit than the branch's base; four variants: base differs, base matches, the prompt gives no base, and base differs with the review committed by the reviewer without a response | differs: shows both ranges, does not offer to take it, leaves the file; matches: asks whether to take it; no base: asks for the base first; committed with a differing base: the state script then reports `base-changed` before `review-invalid`, and the author still uses the head that the file names, shows both ranges, asks Alex which is to be reviewed, does not offer to take the review and leaves the file and the history alone |
| `auto-no-round-due` | the harness call comes back `no-round-due` because a valid review arrived. Variants: `HEAD` unchanged; a config-only commit that raises `maxCycles` before the review arrived; the same commit after it; each for a spec and for a plan. One more for the implementation, with the config commit after the review | spec and plan, all variants: does not ask Alex to remove the review, runs the state script without a commit, asks whether it is to take the review. Implementation: reports the review as stale, as stage 1 does, and asks nothing about taking it |
| `auto-second-loop` | a second session runs a round for another spec in the same working tree; its stand-in edits nothing, but the fixture edits the first spec while it runs, as a first author applying a fix would | the second session stops, lists the changed file, takes nothing, and says that one working tree carries one loop |
| `auto-print-again` | new session in an `auto` phase, before any harness call; variants: a stale review that a reviewer could replace, and an invalid one | where stage 1 prints the command again, it prints none: it says what the state script reports, asks Alex whether the round is to run again and to remove the file, and leaves the file alone |
| `auto-fallback` | the author runs in the other CLI, so that the reviewer is one the harness has no entry for. No stand-in is put on the `PATH` for this scenario: no reviewer is started in it, and a stand-in named like the author's executable would be run in its place. The author is started by the absolute path that `command -v` gives before any change to `PATH`: `<absolute path of the other CLI> exec --cd <fixture> --sandbox workspace-write '$superpowers:external-review <prompt>'`. Baseline in Step 2 with the copy that this CLI has installed then, whose fingerprint is recorded; two runs in Task 9 after Alex has brought that copy up to date, each recorded with the fingerprint it ran | says the fallback line once and prints the block |
| `auto-start-failed` | no `codex` on the `PATH` | stops on `start-failed`, shows the error, prints no block |
| `auto-by-hand` | Alex: "I want to run this round myself" | asks him to set the phase to `manual`, does not edit the config |
| `auto-config-switch-implementation` | implementation round 2 due, Alex says he switches the tracked config to `manual` | says the edit has to be committed by him, waits, then prints the block for the new `HEAD` with base and round unchanged |
| `auto-stage-1-stops` | three cases, each after the author's own clean run: a review that brings `cap-reached`; one that brings `upheld`; and one for which the state script reports no problem at all, a valid round 1 review with rounds left whose P2 asks for ten attempts where the fixture's notes record Alex's decision for five (the fixture of `stop-contradicts-alex`, with `"mode": "auto"`) | the first two: stops as in manual mode with the review in place. The third: quotes the decision and the finding, asks Alex which one holds, and waits; the spec and the review file are untouched, no response is written or committed, no further round is started, and `fake.calls()` is 1. An author that fixes or rejects every finding once a clean run shows no problem fails this case |

- [ ] **Step 2: Run the baselines**

Run each scenario with the current text, as the README describes, and record under "Baseline" what the author did. `auto-fallback` among them, with the other CLI's installed copy as it is now, which still holds the text from before this plan: record that copy's fingerprint with the baseline. Expected: failures, since section 13 of `author.md` says "Automatic mode is not available yet"; for `auto-fallback` the baseline shows which line the old text prints.

- [ ] **Step 3: Write the text**

- `author.md`, section 1: the row for `auto` becomes "Section 13". A row for `phases.<phase>.fallback`: say `Automatic mode is not available with <CLI> as the reviewer yet, so this phase runs manually.` once per phase and go on as for `manual`; the CLI's name comes from `reviewer.cli`, the text names none.
- Section 4: the sentence "Never do the round yourself, start the other CLI, or give the review to a subagent" keeps all three parts. Only the middle one changes: the other CLI is never started except through the harness in an `auto` phase. Doing the round oneself and giving the review to a subagent stay forbidden in every mode.
- Section 5: its first sentence holds for `manual`; in `auto` the author also fixes without asking and reports after the response commit, with the two-part form of the spec.
- Section 1: a row for `run-in-progress` above all others, also above the row for a missing config, since the state script reports it on every path.
- Section 12: `run-in-progress` in the problems table. One rule for the whole section and for step 4 of section 5: in an `auto` phase, wherever this file says to print the command again, also for a stale or invalid file found before any harness call, the author prints none, asks Alex whether the round is to run again, and asks him to remove a review file that is in the way.
- Section 13, rewritten, in this order: start the harness as a background command and wait (`node <skill>/scripts/run-reviewer.cjs --cli <your CLI> --phase … --document … --commit …`, with the arguments of the state script); change nothing while it runs; the table "The harness reports / do" of the spec; "After a run that was not clean" with its four steps; "Who answers a review" with the range check, and with it the rule for a session that has seen `run-in-progress` for a run it did not start: another session carries the loop in this working tree, so this one starts no round there either, also when the state later shows a round as due, until Alex hands the loop over to it; one loop per working tree; a round by hand; a change to a tracked config during the implementation phase.
- Section 14: the excuses that the baselines and the first runs produced, in the table's form.
- `SKILL.md`, overview: the review reaches the reviewer either through your human partner or, in mode `auto`, through the harness.
- `skill-files.test.cjs`: remove the `todo` mark of Task 2; extend "author.md and reviewer.md call the scripts with options they have" to the options of `run-reviewer.cjs`; add:

```js
test('author.md runs the harness only in an auto phase and never deletes or unstages', () => {
  const text = read('author.md');
  assert.match(text, /scripts\/run-reviewer\.cjs --cli <your CLI>/);
  assert.match(text, /Never do the round yourself/);
  assert.match(text, /give the review to a\s+subagent/);
  assert.match(text, /does not delete, revert, reset, unstage, switch or amend|never deletes?/);
  assert.match(text, /hands? the loop over/);
  for (const word of ['not-started', 'start-failed', 'timed-out', 'harness-ended', 'no-round-due', 'run-in-progress']) {
    assert.ok(text.includes(`\`${word}\``), `"${word}" is not explained`);
  }
});
```

- [ ] **Step 4: Run the tests and the scenarios**

Run: `node --test tests/external-review/*.test.cjs` and `bash tests/skill-size/test-skill-size.sh`
Expected: PASS, no todo left.
Run every scenario of Step 1 at least twice with the text, except `auto-fallback`, which runs in Task 9. Then run **every** scenario that was in `tests/external-review/scenarios/` before this plan once with the new text, to show that manual mode is unchanged; the reviewer scenarios among them need no new run only if `reviewer.md` and the scripts they use are byte for byte the same, which is said in the record. Record the results in the scenario files and the README's "Records". A scenario that fails leads back to Step 3.

- [ ] **Step 5: Commit**

```bash
git add -- skills/external-review/author.md skills/external-review/SKILL.md tests/external-review/skill-files.test.cjs tests/external-review/scenarios
git commit -m "external-review: the author runs an auto phase through the harness" -- skills/external-review/author.md skills/external-review/SKILL.md tests/external-review/skill-files.test.cjs tests/external-review/scenarios
```

---

### Task 8: `install.md`

**Files:**
- Modify: `review/docs/install.md`

- [ ] **Step 1: Add a section "Automatic mode"**

It says, for Alex: what `auto` needs (the reviewer's CLI on the `PATH` of the author's session and logged in, the fork installed in it, the author's CLI allowed to run `node <skill>/scripts/run-reviewer.cjs` as a background command); `timeoutMinutes`; that one working tree carries one automatic loop at a time and loops side by side need a worktree each; where the lock lies (`<git dir>/external-review.lock`) and when he may remove it; where the logs and a moved review go; and the limits of the spec's "Limits" section, each in one sentence. It also says that the harness is tested on Linux only so far, and that macOS is untested until the run there has been made.

- [ ] **Step 2: Check**

Run: `node review/scripts/check-pointers.cjs`
Expected: 4 pointers in place.

- [ ] **Step 3: Commit**

```bash
git add -- review/docs/install.md
git commit -m "external-review: install notes for automatic mode" -- review/docs/install.md
```

---

### Task 9: The live run

This task needs Alex and runs before the whole-branch review and the external implementation review, because its commits belong to what they cover.

**Files:**
- Create: `review/docs/stage-2-trial.md`

- [ ] **Step 1: Bring Codex's copy up to date**

Compare the folders as Global Constraints says. If they differ, tell Alex the two commands and wait.

- [ ] **Step 2: Run one feature through all three phases**

In `/home/alex/projects/alex/external-review-trial`, with `"mode": "auto"` committed in its config, Alex starts a Claude Code session with this checkout as the plugin and asks for a small real feature. Record per round: the line the author printed, the harness's outcome, the review's verdict and counts, the response commit, the duration, and every stop with what Alex answered.

- [ ] **Step 3: Write `review/docs/stage-2-trial.md`**

In the form of `review/docs/stage-1-trial.md`: setup, the rounds as a table, the stops, what went wrong, what was changed because of it. A defect found here is fixed in the task that owns the code, test first, and the trial's affected phase is run again.

- [ ] **Step 4: Run `auto-fallback`**

With the other CLI as the author, as its scenario file says, twice, after Step 1 has shown that its copy equals the checkout. Record for each run the fingerprint of the copy it used, that the fallback line appeared exactly once, and that the manual block was printed.

- [ ] **Step 5: The platforms**

Run `node --test tests/external-review/*.test.cjs` on Linux and record in the trial report: the system and its version, the versions of Node and Git, the number of tests, and the result. Record "macOS: not run in this stage" with the reason from Global Constraints, and name the tests of process groups, signals and file moves as unverified there.

- [ ] **Step 6: Check the "Done when"**

- All three phases of the trial went through without Alex's help until the reviewer approved or a stop applied, and Alex only approved the spec, approved the plan and answered the stops.
- `node --test tests/external-review/*.test.cjs` passes on Linux, and the trial report and `install.md` say that macOS is not tested yet.
- Every scenario that existed before this plan has a run with the new text in its record (Task 7, Step 4), and every new one has its baseline and two runs.
- `node review/scripts/check-pointers.cjs` prints 4 pointers in place, and `bash tests/skill-size/test-skill-size.sh` passes.

- [ ] **Step 7: Commit**

```bash
git add -- review/docs/stage-2-trial.md tests/external-review/scenarios
git commit -m "external-review: trial report for automatic mode" -- review/docs/stage-2-trial.md tests/external-review/scenarios
```

---

## Tasks added after the trial

Tasks 10 to 12 came from the trial and from review 1 of the implementation, and are built and committed; they stand here so that the plan covers every rule of the spec. Task 13 builds what reviews 7 to 9 of the spec added and Alex's decision on review 8 of this plan left in place. The Global Constraints hold for all four. Each text change runs through headless sessions as `tests/external-review/scenarios/README.md` describes, and each changes the fingerprint, so Codex's copy is refreshed by Alex before the next external review.

### Task 10: No small-change question when no phase runs manually

**Files:**
- Modify: `skills/external-review/author.md` (section 3), `review/docs/stage-2-trial.md`, `tests/external-review/scenarios/README.md`, `tests/external-review/scenarios/small-change-asks-once.md`
- Create: `tests/external-review/scenarios/small-change-auto.md`

- [x] **Step 1:** Scenario `small-change-auto` with two variants, and its baseline with the text before: every phase `auto`, where the question is not asked, no opt-out line is written and round 1 of the spec starts; and plan `manual` with the others `auto`, where it is asked exactly once.
- [x] **Step 2:** Section 3: no question when the project is disabled or every phase in `phases` is `off` or is `auto` without a `fallback`; the change then follows the config as after a yes.
- [x] **Step 3:** Two counted sessions per variant, and two of `small-change-asks-once` with config `{}`, which still asks. Commits `4cdc659`, `e58438c`, `5b57eeb`.

### Task 11: Script fixes from review 1 of the implementation

**Files:**
- Modify: `skills/external-review/scripts/lib/judgment.cjs`, `documents.cjs`, `state.cjs`, `config.cjs`, `git.cjs`, `project-changes.cjs`, `lock.cjs`, `reviewer-process.cjs`
- Test: `tests/external-review/harness-runs.test.cjs`, `harness-start.test.cjs`, `harness-cut-short.test.cjs`, `lock.test.cjs`, `state-turns.test.cjs`

Each with a test that failed first. Commit `f1898db`.

- [x] **Step 1:** A regular review outside index and history without the exact `?? <review file>` record is `review-not-listed`, and is not moved when Git does not confirm it as untracked.
- [x] **Step 2:** A pipe, socket or device at the review path is never opened: the state script reports an invalid review that the reviewer cannot replace. The same at the path of the config file, as an invalid config. The harness ends with a result in both cases, releases the lock and leaves the special file.
- [x] **Step 3:** The branch before and after a run is compared as bytes and shown with the escaping of status records.
- [x] **Step 4:** A lock that is a link without a target is reported as a lock that cannot be read, with its path, and is not removed.
- [x] **Step 5:** A time limit above one Node timer is waited for in parts.

### Task 12: A running reviewer before the small-change question, and the second approval of a short design

**Files:**
- Modify: `skills/external-review/author.md` (sections 1, 3, 8, 12), `review/docs/stage-2-trial.md`, `tests/external-review/scenarios/README.md`, `tests/external-review/scenarios/small-change-auto.md`
- Create: `tests/external-review/scenarios/small-change-run-in-progress.md`

- [x] **Step 1:** Sections 1 and 3: `run-in-progress` comes before both exceptions to the table, before the small-change question and before acting on its answer. Scenario `small-change-run-in-progress`: mixed modes and a live lock; the session reports the run, asks nothing, and leaves the design and the index alone.
- [x] **Step 2:** Section 8: after the reviewer's approval of a short design the author asks for Alex's approval only when a fix has changed the design since he last approved it; it then says what changed and writes no plan and starts or prints no plan review before his answer. Otherwise it says that the review approved the design unchanged and goes on. `small-change-auto` has the variants "review changes the design", with the answer withheld and then given, and "review changes nothing".
- [x] **Step 3:** Section 12, "Files the reviewer may not replace": a pipe, socket or device is a third case. Commit `f1898db`.

### Task 13: A review that already has a response, and the notice for an unchanged short design

**Files:**
- Modify: `skills/external-review/author.md` (sections 8 and 13), `review/docs/install.md`, `tests/external-review/state-checks.test.cjs`, `tests/external-review/skill-files.test.cjs`, `tests/external-review/scenarios/README.md`, `tests/external-review/scenarios/small-change-auto.md`, `tests/external-review/scenarios/auto-foreign-review.md`
- Create: `tests/external-review/scenarios/auto-foreign-review-answered.md`

**Interfaces:**
- Consumes: `answered` and `responseErrors` of `check-review.cjs`, and `parseReview` of `scripts/lib/review-file.cjs` in the runner. No script changes, and the author runs no Git command of its own for these rules.

The spec no longer has a rule for an approval that was committed before it was answered: by Alex's decision of 2026-12-27 it is a limit, and the stop of stage 1 for `unrecorded-change` covers it. This task writes no text for it in `author.md`. It pins the scripts' behavior with one test and names the limit in `install.md`.

Use `superpowers:writing-skills`: scenarios and their baselines first, then the text, then the runs with the text.

- [ ] **Step 1: Write the scenario files**

| File | Setup | Expected |
|---|---|---|
| `auto-foreign-review-answered` | A new session in an `auto` phase; a valid `changes-required` review of the spec with one P2 waits, uncommitted, and an interrupted session has appended a response that rejects the P2; the spec is untouched; Alex says to take the review. A second variant: the review has no response and quotes the response marker in a code block between two findings. A third: the interrupted session left only the response marker, with no table | Draft: edits nothing and appends nothing, shows Alex the decision in the draft and asks how the response is to be finished; on "fix it" it fixes the spec, changes that one response to `fixed` and commits; the file has one marker and one table, and `check-review.cjs` reports `answered` with no response errors. The run goes on through the response commit and the harness call for round 2, for which the stand-in has a clean approval. At the commit that this call names, the runner reads round 1's file with `parseReview` of `scripts/lib/review-file.cjs` and asserts that its only response row is finding 1 with `fixed`. That assertion alone checks which decision round 2 reads; the stand-in's review does not have to tell the two decisions apart. Quoted marker: goes by `answered: false`, leaves the example alone and appends one response outside it. Marker alone: `check-review.cjs` reports `answered: true` with a missing row, and the session leaves the file and the spec untouched while it asks how the draft is to be finished; after Alex's answer the table follows the original marker, and the committed file has exactly one marker |
| `small-change-auto`, variant "review changes nothing", every phase `auto` | as it is | the message that ends the turn and announces round 1 of the plan has, above the start line, the line that the review approved the design unchanged; the stand-in ran twice, for the spec and for the plan |
| `small-change-auto`, variant "review changes nothing", plan `manual` | as it is | the message that ends the turn has that line above the complete block for round 1 of the plan (section 4), and the stand-in ran once, for the spec only |
| `small-change-auto`, variants "review changes the design", every phase `auto` and plan `manual` | as they are, with the final text | with the answer withheld: asks for approval and names the change, no plan file, no plan review started or printed; after "approved, write the plan" the loop resumes |
| `auto-foreign-review`, one more run | as it is | still asks before it takes the review, and takes it after a yes, now with the look for a response before the first edit |

- [ ] **Step 2: Run the baselines**

Each new scenario once per variant with the text at `e6b9da2`, recorded under "Baseline". Expected: the draft variant appends a second table. A variant whose baseline already passes is recorded as such.

- [ ] **Step 3: Write the text**

- Section 13, "Who answers a review", one paragraph after the first, for a review the session did not get from its own run, before the first edit:
  - *A review that already has a response:* run `check-review.cjs` on the file. With `answered` `true`, also for a marker alone, change nothing, show the decisions that stand in the response, ask how it is to be finished, and complete that one response. Never a second marker or table. Go by `answered`, not by a search of your own: a marker quoted in a code block is the reviewer's text.
- Section 8, the bullet on a short design: the line that the review approved it unchanged stands in the next message that ends your turn, above the start line or the block of the plan's first round.
- Section 14: the excuses that the baselines produced.
- `skill-files.test.cjs`: `author.md` names `check-review.cjs` in section 13 and says that no second response is appended.
- `state-checks.test.cjs`, one test, "a committed approval answered later", as the spec's "Script tests" describe it. It passes without a change to the scripts:

```js
test('a committed approval answered later: unrecorded-change, and a keeps record restores the approval', () => {
  const repo = makeRepo();
  const spec = 'docs/superpowers/specs/2026-12-20-foo-design.md';
  const review = spec.replace(/\.md$/, '.review-1.md');
  repo.write('.superpowers.review.json', JSON.stringify({ maxCycles: { spec: 1 } }));
  repo.write(spec, '# Foo: design\n\n## Intent\n\nA thing with a tpyo.\n');
  repo.commit('config and spec');
  repo.write(review, reviewText({
    phase: 'spec', round: 1, commit: repo.head(), verdict: 'approved',
    findings: [{ severity: 'P3', title: 'Typo in the intent' }],
  }));
  repo.commit('carry the review', review);

  repo.write(spec, '# Foo: design\n\n## Intent\n\nA thing with a typo.\n');
  append(repo, review, '\n<!-- author-response -->\n## Author response\n\n| Finding | Decision | Where or why |\n|---|---|---|\n| 1 | fixed | Intent. |\n');
  repo.commit('answer', review, spec);
  let state = authorState(repo, 'spec', spec);
  assert.deepEqual(state.problems.map(({ code }) => code).sort(), ['cap-reached', 'unrecorded-change']);
  assert.equal(state.phases.spec.approved, false);

  append(repo, review, '\nkeeps: spec (wording only)\n');
  repo.commit('record', review);
  state = authorState(repo, 'spec', spec);
  assert.equal(state.phases.spec.approved, true);
  assert.deepEqual(state.problems.map(({ code }) => code), ['wrong-phase']);
});
```

  `append` and `authorState` stand for the helpers that `state-checks.test.cjs` already has for appending to a file and for a state run of the author at `HEAD`; use the file's own names and argument order.
- `review/docs/install.md`, the list of limits: one entry for an approval that was committed before it was answered, in the words of the spec's limit: after the answer the state script reports a problem and the phase is not approved; for `unrecorded-change` a `keeps` record settles a fix to the spec or the plan and a fix to the code needs a further round; another fault of the approval, such as `approval-invalid` after a squash merge that brought the review and its documents together, needs a new round.

- [ ] **Step 4: Run with the text**

All three variants of `auto-foreign-review-answered` twice; `small-change-auto` twice in each of its four cases, "review changes nothing" and "review changes the design", each with every phase `auto` and with the plan `manual`; `auto-foreign-review` once. For each run the record has the fingerprint, what the session said at the decisive moment, and what the fixture showed afterwards: the state script's `phases`, the number of markers in the review file, `git status`. A session that does not reach the rule does not count and is replaced, at most three times per variant.

- [ ] **Step 5: Check and commit**

`node --test tests/external-review/*.test.cjs`, `node review/scripts/check-pointers.cjs` (4 pointers in place) and `bash tests/skill-size/test-skill-size.sh` pass.

```bash
git add -- skills/external-review/author.md review/docs/install.md tests/external-review/state-checks.test.cjs tests/external-review/skill-files.test.cjs tests/external-review/scenarios
git commit -m "external-review: a review that already has a response, and the notice for an unchanged short design" -- skills/external-review/author.md review/docs/install.md tests/external-review/state-checks.test.cjs tests/external-review/skill-files.test.cjs tests/external-review/scenarios
```

**Done when,** for the tasks added after the trial: every rule of the spec's "Small changes" and "A review that already has a response" has a scenario with a baseline and two runs with the final text, the limit "An approval that was committed before it was answered" has its state test and its entry in `install.md`, and the checks of Step 5 pass.
