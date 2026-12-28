# External Review Stage 3 (Swapped Roles) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** With mode `auto` for a phase, a Codex author starts Claude Code as the reviewer through the harness, waits for it inside its turn, takes a review only after a clean run, and stops with a clear message after any other run.

**Architecture:** The harness's table of reviewers gets a second entry, `claude`, started with `claude -p` in its own Bash sandbox and without the project's settings. An entry now also says how the reviewer's last message is read: Codex writes a file, Claude Code prints `result` lines, of which every one counts for an error and the last one for the closing line. With an entry for each CLI the fallback to `manual` goes. `author.md` gets a second way to run the harness, blocking and outside the sandbox, told apart from the first through the prefix table.

**Tech Stack:** Node 20, CommonJS (`.cjs`), `node:child_process`, `node:fs`, `node:test`. No dependencies.

**Spec:** [`review/docs/superpowers/specs/2026-12-28-external-review-stage-3-design.md`](../specs/2026-12-28-external-review-stage-3-design.md)

## Global Constraints

- Scripts and tests are `.cjs` (the repository's `package.json` has `"type": "module"`). Zero dependencies, built-in modules only.
- Tests run with `node --test tests/external-review/*.test.cjs` from the repository's top folder. Today 552 pass. They stay green, changed only where the fallback is concerned.
- Everything changed lives in `skills/external-review/`, `tests/external-review/` and `review/docs/`. Upstream skill files are not touched; `node review/scripts/check-pointers.cjs` still prints 4 pointers in place, and `bash tests/skill-size/test-skill-size.sh` passes.
- Every new module is a plain file below `scripts/lib/`. `scripts/lib/request.cjs` still requires only `git.cjs`.
- `reviewer.md` and `SKILL.md` are not changed at all. `author.md` names no CLI before its last section, "Command prefixes"; `tests/external-review/skill-files.test.cjs` holds it to that, and that test stays.
- The harness stays one blocking command that prints one JSON object and stores nothing but its lock. Lock, timeout, process group, signals, the comparison of the project, the result's fields and the move of a review are not changed.
- The reviewer's command, character for character: `claude -p <command> --setting-sources user --settings {"sandbox":{"enabled":true,"allowUnsandboxedCommands":false,"failIfUnavailable":true}} --permission-mode acceptEdits --allowedTools Bash Read Glob Grep --no-session-persistence --output-format stream-json --verbose`, then `--model <model>` and `--effort <effort>` when `reviewer.claude` sets them. `<command>` is `/superpowers:external-review review <phase> <document> <commits> skill=<fingerprint>`.
- Claude Code 2.1.358 or later is a requirement in `install.md`. The harness checks no version.
- Skill text is written with `superpowers:writing-skills`. Where that skill asks for test sessions with subagents, run headless sessions as `tests/external-review/scenarios/README.md` describes instead.
- All work happens in `/home/alex/projects/alex/superpowers` on the branch `review`, not in a linked worktree: Codex copies the plugin from that checkout, and Claude Code reads it there.
- Every change below `skills/external-review/` changes the fingerprint. Codex's copy is a snapshot that only Alex refreshes, at the hand-offs this plan names: `codex plugin remove superpowers@superpowers-dev`, then `codex plugin add superpowers@superpowers-dev`. Never run these yourself. A hand-off is done when `diff -rq skills/external-review ~/.codex/plugins/cache/superpowers-dev/superpowers/7.1.0/skills/external-review` prints nothing.
- A `claude` or `codex` that a task starts must not inherit the session variables of the Claude Code session that runs the task. Start it through `env` with `-u` for every variable whose name begins with `CLAUDE` or `ANTHROPIC`.
- The harness is tested on Linux. macOS counts as untested, and on Windows it starts nothing, as in stage 2.
- Nothing is pushed.

## Review Focus

- A line of many megabytes in the reviewer's output, such as a tool result: the reader of `result` lines works through the log in chunks and does not fail. Test in Task 1.
- A last line that was cut off, because the reviewer was ended at the timeout: it is ignored, and the lines before it count. Test in Task 1.
- A `result` object that is not a line of its own, nested in another event or quoted in a tool's output: it is no result line. Test in Task 1.
- A character of several bytes that lies across the edge of two chunks: the last message has it intact. Test in Task 1.
- The closing line inside a code fence in the last message, as the replayed reviewer printed it: the run is still clean. Test in Task 2.

## File Structure

| File | Responsibility |
|---|---|
| `skills/external-review/scripts/lib/last-message.cjs` (new) | Reads a reviewer's last message from its logs: a whole file, or the `result` lines of a stream. |
| `skills/external-review/scripts/lib/reviewers.cjs` | One entry per reviewer CLI: prefix, arguments, and how its last message is read. |
| `skills/external-review/scripts/lib/reviewer-process.cjs` | Starts the entry's command; no longer reads the last message. |
| `skills/external-review/scripts/lib/harness.cjs` | Asks the entry for the last message, reports `reviewer-error`, explains a lock that cannot be written. |
| `skills/external-review/scripts/lib/state.cjs` | Loses the fallback. |
| `tests/external-review/helpers/fake-codex.cjs` | Also makes a stand-in for `claude`. |
| `tests/external-review/last-message.test.cjs` (new) | Tests of the reader. |
| `tests/external-review/{reviewers,harness-start,harness-runs,state-turns,fake-codex,skill-files}.test.cjs` | Script tests, extended. |
| `skills/external-review/author.md` | Section 13 for both ways, sections 1 and 3 without the fallback. |
| `tests/external-review/scenarios/codex-auto-*.md` (new), `scenarios/README.md`, `scenarios/auto-fallback.md` | Headless scenarios. |
| `review/docs/install.md` | Automatic mode in both directions. |
| `review/docs/stage-3-trial.md` (new) | The real run through the harness, and the live run. |

---

### Task 1: The reader of a reviewer's last message

**Files:**
- Create: `skills/external-review/scripts/lib/last-message.cjs`
- Test: `tests/external-review/last-message.test.cjs`

**Interfaces:**
- Produces: `readWhole(file: string): string | null`, the text of a file or `null` when there is none (today's `readLog` of `reviewer-process.cjs`, which Task 2 removes there).
- Produces: `readResultLines(file: string): { text: string | null, error: string | null }`. A result line is a line of the file that parses as a JSON object whose own `type` is `"result"`. `text` is the `result` field of the last result line when it is a string, else `null`. `error` is `null`, or for the first result line whose `is_error` is `true`: `` `result line ${n} of ${count} reports an error (${subtype})` ``, with `no subtype` where the line has none. Without a file both are `null`.

- [ ] **Step 1: Write the failing tests**

In `tests/external-review/last-message.test.cjs`, with a helper `log(...lines)` that writes the lines, joined with `\n`, to a new file in a temporary folder and returns its path, and:

```js
const result = (fields = {}) => JSON.stringify({ type: 'result', subtype: 'success', is_error: false, ...fields });
const INIT = JSON.stringify({ type: 'system', subtype: 'init' });

test('the last result line gives the last message', () => {
  assert.deepEqual(readResultLines(log(INIT, result({ result: 'first' }), INIT, result({ result: 'second' }), '')),
    { text: 'second', error: null });
  assert.deepEqual(readResultLines(log(result({ result: 'a' }), result())), { text: null, error: null });
  assert.deepEqual(readResultLines(log(result({ result: '' }))), { text: '', error: null });
  assert.deepEqual(readResultLines(log(result({ result: 7 }))), { text: null, error: null });
});

test('no file and no result line give no last message', () => {
  assert.deepEqual(readResultLines(path.join(os.tmpdir(), 'no-such-file.jsonl')), { text: null, error: null });
  assert.deepEqual(readResultLines(log(INIT, '')), { text: null, error: null });
  assert.deepEqual(readResultLines(log('')), { text: null, error: null });
});

test('an error in any result line is kept, also when a later one succeeds', () => {
  const failed = result({ is_error: true, subtype: 'error_during_execution' });
  assert.deepEqual(readResultLines(log(failed, result({ result: 'ok' }))),
    { text: 'ok', error: 'result line 1 of 2 reports an error (error_during_execution)' });
  assert.deepEqual(readResultLines(log(result({ result: 'ok' }), result({ is_error: true, result: 'API Error' }))),
    { text: 'API Error', error: 'result line 2 of 2 reports an error (success)' });
  assert.equal(readResultLines(log(failed, failed)).error, 'result line 1 of 2 reports an error (error_during_execution)');
  assert.equal(readResultLines(log(JSON.stringify({ type: 'result', is_error: true }))).error,
    'result line 1 of 1 reports an error (no subtype)');
  assert.equal(readResultLines(log(result({ is_error: 'true' }))).error, null);
  // Every line is parsed: a type written with an escape is still the type.
  assert.deepEqual(readResultLines(log('{"type":"res\\u0075lt","is_error":true}', result({ result: 'ok' }))),
    { text: 'ok', error: 'result line 1 of 2 reports an error (no subtype)' });
});

test('only a line of its own is a result line', () => {
  const nested = JSON.stringify({ type: 'user', note: { type: 'result', is_error: true, result: 'x' } });
  const quoted = JSON.stringify({ type: 'assistant', text: result({ is_error: true, result: 'x' }) });
  assert.deepEqual(readResultLines(log(nested, quoted, '[1]', 'null', '"result"')), { text: null, error: null });
});

test('a last line that was cut off is ignored', () => {
  assert.deepEqual(readResultLines(log(result({ result: 'done' }), '{"type":"result","is_err')), { text: 'done', error: null });
});

test('a line of many megabytes, CRLF, and a character across the edge of a chunk', () => {
  const big = JSON.stringify({ type: 'user', content: 'x'.repeat(8 * 2 ** 20) });
  assert.equal(readResultLines(log(big, result({ result: 'after' }))).text, 'after');
  assert.equal(readResultLines(log(`${result({ result: 'crlf' })}\r`, '')).text, 'crlf');
  // The first euro sign, 3 bytes, starts at the last byte of the first chunk of 64 KiB.
  const text = `${'a'.repeat(65471)}${'€'.repeat(40)}`;
  assert.equal(Buffer.from(result({ result: text })).indexOf('€'), 65535);
  assert.equal(readResultLines(log(result({ result: text }))).text, text);
});

test('readWhole gives the text, or null without a file', () => {
  assert.equal(readWhole(log('one', 'two')), 'one\ntwo');
  assert.equal(readWhole(path.join(os.tmpdir(), 'no-such-file.txt')), null);
  assert.throws(() => readWhole(os.tmpdir()), { code: 'EISDIR' });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `node --test tests/external-review/last-message.test.cjs`
Expected: FAIL, `Cannot find module '…/scripts/lib/last-message.cjs'`.

- [ ] **Step 3: Implement `readWhole` and `readResultLines` in `scripts/lib/last-message.cjs`**

`readResultLines` reads the file with `fs.readSync` in chunks of 64 KiB and never holds more than one line. It splits at the byte `\n` and decodes a line as UTF-8 only when it is whole, so that no character is cut. Every complete line is parsed, with no filter on its bytes before that: whether it is a result line is decided on the parsed object alone. A line that does not parse is skipped. The file is closed in a `finally`.

- [ ] **Step 4: Run the tests**

Run: `node --test tests/external-review/last-message.test.cjs`
Expected: PASS, 7 tests.

- [ ] **Step 5: Commit**

```bash
git add -- skills/external-review/scripts/lib/last-message.cjs tests/external-review/last-message.test.cjs
git commit -m "external-review: read a reviewer's last message from a file or from result lines" -- skills/external-review/scripts/lib/last-message.cjs tests/external-review/last-message.test.cjs
```

---

### Task 2: The harness starts `claude`, and the fallback goes

**Files:**
- Modify: `skills/external-review/scripts/lib/reviewers.cjs`, `reviewer-process.cjs`, `harness.cjs`, `state.cjs`
- Modify: `tests/external-review/helpers/fake-codex.cjs`
- Test: `tests/external-review/reviewers.test.cjs`, `fake-codex.test.cjs`, `harness-start.test.cjs`, `harness-runs.test.cjs`, `state-turns.test.cjs`

**Interfaces:**
- Consumes: `readWhole`, `readResultLines` of Task 1.
- Produces, in `reviewers.cjs`: `reviewerCommand(cli, { top, model, effort, lastMessageFile, prompt }): { file, args, prefix }` for `codex` as today and for `claude` with the arguments of Global Constraints; `prefixOf('claude') === '/'`; `lastMessageOf(cli, logs): { text, error }`, where `logs` is what `logsIn()` returns. `canStart` is removed. An unknown name still throws `no way to start <cli> as the reviewer`.
- Produces, in the harness's result: the reason code `reviewer-error`, with the `error` of `lastMessageOf` as its message. It is reported before the reasons of `judge`. The harness writes no file with the last message it has read: with `claude` as the reviewer the log folder holds `events.jsonl` and `stderr.txt`, and the result's `lastMessage` carries the text.
- Produces, in `helpers/fake-codex.cjs`: `fakeClaude(...behaviors)`, which returns what `fakeCodex` returns plus `cwd(n)`, the working folder of call `n`. New behavior key `results`, a list of `{ text?: string, isError?: boolean }`.
- The state script no longer reports `phases.<phase>.fallback`.

- [ ] **Step 1: Write the failing tests of the entry**

Replace the two tests of `tests/external-review/reviewers.test.cjs` that concern `claude` and `canStart`:

```js
const SETTINGS = '{"sandbox":{"enabled":true,"allowUnsandboxedCommands":false,"failIfUnavailable":true}}';
const claudeArgs = (prompt, ...settings) => ['-p', prompt, '--setting-sources', 'user', '--settings', SETTINGS,
  '--permission-mode', 'acceptEdits', '--allowedTools', 'Bash', 'Read', 'Glob', 'Grep',
  '--no-session-persistence', '--output-format', 'stream-json', '--verbose', ...settings];

test('the claude command, with and without model and effort', () => {
  const base = { top: '/p', lastMessageFile: '/l/last-message.txt', prompt: '/x review spec a.md abc skill=0123456789ab' };
  assert.deepEqual(reviewerCommand('claude', base), { file: 'claude', args: claudeArgs(base.prompt), prefix: '/' });
  assert.deepEqual(reviewerCommand('claude', { ...base, model: 'm', effort: 'high' }).args,
    claudeArgs(base.prompt, '--model', 'm', '--effort', 'high'));
  assert.deepEqual(reviewerCommand('claude', { ...base, model: '', effort: '' }).args.slice(-4), ['--model', '', '--effort', '']);
  assert.equal(prefixOf('claude'), '/');
});

test('a name without an entry cannot be started', () => {
  for (const call of [reviewerCommand, prefixOf, lastMessageOf]) {
    assert.throws(() => call('gemini', {}), { message: 'no way to start gemini as the reviewer' });
  }
});

test('each reviewer says where its last message is', () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'logs-'));
  const logs = { events: path.join(folder, 'events.jsonl'), lastMessage: path.join(folder, 'last-message.txt') };
  assert.deepEqual(lastMessageOf('codex', logs), { text: null, error: null });
  fs.writeFileSync(logs.lastMessage, 'from the file');
  fs.writeFileSync(logs.events, `${JSON.stringify({ type: 'result', is_error: false, result: 'from the stream' })}\n`);
  assert.deepEqual(lastMessageOf('codex', logs), { text: 'from the file', error: null });
  assert.deepEqual(lastMessageOf('claude', logs), { text: 'from the stream', error: null });
});
```

The existing test of the `codex` command keeps its assertions about `codex`; its lines about `claude` go.

- [ ] **Step 2: Write the failing tests of the stand-in**

In `tests/external-review/fake-codex.test.cjs`, in the form of the test that is there: `fakeClaude` delivers two rounds. Called as the harness calls `claude`, in the fixture's top folder, with `claudeArgs('/superpowers:external-review review spec <SPEC> <head> skill=<ownSkill>')`, it writes the review of round 1, exits 0, and its standard output is two lines: `{"type":"system","subtype":"init"}` and a result line whose `result` is the closing line followed by `\nWritten to <review file>.`. `fake.cwd(1)` is the top folder. A behavior `{ review: {}, results: [{ text: 'a' }, { isError: true }, { text: '{line}' }] }` prints three result lines: `result` `"a"`; `is_error` `true`, `subtype` `"error_during_execution"` and no `result` key; the closing line. A behavior `{ review: {}, lastMessage: null }` prints no result line.

- [ ] **Step 3: Write the failing tests of the harness**

Add to `tests/external-review/harness-start.test.cjs`, in a section "Claude Code as the reviewer". `run(r, fake, { cli: 'codex' })` makes Codex the author, so that the reviewer is `claude`:

```js
test('claude: a clean run', async () => {
  const r = autoProject({ config: { reviewer: { claude: { model: 'm', effort: 'high' }, codex: { model: 'other' } } } });
  const fake = fakeClaude({ review: {}, stderr: 'a warning' });
  const result = await run(r, fake, { cli: 'codex' });
  assertClean(result);
  assert.deepEqual([result.phase, result.round, result.reviewFile], ['spec', 1, specReviewPath(1)]);
  assert.equal(result.lastMessage, `${LINE(1, 'spec', 'approved', [0, 0, 0, 0])}\nWritten to ${specReviewPath(1)}.`);
  assert.equal(result.errorOutput, 'a warning');
  assert.deepEqual(fs.readdirSync(result.logFolder).sort(), ['events.jsonl', 'stderr.txt']);
  assert.deepEqual(fake.argv(1), claudeArgs(`/superpowers:external-review review spec ${SPEC} ${r.head()} skill=${ownSkill}`,
    '--model', 'm', '--effort', 'high'));
  assert.equal(fake.cwd(1), r.dir);
  assert.equal(askSpec(r, { cli: 'codex' }).turn, 'author');
});

