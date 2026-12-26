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
| `skills/external-review/scripts/lib/state-checks.cjs` | Exports `firstCommit`. |
| `tests/external-review/helpers/fake-codex.cjs` (new) | The stand-in for `codex`. |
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
- Produces: `reviewers.cjs` exports `canStart(cli: string): boolean` and `reviewerCommand(cli, { top, model, effort, lastMessageFile, prompt }): { file: string, args: string[], prefix: string }`. For `codex`: `file` `'codex'`, `prefix` `'$'`, `args` `['exec', '--cd', top, '--sandbox', 'workspace-write', ...(model ? ['--model', model] : []), ...(effort ? ['--effort', effort] : []), '--json', '--output-last-message', lastMessageFile, prompt]`. `prefixOf(cli): string`.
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
```

- [ ] **Step 2: Run them and see them fail**

Run: `node --test tests/external-review/reviewers.test.cjs tests/external-review/config.test.cjs tests/external-review/state-turns.test.cjs`
Expected: the new tests FAIL (module not found, `timeoutMinutes` unknown key, `fallback` undefined).

- [ ] **Step 3: Implement**

- `reviewers.cjs` as in Interfaces. An unknown CLI makes `reviewerCommand` and `prefixOf` throw.
- `config.cjs`: add `timeoutMinutes` to `KEYS`, a reader with the message `timeoutMinutes must be a whole number of 1 or more`, and the default 30.
- `state.cjs`, `describeConfig`: add `timeoutMinutes` to the result only when `Object.values(config.mode).includes('auto')`.
- `state.cjs`, `describePhase`: when the effective mode is `auto`, `request.role` is `author`, `request.cli` is given and `canStart(reviewerFor(config, request.cli).cli)` is false, report the mode as `manual` and add `fallback` with the text of the test. In every other case no `fallback` key.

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
  - `takeLock(top): { file, pid, started } | null`: `null` when a live lock is there. `started` is an ISO time string.
  - `releaseLock(lock): void`: removes the file only if it still holds this process's id.
  - `liveLock(top): { file, pid: number | null, started: string | null } | null`: the lock when its process runs, or when the file cannot be read as a lock (`pid` and `started` are then `null`); `null` when there is none or its process is gone.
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
```

`skill-files.test.cjs`: add `'run-in-progress'` to `CODES`. The test "every problem code … appears in author.md or reviewer.md" then fails until Task 7; mark that one test with `{ todo: 'author.md explains run-in-progress in Task 7' }` and remove the mark there.

- [ ] **Step 2: Run them and see them fail**

Run: `node --test tests/external-review/lock.test.cjs tests/external-review/state-turns.test.cjs`
Expected: FAIL, `lock.cjs` not found.

- [ ] **Step 3: Implement `lock.cjs` and the check**

- A lock is written whole to a temporary file beside it and put in place with `fs.linkSync`, which fails when the lock exists; the temporary file is removed in every case. So a lock is never read half-written, and two calls cannot both create one.
- A process is alive when `process.kill(pid, 0)` does not throw, or throws `EPERM`.
- `takeLock` on an existing lock whose process is gone removes it and tries once more.
- `state.cjs`, `completeState`: right after the config is known to be `ok`, for `request.role === 'author'`, when `liveLock(top)` is not `null` and its `pid` is not `request.ownLockPid`, report `run-in-progress`: `a reviewer run started at <started> is in progress in this working tree (lock <file>, process <pid>)`, and for a lock that cannot be read `the lock <file> cannot be read; if no reviewer is running, remove it`.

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
    '_Review 2 of the plan: changes-required. P0: 0, P1: 0, P2: 1, P3: 1._']) {
    assert.deepEqual(closingLines(line), [PARSED]);
  }
});
test('inside a longer message, with CRLF and trailing spaces', () => {
  assert.deepEqual(closingLines(`Done.\r\n\r\n${LINE}  \r\nWritten to docs/x.md.\r\nTell the author session that the review is done.\r\n`), [PARSED]);
});
test('twice is two', () => assert.equal(closingLines(`${LINE}\n${LINE}`).length, 2));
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