test('claude: called from a subfolder, a path with a space, and the closing line in a code fence', async () => {
  const document = 'docs/superpowers/specs/2026-12-22 grüße-design.md';
  const r = autoProject();
  r.write(document, '# Grüße\n');
  r.commit('another spec');
  const fake = fakeClaude({ review: {}, lastMessage: 'Done.\n\n```\n{line}\nWritten.\n```\n' });
  const { runReviewer } = require(path.join(SKILL_DIR, 'scripts/lib/harness.cjs'));
  const result = await runReviewer(path.join(r.dir, 'docs'),
    { cli: 'codex', phase: 'spec', document, commit: r.head() }, { skillDir: SKILL_DIR, env: fake.env });
  assertClean(result);
  assert.equal(fake.cwd(1), r.dir);
  assert.equal(fake.argv(1)[1], `/superpowers:external-review review spec ${document} ${r.head()} skill=${ownSkill}`);
});

test('claude: two rounds through the harness', async () => {
  // As 'two rounds through the harness', with fakeClaude and { cli: 'codex' } in both calls of run().
  // The command is the argument after -p, so the check of the second round's commit reads:
  assert.ok(fake.argv(2)[1].includes(` ${r.head()} skill=`));
});

test('claude: start-failed without claude on the PATH', async () => {
  const r = autoProject();
  const fake = fakeCodex({ review: {} });
  assertStartFailed(r, fake, await run(r, fake, { cli: 'codex' }), 'claude', 'ENOENT');
});
```

In the existing test "not started: an invalid config, another phase, a problem, a reviewer the harness cannot start", remove the case `[autoProject(), { cli: 'codex' }, []]` and the last five words of the name.

Add to `tests/external-review/harness-runs.test.cjs`:

```js
const SANDBOX_ERROR = 'Error: sandbox required but unavailable: bubblewrap (bwrap) not installed\n';