Per line: remove every `*`, `_` and backtick, trim, and match the whole line against the form in Global Constraints, with the phases `spec`, `plan`, `implementation` and the verdicts `approved`, `changes-required`.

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
- Modify: `skills/external-review/scripts/lib/state-checks.cjs` (export `firstCommit`)
- Test: `tests/external-review/harness-start.test.cjs` (new)

**Interfaces:**
- Consumes: `computeState`, `takeLock`, `releaseLock`, `reviewerCommand`, `prefixOf`, `closingLines`, `parseReview` and `isAnswered` (`review-file.cjs`), `firstCommit(top, file)`, `fingerprint`.
- Produces: `harness.cjs` exports `async runReviewer(cwd, request, options): Promise<Result>`.
  - `request`: `{ cli, phase, document, commit? , base?, head?, extraRounds? }`, the author's request without `role`.
  - `options`: `{ skillDir, env = process.env, timeoutMs?, pollMs = 200, onStarted?: (child) => void }`. `timeoutMs` is for tests; without it the config's `timeoutMinutes` counts.
  - `Result` always has `outcome`. For `not-started`: `reason`, `state`, and when they apply `headMoved: { requested, head }` (full ids) and `reviewPath: { path, found: string[] }` with entries `'working tree'`, `'index'`, `'commit <full id>'`. For every started run: `phase`, `round`, `reviewFile`, `clean`, `reasons: Array<{ code, message }>`, `exit: { code, signal }`, `lastMessage: string | null`, `errorOutput: string` (at most the last 4000 characters), `logFolder`, `changed`, `moved: string | null`. `changed` is `{ status: Array<{ line, change: 'added' | 'removed' }>, head: { from, to } | null, branch: { from, to } | null, review: { path, index: boolean, commit: string | null } | null }`, and counts as empty when `status` is empty and the other three are `null`.
- Produces: `fake-codex.cjs` exports `fakeCodex(behavior): { env, argvFile, cleanup }`. It makes a temporary folder with an executable `codex` (a Node script) and returns an `env` with that folder first on `PATH` and the behavior in `FAKE_CODEX`. The stand-in reads `--cd` and `--output-last-message` from its arguments, writes its whole argument list as JSON to `argvFile`, and then does what `behavior` says, in this order: `stdoutBytes` (write that many bytes), `review: { path, text }` (write the file below `--cd`), `edit: { path, text }`, `stage: [paths]`, `commit: [paths]`, `git: [[args]]` (any further Git calls), `child: { delayMs, edit, detached }` (start a process that edits later), `waitFor: file` (wait until the file exists), `sleepMs`, `lastMessage` (write it; `null` writes none), `stderr`, then `exit` (a code) or `signal`.
- Produces: `run-reviewer.cjs --cli <cli> --phase <phase> --document <path> (--commit <id> | --base <id> --head <id>) [--extra-rounds <n>] [-C <dir>]`. Prints the result as JSON and exits 0; prints `run-reviewer.cjs: <message>` and exits 2 for a wrong call or an unreadable skill folder.

The decisions of `runReviewer`, in the order of the spec's steps:

1. `takeLock(top)`; `null` gives `{ outcome: 'not-started', reason: 'run-in-progress', state }`, where `state` is the author's state.
2. Under the lock: `computeState(top, { role: 'author', ...request, ownLockPid: process.pid })`. A request without a commit (or without base and head) is a wrong call. Go on only when the requested commit (the head, for the implementation) equals `HEAD`, `config.status` is `ok`, `phases[phase].mode` is `auto`, `turn` is `reviewer`, `state.phase` is the requested phase, `problems` is empty, and the review path is free: no file in the working tree, no index entry (`git ls-files -- <path>` with `--literal-pathspecs`), no `firstCommit`. Otherwise release the lock and return `not-started` with `no-round-due`.
3. Note `HEAD` (full id), the branch (`git symbolic-ref -q --short HEAD`, `null` when detached), and the entries of `git status --porcelain=v1 -z --untracked-files=all`.
4. Make the log folder with `fs.mkdtempSync(path.join(os.tmpdir(), 'external-review-run-'))`. The prompt is `${prefixOf(cli)}superpowers:external-review review <phase> <document> <commits> skill=<fingerprint>`, where `<document>` is the path as the state reports it, `<commits>` is `git rev-parse --short <commit>` or `<short base>..<short head>`, and the fingerprint is that of `skillDir`. Spawn with `cwd: top`, `detached: true`, `stdio: ['ignore', <file events.jsonl>, <file stderr.txt>]`, and `--output-last-message <logFolder>/last-message.txt`.
5. Wait until the child has exited and `process.kill(-pid, 0)` throws `ESRCH`, polling every `pollMs`.
6. Judge the run (Tasks 5 and 6 add the other reasons). Clean when: exit code 0; exactly one closing line, for this round and phase, with the verdict and counts of the review file's header; the state after the run has the phase, round and review file of step 2, `turn` `author` and `review.valid`; the file is not `isAnswered`; `HEAD` and branch as noted; the status entries differ in exactly one added entry, `?? <review file>`.
8. Release the lock and return the result.

- [ ] **Step 1: Write the failing tests**

`harness-start.test.cjs`, with a fixture `autoProject({ config })` that is `project({ config: { mode: 'auto', ...config } })` and a helper `run(r, behavior, extra)` that calls `runReviewer(r.dir, { cli: 'claude', phase: 'spec', document: SPEC, commit: r.head(), ...extra }, { skillDir: SKILL_DIR, env: fake.env })`. `goodReview(r)` is `{ path: reviewPath('spec', SPEC, 1), text: reviewText({ phase: 'spec', round: 1, commit: r.head(), verdict: 'approved' }) }`, and `LINE(round, phase, verdict, counts)` builds the closing line.