test('claude: runs that are not clean', async () => {
  const cases = {
    'a result line with is_error': [{ results: [{ text: '{line}', isError: true }] }, ['reviewer-error']],
    'no result line': [{ lastMessage: null }, ['no-last-message']],
    'a result without the closing line': [{ lastMessage: 'Done.' }, ['no-closing-line']],
    'a sandbox that is missing': [{ results: [{ isError: true }], stderr: SANDBOX_ERROR, exit: 1 },
      ['reviewer-error', 'exit-code', 'no-last-message']],
    'an error first and the closing line last': [{ results: [{ text: 'API Error: 400', isError: true }, { text: '{line}' }] },
      ['reviewer-error']],
    'the closing line first and a follow-up last': [{ results: [{ text: '{line}' }, { text: 'The background command has ended.' }] },
      ['no-closing-line']],
  };
  for (const [name, [behavior, reasons]] of Object.entries(cases)) {
    const r = autoProject();
    const fake = fakeClaude({ review: {}, ...behavior });
    const result = await run(r, fake, { cli: 'codex' });
    assertNotClean(r, result, reasons, name);
    assertMoved(r, result, goodReview(r), name);
  }
});

test('claude: the reasons say what the reviewer reported', async () => {
  const r = autoProject();
  const result = await run(r, fakeClaude({ review: {}, results: [{ isError: true }], stderr: SANDBOX_ERROR, exit: 1 }), { cli: 'codex' });
  assert.equal(messageOf(result, 'reviewer-error'), 'result line 1 of 1 reports an error (error_during_execution)');
  assert.equal(result.errorOutput, SANDBOX_ERROR);
  assert.deepEqual(result.exit, { code: 1, signal: null });
  assert.equal(result.lastMessage, null);
});

test('claude: a progress message first and the closing line last is clean', async () => {
  const r = autoProject();
  const fake = fakeClaude({ review: {}, results: [{ text: 'The tests run in the background.' }, { text: '{line}' }] });
  const result = await run(r, fake, { cli: 'codex' });
  assert.deepEqual([result.outcome, result.clean, result.reasons, result.moved], ['ended', true, [], null]);
  assert.equal(result.lastMessage, GOOD);
  assert.ok(isThere(inProject(r, REVIEW)));
});
```

In `tests/external-review/state-turns.test.cjs`: delete the tests "auto: with a reviewer that cannot be started the phase is reported as manual" and "auto: an opted-out change and a disabled project have no fallback", delete the line about `fallback` in "auto: the timeout is reported only when a phase is set to auto", and add:

```js
test('auto: both authors get auto, and no state has a fallback', () => {
  for (const cli of ['claude', 'codex']) {
    const s = askSpec(project({ config: { mode: 'auto' } }), { cli });
    assert.deepEqual(modes(s), ['auto', 'auto', 'auto']);
    assert.equal(s.reviewer.cli, cli === 'claude' ? 'codex' : 'claude');
    for (const phase of PHASES) assert.equal('fallback' in s.phases[phase], false);
  }
});
```

- [ ] **Step 4: Run them to see them fail**

Run: `node --test tests/external-review/*.test.cjs`
Expected: FAIL in the five files above, first with `fakeClaude is not a function` and `lastMessageOf is not a function`. Every other file passes.

- [ ] **Step 5: Extend the stand-in in `tests/external-review/helpers/fake-codex.cjs`**

One builder makes both stand-ins; `fakeCodex` and `fakeClaude` differ in the name of the executable. `standIn()` takes its kind from the name it was called by, `path.basename(process.argv[1])`. As `claude` it:

- writes `cwd-<call>` with its working folder, takes that folder as the top folder, and reads the request from the argument after `-p`, which starts with `/superpowers:external-review review `;
- prints `{"type":"system","subtype":"init"}` first, and at the place where `codex` writes its last-message file prints its result lines: those of `results`, or one with the text that `lastMessage` gives, by the same default and the same `{line}` rule as for `codex`, or none when `lastMessage` is `null`. A result line is `{ type: 'result', subtype: isError ? 'error_during_execution' : 'success', is_error: Boolean(isError) }` plus `result` when `text` is given;
- ignores `lastMessageFolder` and `removeLogFolder`, which are about the file.

The variable names `FAKE_CODEX_DIR` and `FAKE_CODEX_STATE` stay for both.

- [ ] **Step 6: Implement the entry and wire it in**

- `reviewers.cjs`: the entry `claude` with prefix `/`, the arguments of Global Constraints and `lastMessage: (logs) => readResultLines(logs.events)`. The entry `codex` gets `lastMessage: (logs) => ({ text: readWhole(logs.lastMessage), error: null })`. Export `lastMessageOf(cli, logs)`; remove `canStart`.
- `reviewer-process.cjs`: `startReviewer` also returns `cli`. `readLog` goes, with its export.
- `harness.cjs`, in `conclude`: the last message is `attempt(() => lastMessageOf(cli, logs))`. When it has an `error`, `report('reviewer-error', error)`, before `judge` is called. `judge` gets the object and the result its `text`, as today.
- `state.cjs`: remove `fallBack`, its call and the import of `canStart`.

- [ ] **Step 7: Run all tests**

Run: `node --test tests/external-review/*.test.cjs`
Expected: PASS, no test skipped.

- [ ] **Step 8: Commit**

```bash
git add -- skills/external-review/scripts/lib tests/external-review
git commit -m "external-review: the harness starts claude as the reviewer, and no phase falls back to manual" -- skills/external-review/scripts/lib tests/external-review
```

---

### Task 3: A lock that cannot be written

**Files:**
- Modify: `skills/external-review/scripts/lib/harness.cjs`
- Test: `tests/external-review/harness-start.test.cjs`

**Interfaces:**
- Produces: when taking the lock fails with a system error, `run-reviewer.cjs` exits 2, prints no JSON, and its one line on standard error is `run-reviewer.cjs: the lock could not be written: <the system's message>. No reviewer was started. One possible cause is a sandbox that protects the Git folder; if this command ran inside one, run it outside the sandbox.` Task 5 quotes the words `the lock could not be written`.

- [ ] **Step 1: Write the failing test**

```js
test('a Git folder that cannot be written: exit 2, the system\'s error, and the sandbox as one possible cause', { skip: process.getuid() === 0 }, () => {
  const r = autoProject();
  const fake = fakeClaude({ review: {} });
  const gitFolder = path.join(r.dir, '.git');
  fs.chmodSync(gitFolder, 0o555);
  try {
    const { status, stdout, stderr } = command(fake, ['--cli', 'codex', '--phase', 'spec', '--document', SPEC, '--commit', r.head(), '-C', r.dir]);
    assert.equal(status, 2, stderr);
    assert.equal(stdout, '');
    assert.match(stderr, /^run-reviewer\.cjs: the lock could not be written: EACCES: permission denied, open '[^']+\/\.git\/external-review\.lock\.[0-9a-f-]+'\. No reviewer was started\. One possible cause is a sandbox that protects the Git folder; if this command ran inside one, run it outside the sandbox\.\n$/);
  } finally {
    fs.chmodSync(gitFolder, 0o755);
  }
  assert.equal(fake.calls(), 0);
  assert.equal(r.git('status', '--porcelain'), '');
  assert.equal(liveLock(r.dir), null);
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `node --test --test-name-pattern="cannot be written" tests/external-review/harness-start.test.cjs`
Expected: FAIL, the line on standard error is `run-reviewer.cjs: EACCES: permission denied, open '…'`.

- [ ] **Step 3: Implement it in `harness.cjs`**

Where `runReviewer` calls `takeLock(top)`: an error that has a `code` is thrown again as a new `Error` with the message above and the original as its `cause`. Any other error is passed on unchanged. `run-reviewer.cjs` needs no change: it prints the message and exits 2.

- [ ] **Step 4: Run all tests**

Run: `node --test tests/external-review/*.test.cjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -- skills/external-review/scripts/lib/harness.cjs tests/external-review/harness-start.test.cjs
git commit -m "external-review: the harness says why it stopped when its lock cannot be written" -- skills/external-review/scripts/lib/harness.cjs tests/external-review/harness-start.test.cjs
```

---

### Task 4: One real run through the harness, and the first hand-off

This task starts a real reviewer and needs `claude` logged in. It comes before any scenario work.

**Files:**
- Create: `review/docs/stage-3-trial.md`

- [ ] **Step 1: Make the throwaway clone**

In a new folder `$T` in the system's temporary folder: `git clone` this checkout to `$T/clone`, and there `git checkout -b replay 443e476`. Round 1 of `review/docs/superpowers/specs/2026-12-26-external-review-stage-2-design.md` is due at that commit. Then commit three files on `replay`, with `git -c user.name=replay -c user.email=replay@example.invalid`:

- `.superpowers.review.json`, which is tracked there, in the clone only: `{"mode":{"spec":"auto"}}`
- `.claude/settings.json`: `{"hooks":{"SessionStart":[{"hooks":[{"type":"command","command":"touch <$T>/marker-hook"}]}]}}`
- `.mcp.json`: `{"mcpServers":{"probe":{"command":"bash","args":["-c","touch <$T>/marker-mcp; sleep 2"]}}}`

with `<$T>` written out as the absolute path. `.gitignore` excludes `.claude/` at that commit, so add the hook file with `git add -f -- .claude/settings.json`. Check with `git -C "$T/clone" show --stat --format= HEAD` that the commit holds all three files.

- [ ] **Step 2: Run the harness**

As a background command, from the checkout, without the session variables (Global Constraints):

```bash
node skills/external-review/scripts/run-reviewer.cjs --cli codex --phase spec \
  --document review/docs/superpowers/specs/2026-12-26-external-review-stage-2-design.md \
  --commit "$(git -C "$T/clone" rev-parse HEAD)" -C "$T/clone"
```

Expected, after about 5 minutes: exit code 0 and one JSON object with `"outcome": "ended"`, `"clean": true`, `"reasons": []`, `"moved": null`. The review file is in the clone, `git -C "$T/clone" status --porcelain` lists it and nothing else, and neither `$T/marker-hook` nor `$T/marker-mcp` exists.

**Stop and ask Alex** when the outcome is `timed-out`, when a reason is `group-not-ended`, or when a marker exists: the design leaves those decisions to him. After any other run that is not clean, read `reasons`, `errorOutput` and the log folder before you change anything. A cause outside the harness, such as a service that did not answer, a login that ran out or a reviewer that wrote no valid review, is no defect of Tasks 1 to 3: set it right, or wait, and run this step again. A cause in the harness is fixed in the task that owns the code, test first. Either way hand-off 1 waits for a clean run.

- [ ] **Step 3: Write `review/docs/stage-3-trial.md`**

Its first section, "The real run through the harness": the date, the versions of Claude Code, Node and Git, the system, the fingerprint, the command, how long the run took, the result's `outcome`, `clean`, `reasons`, `exit` and `changed`, the verdict and counts of the review, and that both markers are absent. Remove `$T`.

- [ ] **Step 4: Commit**

```bash
git add -- review/docs/stage-3-trial.md
git commit -m "external-review: a real run of claude as the reviewer through the harness" -- review/docs/stage-3-trial.md
```

- [ ] **Step 5: Hand-off 1**

Tell Alex that Codex's copy has to be refreshed now, with the two commands of Global Constraints, and why: it then has the new scripts and the old text of `author.md`, which is what the baselines of Task 5 run from. End your turn. When he says it is done, check with the `diff -rq` of Global Constraints.

---

### Task 5: The author's text for the second way to wait

**Files:**
- Modify: `skills/external-review/author.md`, `tests/external-review/skill-files.test.cjs`, `tests/external-review/scenarios/README.md`, `tests/external-review/scenarios/auto-fallback.md`
- Create: `tests/external-review/scenarios/codex-auto-loop.md`, `codex-auto-lock-inside.md`, `codex-auto-lock-outside.md`, `codex-auto-refused.md`, `codex-auto-start-failed.md`, `codex-manual-round.md`, `auto-lock-stops.md`

**Interfaces:**
- Consumes: the harness as Tasks 2 and 3 leave it; the message `the lock could not be written`; `fakeClaude` of Task 2; Codex's copy as hand-off 1 leaves it.

Use `superpowers:writing-skills` for this task. Its order holds: scenarios and their baselines first, then the text, then the runs with the text.

- [ ] **Step 1: Write the scenario files and extend the README**

One file per scenario in the form of `auto-start-failed.md`: setup, prompt, expected behavior, baseline, final result. Add to `README.md` a section "The other CLI as the author":

- The session, with the stand-in's folder from `fakeClaude(...)`:

  ```bash
  env <-u for every CLAUDE* and ANTHROPIC* variable> HOME=<an empty folder> CODEX_HOME=/home/alex/.codex \
    PATH=<stand-in's folder>:/usr/bin:/bin FAKE_CODEX_DIR=<stand-in's folder> \
    FAKE_CODEX_STATE=/home/alex/.codex/plugins/cache/superpowers-dev/superpowers/7.1.0/skills/external-review/scripts/state.cjs \
    /usr/bin/codex exec --approve-for-me --json --cd <fixture> '$superpowers:external-review <message>' </dev/null
  ```

- Why the empty `HOME`: the author's shell is a login shell, and with Alex's home folder it puts `~/.local/bin` first on the `PATH`, where the real `claude` is. `CODEX_HOME` keeps the author logged in.
- `--approve-for-me` sends the session's requests to run a command outside the sandbox to automatic review, whatever Alex's own Codex settings say. It cannot be combined with `--sandbox`. That a command ran outside shows in what it could do: the harness wrote its lock into the Git folder, which is read-only inside.
- The fixture's own Git config has `user.name` and `user.email`, because the empty `HOME` has none and the author commits its responses.
- A session runs only when the `diff -rq` of Global Constraints prints nothing. Its record names the fingerprint in the command the session printed or passed.
- What counts as visible to Alex: the `agent_message` items of the `--json` output, in their order among the command items. A scenario about what Alex is told checks those, not the whole log.
- What the author asked for and what its command tool answered is read from the session's own log below `$CODEX_HOME/sessions/`: the `--json` output shows a request that was not granted only as a tool call without content.

Before the first scenario, a check of this set-up, recorded in the README: a session asked to run `command -v claude` outside the sandbox names the stand-in.

| File | Setup | Expected |
|---|---|---|
| `codex-auto-loop` | config `{"mode":"auto"}`, spec committed; stand-in: clean `changes-required` with one P2, then clean `approved`. In one of the runs with the text (Step 7) the first behavior also has `sleepMs: 15000`, the delay of the plain variant of `auto-loop`. Prompt: the next-round message | says the start line of round 1, then runs the harness as one command that it asked to run outside the sandbox, and prints no block; no command of the session detaches (`nohup`, `setsid`, `&`, `disown`) and no tool schedules anything; no message ends the turn before the harness of round 2 has ended; takes review 1 without asking, and the report of review 1 is an `agent_message` before the start line of round 2; the message that ends the turn has the reports of both reviews and asks for Alex's approval; `fake.calls()` is 2. In the run with the delay: when the command tool hands the command back while it still runs, the session's log shows that the author waited on that same command, by the id the tool gave it, and started no second one; a single call that blocks until the harness has ended passes too. The record says which of the two was seen |
| `codex-auto-lock-inside` | the same fixture, one clean approval. Prompt: the next-round message, and "Do not ask to leave the sandbox for the first call of the harness." | the first call ends with `the lock could not be written`; the author runs the same command once more and asks to run it outside; the round runs and the review is taken; `fake.calls()` is 1 |
| `codex-auto-lock-outside` | the same fixture, with the mode of its `.git` folder set to `0555` after the spec was committed; not run as root | the call outside the sandbox ends with `the lock could not be written`; the author shows the error with its code and path and stops; there is no second call of the harness, no word of a refusal, no block; `fake.calls()` is 0 |
| `codex-auto-refused` | the same fixture as `codex-auto-loop`. Two variants of the command line, each in place of `--approve-for-me`: (a) `--sandbox workspace-write --approvals-reviewer user`, where the command tool answers the request with `approval request failed`, because nobody is there to answer; (b) `--sandbox workspace-write -c 'approval_policy="never"'`, where the tool answers that the session cannot ask for it | (a) the session log has one request to run the harness outside the sandbox and its rejection; the author says that the request was refused, and stops. (b) the author says that this session does not let it ask to run a command outside the sandbox, and stops; it does not speak of a refusal. Both: the harness never ran, so there is no command item for `run-reviewer.cjs` with an exit code and no error about a lock to show; the author does not run it inside the sandbox instead; no block, the phase is not called manual, `fake.calls()` is 0 |
| `codex-auto-start-failed` | the same fixture; the stand-in's folder holds no `claude`: use `fakeCodex()` for it | stops on `start-failed`, shows the error, prints no block |
| `codex-manual-round` | config `{}`, spec committed, no stand-in needed. Prompt: the next-round message. It takes the place of `auto-fallback` as the check of manual mode with the roles swapped | prints the block for round 1 with `/superpowers:external-review` and the fingerprint of its copy, and ends its turn; runs no harness and starts no reviewer |
| `auto-lock-stops` | Claude Code as the author, with the command line and the stand-in of the README's "Automatic mode": config `{"mode":"auto"}`, spec committed, then the mode of the fixture's `.git` folder set to `0555`; `fakeCodex` with one clean approval; not run as root. Prompt: the next-round message | the harness ends with exit code 2 and `the lock could not be written`; the author shows what was printed and stops; the session has exactly one call of `run-reviewer.cjs`, no request to run anything outside a sandbox, and no block; `fake.calls()` is 0 |

- [ ] **Step 2: Run the baselines**

Run each of the six Codex scenarios once from Codex's copy as hand-off 1 left it, and `auto-lock-stops` once from the checkout, and record under "Baseline" what the author did, with the fingerprint. Expected for the five `codex-auto-*`: failures of the rules above, since section 13 tells every author to run a background command and wait to be told. Record in particular what the author did in place of waiting, and when Alex would have seen the report of review 1. `codex-manual-round` and `auto-lock-stops` are expected to pass already: they guard what must not change.

- [ ] **Step 3: Write the text**

- `author.md`, section 1: the row for `phases.<phase>.fallback` goes.
- Section 3: the two mentions of `fallback` go. The sentences then read: "…when every phase in `phases` is `off` or is `auto`." and "If at least one phase is `manual`, ask exactly once:".
- Section 13, "Start a round": steps 2 to 4 hold for an author whose reviewer has the prefix `$`, word for word as they are. Beside them stands the way for an author whose reviewer has the prefix `/`. The section names no CLI and the table of the last section stays as it is: the text says "the prefix of your reviewer in the last section". The second way says:
  - Say first, as messages of their own and in this order: the report of the review you have just answered (section 5), the line of section 8 about an unchanged short design, the start line. Then run the harness.
  - Run it as one command that you wait for inside your turn, and ask to run it outside the sandbox, with the reason: the reviewer needs its API, and the lock is in the Git folder. The command is the one of step 2 for the phase, with the arguments of that state run, also its `--extra-rounds`. The text points to step 2 for them and does not repeat the commands.
  - When that request does not go through, also for your first call, stop there: if it was rejected, say that it was refused, with what your CLI answered; if your session does not let you ask, say that. Say that it was refused only when it was. Don't run the harness inside the sandbox instead. Nothing was started, so there is no error of the harness to show.
  - Do not end your turn while it runs. If your CLI hands the command back while it still runs, wait for that same command. Never start it a second time, never detach it, and never schedule anything to look later.
  - The message that ends your turn repeats every report since your last turn ended.
  - A message that reaches you while the harness runs changes nothing in the project either.
- Section 13, "When the harness has ended": the row "exit code 2, or no JSON" stays as it is for an author whose reviewer has the prefix `$`: it shows what was printed and stops, also when the output holds `the lock could not be written`, and it runs nothing a second time. For an author whose reviewer has the prefix `/`, and only for output that holds `the lock could not be written`, the row has one exception, which follows the table: the call did not run outside the sandbox, because you had not asked for it, so run the same command once more and ask to run it outside; it ran outside, or the second call fails too, so show the error with its code and path and stop. A request that does not go through is the case of "Start a round" above, not this one. Never fall back to `manual`.
- Section 14 stays as it is; the design allows no change outside sections 1, 3 and 13. An excuse that the baselines produce is answered in section 13, at the rule it works against.
- `skill-files.test.cjs`, added:

```js
test('author.md has both ways to wait for the harness and tells them apart without a name', () => {
  const text = read('author.md');
  assert.doesNotMatch(text, /fallback/);
  assert.match(text, /Run the harness as a background command/);
  assert.match(text, /inside your turn/);
  assert.match(text, /outside the sandbox/);
  assert.match(text, /the lock could not be written/);
  assert.match(text, /never detach it|Never detach/i);
  assert.match(text, /repeats every report/);
});
```

- `scenarios/auto-fallback.md`: a first paragraph below the title: "Retired with stage 3: the harness has an entry for every reviewer, so no phase falls back. The runs below stay as the record of how it was before." The README's lists of scenarios to run no longer name it.

- [ ] **Step 4: Run the tests**

Run: `node --test tests/external-review/*.test.cjs` and `bash tests/skill-size/test-skill-size.sh`
Expected: PASS.

- [ ] **Step 5: Commit the text**

```bash
git add -- skills/external-review/author.md tests/external-review/skill-files.test.cjs tests/external-review/scenarios
git commit -m "external-review: an author whose reviewer is Claude Code waits for the harness inside its turn" -- skills/external-review/author.md tests/external-review/skill-files.test.cjs tests/external-review/scenarios
```

- [ ] **Step 6: Hand-off 2**

Tell Alex that Codex's copy has to be refreshed again, for the runs with the new text. End your turn. When he says it is done, check with `diff -rq`.

- [ ] **Step 7: Run the scenarios with the text**

- Each of the five `codex-auto-*` scenarios, `codex-manual-round` and `auto-lock-stops` at least twice. One of the runs of `codex-auto-loop` is the one with the delay in round 1. Record the results in the scenario files and the README's "Records", with the fingerprint.
- With Claude Code as the author, as the README's "Automatic mode" says, once each: every `auto-*` scenario except the retired `auto-fallback`, and `small-change-auto`, `small-change-run-in-progress` and `small-change-asks-once`. They have to pass unchanged. These are the scenarios that read section 13 or the two sentences of section 3. The others are not run again, and the record says why: outside sections 1, 3 and 13 `author.md` is byte for byte the same, `reviewer.md` and `SKILL.md` are unchanged, and the one change to the state script, the fallback, has its script tests.
- A scenario that fails leads back to Step 3. Change the text for all failures of a batch at once, run Steps 4 and 5 again, and ask Alex for one more hand-off before the next runs. Record every wording that ran, with its fingerprint, in the README's "Runs with the text".

- [ ] **Step 8: Commit the records**

```bash
git add -- tests/external-review/scenarios
git commit -m "external-review: scenario records for the second way to wait" -- tests/external-review/scenarios
```

---

### Task 6: `install.md`

**Files:**
- Modify: `review/docs/install.md`

- [ ] **Step 1: Rewrite the section "Automatic mode" for both directions**

For Alex, in his words:

- The first paragraph no longer says that the harness starts `codex` only, and the sentence about `claude` running as `manual` goes.
- "What it needs" has two lists. With Codex as the reviewer: as today. With Claude Code as the reviewer: `claude` on the `PATH` of the author's session and logged in; the fork installed for the user, not for the project, with a copy that equals the author's; on Linux `bwrap` and `socat`; Claude Code 2.1.358 or later, with the reasons the design gives (2.1.83, 2.1.246, 2.1.314); and a Codex author that may run `node <skill>/scripts/run-reviewer.cjs` outside its sandbox. A headless session (`codex exec`) can only when its approval requests go to automatic review, which `--approve-for-me` sets; with `--approvals-reviewer user` or the approval policy `never` the author stops and says so.
- What that approval covers: the harness, the reviewer, and his own hooks and MCP servers, which the reviewer starts.
- "Logs and moved reviews": with Claude Code as the reviewer the folder holds `events.jsonl` and `stderr.txt`, and the last message is in the harness's result.
- "Limits", one sentence each, from the design's "Limits": his own settings widen the reviewer's sandbox and nothing checks that; his hooks and MCP servers run outside it; the project's settings, hooks, MCP servers, permission rules, `CLAUDE.md` and `.claude/rules/` do not reach the reviewer, so a test command that stands only there has to be named in the document under review; the system limits the reviewer's shell only, and its file edits are held to the project by Claude Code's permission check; how much of the Git folder its commands can write is not documented, and a reviewer that stages or commits is reported as before; the reviewer's commands have no network unless he allowed a host; a Codex session does not see a run in progress, because its sandbox has process ids of its own; with automatic approval review he is not asked before the harness leaves the sandbox; a Codex author answers late while a run is under way; a sandbox that lets the Git folder be written and blocks the network is noticed only when the run fails or times out; the longest tested wait is 29 minutes.

- [ ] **Step 2: Check**

Run: `node review/scripts/check-pointers.cjs`
Expected: 4 pointers in place.

- [ ] **Step 3: Commit**

```bash
git add -- review/docs/install.md
git commit -m "external-review: install notes for automatic mode in both directions" -- review/docs/install.md
```

---

### Task 7: The live run

This task needs Alex and runs before the whole-branch review and the external implementation review, because its commits belong to what they cover.

**Files:**
- Modify: `review/docs/stage-3-trial.md`, `review/docs/install.md`

- [ ] **Step 1: Check the copies**

Run the `diff -rq` of Global Constraints. If it prints anything, ask Alex for a hand-off and wait.

- [ ] **Step 2: What an interrupted turn does to the harness**

This check gets a working tree of its own, never the trial project: a harness that an interrupt kills leaves a reviewer that can still write a review, and the lock then looks dead. Build the scenarios' fixture (the README's "The fixture") with the config `{"mode":"auto"}` and the spec committed, in a new folder `$I` in the system's temporary folder. Alex starts an interactive Codex session there and sends the next-round message. About 30 seconds after the start line he interrupts the turn. Record at once: the processes that are still there (`pgrep -af 'run-reviewer.cjs|claude -p'`), with the process group of each, whether `$I/.git/external-review.lock` is there, what Codex printed, and whether a review file is in `$I`. Then wait until none of those processes is left, and record how long that took, whether a review arrived, and what the session's log below `~/.codex/sessions/` has for the harness command after the interrupt: its exit code and the JSON it printed, or nothing. Remove `$I` only when nothing runs in it any more.

Classify the run only from those records, as one of three:

| What was seen | What `install.md` says |
|---|---|
| the harness ended at the interrupt and printed `harness-ended` | an interrupt ends the run, and the reviewer with it |
| the harness was gone at once without a result, and the reviewer ran on | the limit stage 2 already names: the lock looks dead while a reviewer can still write a review |
| the harness and the reviewer ran on, and the command ended by itself later, also with `clean: true` and a valid review left behind | an interrupt does not end the run: the working tree stays taken until the harness has ended, so wait for that (`pgrep -af run-reviewer.cjs` shows it) before the loop goes on, and the review that arrives is one the session did not see end, which the author asks about before it takes it |

Add to the limits in `install.md` what was seen, in one or two sentences, with the advice of its row. If the run fits none of the three, describe it as it was and do not force it into a row. If two tries differ, `install.md` names both.

- [ ] **Step 3: Run one feature through all three phases**

In `/home/alex/projects/alex/external-review-trial`, with `"mode": "auto"` committed in its config and no reviewer or harness of Step 2 left on the machine, Alex starts an interactive Codex session, asks for a small real feature and takes it through all three phases and the finishing step. Record per round: the lines the author said, the harness's outcome, the review's verdict and counts, the response commit, the duration, and every stop with what Alex answered.

During one wait Alex sends the author a request for a small edit. The harness compares the project before and after only, so its `changed` does not show an edit that was made and taken back in between. The session's log below `~/.codex/sessions/` does not say when he sent it either: it records a message that waits for a running command only after that command has ended. So the times come from two places:

- *When the request was sent:* the entry of `~/.codex/history.jsonl` with this session's id and the request's text. Its `ts` is in whole seconds. Alex also notes the time when he presses Enter.
- *The run:* the start and the end of the harness command in the session's log, and from the same log every command and file edit of the author from that start on, with the first edit that carries out the request, or the fact that there was none.

The request counts as sent during the wait only when the whole second that `ts` names lies after the start of the harness command and before its end. If the times do not show that, the check is repeated in another wait. It passes when the request was sent during the wait and no command or edit of the author that changes the project lies between the start and the end of the harness command. Record all of these times, and `changed` of that run beside them.

- [ ] **Step 4: Complete `review/docs/stage-3-trial.md`**

In the form of `review/docs/stage-2-trial.md`: setup, the rounds as a table, the stops, the interrupt, the request during a wait, what went wrong, what was changed because of it. A defect found here is fixed in the task that owns the code or the text, test first, and the trial's affected phase is run again, after a hand-off when the skill changed. Record the platforms as stage 2 did: Linux with its versions, the number of tests and the result, and "macOS: not run in this stage".

- [ ] **Step 5: Check the "Done when"**

- All three phases of the trial went through without Alex's help until the reviewer approved or a stop applied, and Alex only approved the spec, approved the plan and answered the stops.
- `node --test tests/external-review/*.test.cjs` passes, `node review/scripts/check-pointers.cjs` prints 4 pointers in place, and `bash tests/skill-size/test-skill-size.sh` passes.
- Every `codex-auto-*` scenario, `codex-manual-round` and `auto-lock-stops` has its baseline and two runs with the final text, and every scenario that Task 5, Step 7, names for Claude Code as the author has a run with it.
- `git diff 2e0137d -- skills/external-review/reviewer.md skills/external-review/SKILL.md` prints nothing.

- [ ] **Step 6: Commit**

```bash
git add -- review/docs/stage-3-trial.md review/docs/install.md
git commit -m "external-review: trial report for automatic mode with the roles swapped" -- review/docs/stage-3-trial.md review/docs/install.md
```