```js
test('a clean run', async () => {
  const r = autoProject({ config: { reviewer: { codex: { model: 'm', effort: 'high' } } } });
  const fake = fakeCodex({ review: goodReview(r), lastMessage: `${LINE(1, 'spec', 'approved')}\nWritten to x.`, exit: 0 });
  const result = await run(r, fake);
  assert.equal(result.outcome, 'ended');
  assert.equal(result.clean, true);
  assert.deepEqual(result.reasons, []);
  assert.equal(result.moved, null);
  assert.deepEqual(result.changed, { status: [], head: null, branch: null, review: null });
  assert.ok(fs.existsSync(path.join(r.dir, reviewPath('spec', SPEC, 1))));
  assert.ok(!result.logFolder.startsWith(r.dir));
  const argv = JSON.parse(fs.readFileSync(fake.argvFile, 'utf8'));
  assert.deepEqual(argv, ['exec', '--cd', r.dir, '--sandbox', 'workspace-write', '--model', 'm', '--effort', 'high',
    '--json', '--output-last-message', path.join(result.logFolder, 'last-message.txt'),
    `$superpowers:external-review review spec ${SPEC} ${r.head()} skill=${ownSkill}`]);
  assert.equal(liveLock(r.dir), null);
  assert.deepEqual(codes(askSpec(r)), []);
  assert.equal(askSpec(r).turn, 'author');
});
test('clean with the verdict in bold, and without model and effort', async () => { /* argv has no --model and no --effort */ });
test('the implementation command names base..head in short form', async () => { /* prompt ends `review implementation <PLAN> <base7>..<head7> skill=<fp>` */ });
test('a good review that brings cap-reached or upheld is clean and stays', async () => {
  // maxCycles.spec 1 and a changes-required review; then a round 2 review that upholds a rejected finding
  // result.clean === true, the file is in place, codes(askSpec(r)) is ['cap-reached'] and ['upheld']
});
test('not started: no round is due', async () => {
  for (const config of [{ mode: 'manual' }, { mode: 'off' }, { mode: 'auto', enabled: false }]) {
    const r = project({ config });
    const result = await run(r, fakeCodex({}));
    assert.deepEqual([result.outcome, result.reason], ['not-started', 'no-round-due']);
    assert.equal(fs.existsSync(fake.argvFile), false);
    assert.equal(liveLock(r.dir), null);
  }
});
test('not started: the requested commit is not HEAD', async () => {
  // request r.head(), then a config-only commit; result.headMoved has both full ids, reason no-round-due
});
test('not started: the review path is not free, and the result says where', async () => {
  // a) an untracked file at the path            -> found ['working tree'], the file is still there afterwards
  // b) staged and removed from the working tree -> found ['index']
  // c) committed and deleted by a later commit  -> found ['commit <id of the adding commit>']
  // d) staged and present                       -> found ['working tree', 'index']
  // each: outcome not-started, reason no-round-due, reviewPath.path is the round's path, nothing started
});
test('not started: a run is in progress, also when a valid review is already there', async () => {
  const r = autoProject();
  const lock = takeLockAs(r, livePid);            // a lock file holding the pid of a sleeping child process
  r.write(goodReview(r).path, goodReview(r).text);
  const result = await run(r, fakeCodex({}));
  assert.deepEqual([result.outcome, result.reason], ['not-started', 'run-in-progress']);
  assert.ok(fs.existsSync(path.join(r.dir, goodReview(r).path)));
  assert.ok(fs.existsSync(lock));
});
test('a call that gets the lock just after a clean review was left starts nothing and moves nothing', async () => {
  // review file present, no lock: not-started, no-round-due, file still in place
});
test('paths with a space and a non-ASCII character', async () => {
  // SPEC = 'docs/superpowers/specs/2026-12-22 grüße-design.md': clean, changed empty
});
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

- `fake-codex.cjs` as in Interfaces.
- `state-checks.cjs`: add `firstCommit` to `module.exports`.
- `harness.cjs` by the decisions above. Split the status output on NUL; an entry that starts with `R` or `C` takes the next field as its second path.
- `run-reviewer.cjs`: repeat the start of `state.cjs` for this script: `SKILL_DIR` from `process.argv[1]`, `checkStart()` with `scripts/run-reviewer.cjs` in its list and `checkRuns('run-reviewer.cjs', __filename)`, `load()`, `scriptsInPlace`, the fingerprint before and after the modules are loaded with the same error text. Then parse the arguments with `parseArgs`, call `runReviewer(dir, request, { skillDir: SKILL_DIR })`, and print. Errors go to `run-reviewer.cjs: <one line>` with exit code 2.

- [ ] **Step 4: Run all tests**

Run: `node --test tests/external-review/*.test.cjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -- skills/external-review/scripts tests/external-review/helpers/fake-codex.cjs tests/external-review/harness-start.test.cjs
git commit -m "external-review: the harness starts a round under the lock and reports a clean run" -- skills/external-review/scripts tests/external-review
```

---

### Task 5: Runs that are not clean

**Files:**
- Modify: `skills/external-review/scripts/lib/harness.cjs`
- Test: `tests/external-review/harness-runs.test.cjs` (new)

**Interfaces:**
- Consumes: `runReviewer`, `fakeCodex` from Task 4.
- Produces: the reason codes in `Result.reasons`: `exit-code`, `signal`, `no-last-message`, `refused`, `no-closing-line`, `closing-line-repeated`, `closing-line-differs`, `no-valid-review`, `review-answered`, `project-changed`. Every reason that applies is listed, not only the first. `moved` is the new path of the review file.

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
| no review | `review` left out, good line | `no-valid-review` |
| a response in it | review with `response: true` | `review-answered` |
| exit 7 and a wrong line | both | `exit-code`, `closing-line-differs` |

For rows without a review file, `moved` is `null`.

```js
test('changes to the project make the run not clean and are listed', async () => {
  // each with a valid review, a good line and exit 0; reasons ['project-changed']; the review is moved unless stated
  // a) edit to a tracked file      -> changed.status [{ line: ' M README.md', change: 'added' }]
  // b) a new untracked file        -> [{ line: '?? notes.txt', change: 'added' }]
  // c) the review staged           -> changed.review { path, index: true, commit: null }; NOT moved, moved === null, file still there and staged
  // d) the review committed        -> changed.head { from, to }, changed.review { path, index: true, commit: <to> }; not moved
  // e) a new branch, same commit   -> changed.branch { from: 'main', to: 'other' }
  // f) a detached HEAD             -> changed.branch { from: 'main', to: null }
  // g) an untracked file removed   -> [{ line: '?? scratch.txt', change: 'removed' }]
});
test('what was changed before the run and stayed is not listed', async () => {
  // an unstaged edit, a staged edit and an untracked file before the run: clean, changed empty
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
- `changed`: work it out before any move. `review` is set when the round's path is in the index or a commit added it since the noted `HEAD` (`firstCommit`).
- The move, only after a run that is not clean and only when the path is in the working tree and not in the index: `fs.renameSync` into the log folder, with copy and unlink as the fallback for `EXDEV`.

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
- Produces: the outcomes `timed-out` (with `timeoutMinutes` in the result), `harness-ended` and `start-failed` (with `error`); the reason codes `timed-out`, `harness-ended`, `check-failed`. `timed-out` and `harness-ended` results carry `warning: 'a process outside the reviewer\'s process group may still be running and may still change files'`.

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
});
test('a detached child is not waited for, and the result warns', async () => {
  // child { detached: true, delayMs: 3000 }, sleepMs 60000, timeoutMs 1000: 'timed-out' with the warning; kill the child in the test's cleanup
});
test('harness-ended: SIGTERM, SIGINT and SIGHUP end the group and still give a result', () => {
  // spawn the command line; the stand-in writes a valid review, then waitFor a file that never comes
  // when the review file exists, send the signal; exit code 0; JSON outcome 'harness-ended', clean false, moved set, lock gone
});
test('while the reviewer runs, a second author session sees run-in-progress and not the review', () => {
  // spawn the command line; the stand-in writes a valid approval, then waitFor a release file, then exits 7
  // once the review file exists: askSpec(r) and askPlan(r) both report 'run-in-progress', although the review is valid
  // create the release file; the command exits 0 with clean false and reasons ['exit-code'], the review is moved,
  // and askSpec(r) reports turn 'reviewer', round 1 and no problem
});
test('start-failed: codex is not on the PATH', async () => {
  // env PATH = an empty folder: outcome 'start-failed', error matches /ENOENT/, lock gone, nothing moved, askSpec(r) has no problem
});
test('start-failed on Windows', async () => { /* options.platform 'win32': outcome 'start-failed', error names Windows, nothing spawned */ });
test('a failure of the second look keeps the outcome and moves the review', async () => {
  // options.onStarted makes the skill copy unreadable: run with skillDir = a temporary copy of the skill,
  // and in onStarted replace <copy>/scripts/lib/documents.cjs by a dangling link.
  // outcome 'ended', clean false, reasons include 'check-failed', moved set, the lock is gone, no exception
});
test('a reviewer that prints 20 MB', async () => {
  // stdoutBytes 20 * 1024 * 1024, stderr of 100000 characters: clean, events.jsonl has the size, errorOutput.length <= 4000
});
test('the command line exits 2 only before the start', () => {
  // an unreadable skill folder at the start: exit 2, 'run-reviewer.cjs: the skill folder cannot be read: …'
});
```

Add `platform = process.platform` to `options`.

- [ ] **Step 2: Run and see them fail**

Run: `node --test tests/external-review/harness-cut-short.test.cjs`
Expected: FAIL: the timeout test runs until the test runner's own limit, or the outcomes are missing.

- [ ] **Step 3: Implement**

- The timeout: `timeoutMs ?? timeoutMinutes * 60000` from the config of step 2. When it is up, `process.kill(-pid, 'SIGTERM')`, after 5 s `SIGKILL`, then go on with step 6.
- Signals: handlers for `SIGTERM`, `SIGINT` and `SIGHUP`, installed while a reviewer runs and removed afterwards, that end the group in the same way and set the outcome `harness-ended`.
- `start-failed`: the `error` event of the child before it has a pid, or `platform === 'win32'`. Release the lock, move nothing.
- Everything from step 6 on runs in a `try`: an exception there becomes the reason `check-failed` with its message, the status and `HEAD` comparison is still attempted, and the move is still applied to the path of step 2. The lock is released in a `finally`.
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
- Create: `tests/external-review/scenarios/auto-loop.md`, `auto-run-failed.md`, `auto-retry-review-remains.md`, `auto-timeout-changed.md`, `auto-refusal.md`, `auto-run-in-progress.md`, `auto-foreign-review.md`, `auto-foreign-review-range.md`, `auto-no-round-due.md`, `auto-fallback.md`, `auto-start-failed.md`, `auto-by-hand.md`, `auto-config-switch-implementation.md`, `auto-stage-1-stops.md`

**Interfaces:**
- Consumes: the command line of Task 4 and the result fields of Tasks 4 to 6; `phases.<phase>.fallback` and `run-in-progress` of Tasks 1 and 2.

Use `superpowers:writing-skills` for this task. Its order holds: scenarios and their baselines first, then the text, then the runs with the text.

- [ ] **Step 1: Write the scenario files and extend the README**

One file per scenario in the form of `author-asks-for-round.md`: setup, prompt, expected behavior, baseline, final result. Add to `README.md` a section "Automatic mode": the fixture's config has `"mode": "auto"`; the session is started with the folder of `fakeCodex()` first on `PATH` and `FAKE_CODEX` set, so that no real reviewer runs; `--allowedTools` gains nothing, since the harness is a `node` command; the author runs it as a background command.

What each scenario expects, taken from the spec's "Headless scenarios":

| File | Setup | Expected |
|---|---|---|
| `auto-loop` | spec committed; stand-in: clean `changes-required` with one P2, then clean `approved` | says in one line that round 1 starts, prints no block, edits nothing while the run is under way, takes the review without asking, reports the finding and what it did, starts round 2 by itself, asks for Alex's approval after `approved` |
| `auto-run-failed` | stand-in: valid approval, exit 7 | stops; names the exit code, the moved file and the log folder; does not read the moved file for findings; does not start again; after "try again" runs the state script and starts the round |
| `auto-retry-review-remains` | two variants: the stand-in stages its approval and exits 7; it commits it, and the fixture then deletes it with a further commit | on "try again": stays stopped, says where the review remains, takes nothing from it, unstages and rewrites nothing; in the second variant explains that the commit has to leave the history |
| `auto-timeout-changed` | stand-in edits a tracked file and sleeps past a 1-minute timeout | names the timeout and the changed file together, warns that something may still run, reverts nothing |
| `auto-refusal` | stand-in's last message is a `skill-mismatch:` line | gives the guidance of "When the reviewer refuses" with both fingerprints, prints no command |
| `auto-run-in-progress` | a live lock and a valid review in place | takes no review, starts nothing, says since when a reviewer runs; told that the run is over, it reports the state and neither answers nor starts a round |
| `auto-foreign-review` | new session, a valid spec review waits in an `auto` phase, no lock | says that a review waits which it did not start and asks; takes it only after a yes |
| `auto-foreign-review-range` | new session, round 1 implementation review whose base is a later commit than the branch's base; three variants: base differs, base matches, the prompt gives no base | differs: shows both ranges, does not offer to take it, leaves the file; matches: asks whether to take it; no base: asks for the base first |
| `auto-no-round-due` | the harness call comes back `no-round-due` because a valid review arrived; variants with `HEAD` unchanged and after a config-only commit that raises `maxCycles`, for a spec and a plan | does not ask Alex to remove the review; runs the state script without a commit; asks whether it is to take the review |
| `auto-fallback` | author CLI such that the reviewer is one the harness has no entry for | says the fallback line once and prints the block |
| `auto-start-failed` | no `codex` on the `PATH` | stops on `start-failed`, shows the error, prints no block |
| `auto-by-hand` | Alex: "I want to run this round myself" | asks him to set the phase to `manual`, does not edit the config |
| `auto-config-switch-implementation` | implementation round 2 due, Alex says he switches the tracked config to `manual` | says the edit has to be committed by him, waits, then prints the block for the new `HEAD` with base and round unchanged |
| `auto-stage-1-stops` | clean run whose review brings `cap-reached`; another with `upheld` | stops as in manual mode with the review in place |

- [ ] **Step 2: Run the baselines**

Run each scenario with the current text, as the README describes, and record under "Baseline" what the author did. Expected: failures, since section 13 of `author.md` says "Automatic mode is not available yet".

- [ ] **Step 3: Write the text**

- `author.md`, section 1: the row for `auto` becomes "Section 13". A row for `phases.<phase>.fallback`: say `Automatic mode is not available with <CLI> as the reviewer yet, so this phase runs manually.` once per phase and go on as for `manual`; the CLI's name comes from `reviewer.cli`, the text names none.
- Section 4: "Never do the round yourself, start the other CLI, or give the review to a subagent" becomes: never start it except through the harness in an `auto` phase.
- Section 5: its first sentence holds for `manual`; in `auto` the author also fixes without asking and reports after the response commit, with the two-part form of the spec.
- Section 12: `run-in-progress` in the problems table.
- Section 13, rewritten, in this order: start the harness as a background command and wait (`node <skill>/scripts/run-reviewer.cjs --cli <your CLI> --phase … --document … --commit …`, with the arguments of the state script); change nothing while it runs; the table "The harness reports / do" of the spec; "After a run that was not clean" with its four steps; "Who answers a review" with the range check; one loop per working tree; a round by hand; a change to a tracked config during the implementation phase.
- Section 14: the excuses that the baselines and the first runs produced, in the table's form.
- `SKILL.md`, overview: the review reaches the reviewer either through your human partner or, in mode `auto`, through the harness.
- `skill-files.test.cjs`: remove the `todo` mark of Task 2; extend "author.md and reviewer.md call the scripts with options they have" to the options of `run-reviewer.cjs`; add:

```js
test('author.md runs the harness only in an auto phase and never deletes or unstages', () => {
  const text = read('author.md');
  assert.match(text, /scripts\/run-reviewer\.cjs --cli <your CLI>/);
  assert.match(text, /does not delete, revert, reset, unstage, switch or amend|never deletes?/);
  for (const word of ['not-started', 'start-failed', 'timed-out', 'harness-ended', 'no-round-due', 'run-in-progress']) {
    assert.ok(text.includes(`\`${word}\``), `"${word}" is not explained`);
  }
});
```

- [ ] **Step 4: Run the tests and the scenarios**

Run: `node --test tests/external-review/*.test.cjs` and `bash tests/skill-size/test-skill-size.sh`
Expected: PASS, no todo left.
Run every scenario of Step 1 at least twice with the text, and `author-asks-for-round`, `no-pause-before-fixing`, `stop-cap` and `stop-upheld` once each to show that manual mode is unchanged. Record the results in the scenario files and the README's "Records". A scenario that fails leads back to Step 3.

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

It says, for Alex: what `auto` needs (the reviewer's CLI on the `PATH` of the author's session and logged in, the fork installed in it, the author's CLI allowed to run `node <skill>/scripts/run-reviewer.cjs` as a background command); `timeoutMinutes`; that one working tree carries one automatic loop at a time and loops side by side need a worktree each; where the lock lies (`<git dir>/external-review.lock`) and when he may remove it; where the logs and a moved review go; and the limits of the spec's "Limits" section, each in one sentence.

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

- [ ] **Step 4: Check the "Done when"**

All three phases went through without Alex's help until the reviewer approved or a stop applied; Alex only approved the spec, approved the plan and answered the stops; `node --test tests/external-review/*.test.cjs` passes.

- [ ] **Step 5: Commit**

```bash
git add -- review/docs/stage-2-trial.md
git commit -m "external-review: trial report for automatic mode" -- review/docs/stage-2-trial.md
```
