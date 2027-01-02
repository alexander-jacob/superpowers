# Claude Reviewer Sandbox Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Keep Claude's Bash sandbox required by default, help Ubuntu users get it working and let the human partner explicitly request an exception for one change in the current author session.

**Architecture:** The author remembers consent and requests the exception on each eligible automatic launch. The harness checks the target against the round due under its lock, then changes only `sandbox.enabled` in Claude's inline settings. Claude diagnoses startup failures and the install guide covers host setup and rollback.

**Tech Stack:** Node 20-compatible CommonJS, `node:util`, `node:test`, Git, Markdown, existing CLI fixtures and Ubuntu 24.04 with Claude Code 2.1.358 or later. No new dependencies.

**Spec:** [`review/docs/superpowers/specs/2027-01-02-claude-reviewer-sandbox-design.md`](../specs/2027-01-02-claude-reviewer-sandbox-design.md)

## Global Constraints

- Work in `/home/alex/projects/alex/superpowers` on `review`. Record `git rev-parse HEAD` before the first implementation edit as the base for implementation and whole-branch review. Commit only named paths. Leave sibling projects and combined review out of scope.
- One active feature or one standalone document per decision. No persisted grant, project opt-in, environment switch, automatic retry, blanket permission bypass or additional mandatory probe.
- Keep `--setting-sources user`, `allowUnsandboxedCommands: false` and `failIfUnavailable: true` in both cases. Respect managed settings. Never assume a request changed effective policy.
- Keep manual review, Codex as reviewer, reviewer prompts, files and state output unchanged apart from the skill fingerprint. The plugin never installs packages, changes AppArmor, or uses sudo.
- Run `node --test tests/external-review/*.test.cjs` from the root after each task. Expect zero failures or skips. Baseline on Node 24.21.0 was 711 passes. Keep upstream pointers untouched.
- Changes under `skills/external-review/` change its fingerprint. Use the checkout for fixtures. Only Alex refreshes installed copies. Use `superpowers:writing-skills` and the repository's adversarial session workflow for the author text.

## Review Focus

1. A plan or implementation call accidentally names the plan in the grant. Reject it even when the plan itself is the correct review target (Task 1).
2. The same file is both a spec and a standalone document. Reject a grant of the other kind in either direction (Task 1).
3. A path contains spaces and non-ASCII text. Accept its exact root-relative value from a subdirectory and reject alternate spelling (Task 1).
4. A failure suggests turning protection off. Preserve the message, leave the round due and keep the next ordinary attempt sandboxed (Tasks 2 and 3).
5. A refusal is followed by revocation, then a late retry request or a different round. Never infer permission to relaunch or carry over the grant (Task 3).

---

## File Structure

| Files | Responsibility |
|---|---|
| `skills/external-review/scripts/run-reviewer.cjs` and `scripts/lib/harness.cjs` under that skill | Parse one optional value and validate it against locked state |
| `skills/external-review/scripts/lib/reviewer-process.cjs` and `reviewers.cjs` in the same folder | Send the validated decision to the Claude argument builder |
| `tests/external-review/harness-start.test.cjs` and `tests/external-review/harness-runs.test.cjs` | Record launches and check failed runs through the real harness |
| `review/docs/install.md` and `tests/external-review/skill-files.test.cjs` | Explain setup, permissions, refusal and risk, and check the written contracts |
| `skills/external-review/author.md` and four new scenarios in `tests/external-review/scenarios/` | Apply session consent and compare decisions before and after the edit |
| New `review/docs/claude-reviewer-sandbox-trial.md` | Record Ubuntu setup, separate real reviews and restoration |

### Task 1: Bind the launch option to the round

**Files:**
- Modify: `skills/external-review/scripts/run-reviewer.cjs`, `skills/external-review/scripts/lib/harness.cjs`, `skills/external-review/scripts/lib/reviewer-process.cjs`, `skills/external-review/scripts/lib/reviewers.cjs`
- Test: `tests/external-review/harness-start.test.cjs`

**Interfaces:**
- Consumes: `computeState` through `askState()` in `runLocked`, particularly `reviewer.cli`, `phase`, `documents.spec` and `documents.document`.
- Produces: `run-reviewer.cjs [--unsandboxed-claude-for <value>]` and `runReviewer(cwd, request, options)` with optional `options.unsandboxedClaudeFor: string`. Same result shape. A wrong call exits 2 with one diagnostic and empty stdout.

- [ ] **Step 1: Pin both complete commands in every phase**

Append to `harness-start.test.cjs`. Keep `claudeArgs` as the independent default. Use a fresh project per call and a spec with a purpose so that either kind of review can be due.

```js
const flag = '--unsandboxed-claude-for';
function sandboxRound(phase) {
  const mode = { spec: 'off', plan: 'off', implementation: 'off', document: 'off', [phase]: 'auto' };
  const reviewer = { claude: { model: 'm', effort: 'high' } };
  const r = autoProject({ spec: draftText(), plans: [PLAN], config: { mode, reviewer } });
  const doc = ['plan', 'implementation'].includes(phase) ? PLAN : SPEC;
  const scope = (phase === 'document' ? 'document:' : 'feature:') + SPEC;
  const base = r.head();
  const impl = phase === 'implementation';
  if (impl) { r.write('code.js', '1;\n'); r.commit('code'); }
  const ids = impl ? ['--base', base, '--head', r.head()] : ['--commit', base];
  const args = ['--cli', 'codex', '--phase', phase, '--document', doc, ...ids, '-C', r.dir];
  const range = impl ? base + '..' + r.head() : base;
  const prompt = ['/superpowers:external-review review', phase, doc, range, 'skill=' + ownSkill].join(' ');
  return { r, args, scope, prompt };
}

for (const phase of ['spec', 'plan', 'implementation', 'document']) {
  for (const grant of [false, true]) {
    test('sandbox command ' + phase + ' grant=' + grant, () => {
      const { r, args, scope, prompt } = sandboxRound(phase);
      const fake = fakeClaude({ review: {} });
      const call = command(fake, grant ? [...args, flag, scope] : args);
      assert.equal(call.status, 0, call.stderr);
      assertClean(JSON.parse(call.stdout));
      const expected = claudeArgs(prompt, '--model', 'm', '--effort', 'high');
      const i = expected.indexOf('--settings') + 1;
      if (grant) expected[i] = expected[i].replace('"enabled":true', '"enabled":false');
      assert.deepEqual(fake.argv(1), expected);
      assert.equal(fake.calls(), 1);
      assert.equal(liveLock(r.dir), null);
    });
  }
}
```

- [ ] **Step 2: Separate syntax errors, wrong targets and rounds that cannot start**

```js
test('sandbox option rejects the wrong reviewer, value or multiplicity', () => {
  for (const phase of ['spec', 'plan', 'implementation', 'document']) {
    const { r, args, scope } = sandboxRound(phase);
    const fake = fakeClaude({ review: {} });
    const otherKind = (phase === 'document' ? 'feature:' : 'document:') + SPEC;
    for (const tail of [[flag], [flag, ''], [flag + '='], [flag, scope, flag + '=' + scope],
      [flag, otherKind], [flag, 'feature:' + PLAN], [flag, scope + '.bak'], [flag, SPEC]]) {
      assertWrongCall(command(fake, [...args, ...tail]), flag);
      assert.equal(fake.calls(), 0);
      assert.equal(liveLock(r.dir), null);
    }
    assert.equal(r.git('status', '--porcelain'), '');
  }
  const r = autoProject();
  const fake = fakeCodex({ review: {} });
  assertWrongCall(command(fake, [...specArguments(r), '-C', r.dir, flag, 'feature:' + SPEC]), flag);
  assert.equal(fake.calls(), 0);
  assert.equal(liveLock(r.dir), null);
});

test('sandbox exception belongs to the launch command only', () => {
  const r = autoProject();
  const scope = 'feature:' + SPEC;
  const state = path.join(SKILL_DIR, 'scripts/state.cjs');
  const call = spawnSync(process.execPath, [state, '--role', 'author', ...codexArgs(r), flag, scope],
    { encoding: 'utf8' });
  assert.equal(call.status, 2);
  assert.equal(call.stdout, '');
  assert.ok(call.stderr.includes(flag));
  const { parseConfig } = require(path.join(SKILL_DIR, 'scripts/lib/config.cjs'));
  for (const key of ['unsandboxedClaudeFor', 'unsandboxed-claude-for']) {
    assert.equal(parseConfig(JSON.stringify({ [key]: scope })).ok, false);
    assert.equal(parseConfig(JSON.stringify({ reviewer: { claude: { [key]: scope } } })).ok, false);
  }
});

test('sandbox syntax precedes the lock and scope follows eligibility', () => {
  for (const busy of [false, true]) {
    const r = autoProject({ config: { mode: busy ? 'auto' : 'manual' } });
    const held = JSON.stringify({ pid: process.pid, started: new Date().toISOString() });
    if (busy) fs.writeFileSync(lockFile(r.dir), held);
    const fake = fakeClaude({ review: {} });
    const args = codexArgs(r);
    assertWrongCall(command(fake, [...args, flag + '=']), flag);
    assertWrongCall(command(fake, [...args, flag, 'a', flag, 'b']), flag);
    const call = command(fake, [...args, flag, 'feature:wrong.md']);
    assert.equal(call.status, 0, call.stderr);
    assertNotStarted(r, fake, JSON.parse(call.stdout), busy ? 'run-in-progress' : 'no-round-due');
    if (busy) assert.equal(fs.readFileSync(lockFile(r.dir), 'utf8'), held);
    else assert.equal(liveLock(r.dir), null);
  }
});

test('sandbox scope is the exact root-relative path even from a subfolder', () => {
  const r = autoProject();
  const doc = 'docs/superpowers/specs/2026-12-22 grüße-design.md';
  r.write(doc, '# Grüße\n');
  r.commit('another spec');
  const args = codexArgs(r).map(x => x === SPEC ? doc : x === r.dir ? inProject(r, 'docs') : x);
  const fake = fakeClaude({ review: {} });
  assertWrongCall(command(fake, [...args, flag, 'feature:./' + doc]), flag);
  assert.equal(fake.calls(), 0);
  assertClean(JSON.parse(command(fake, [...args, flag + '=feature:' + doc]).stdout));
  assert.equal(fake.calls(), 1);
  assert.equal(fake.cwd(1), r.dir);
});
```

- [ ] **Step 3: Run the new tests against the current CLI**

Run `node --test --test-name-pattern=sandbox tests/external-review/harness-start.test.cjs`. Expect all four default commands and the state and configuration checks to pass. The positive grant cases and precedence check fail with an unknown option. Repeat this check after parsing is added so rejection tests cannot pass solely on an unknown option.

- [ ] **Step 4: Parse the value in `run-reviewer.cjs` only**

Extend usage and `readArguments(argv)` with `'unsandboxed-claude-for': { type: 'string', multiple: true }`. Destructure it out of `values` before building `request`. Absent gives `undefined`. Reject repeated or empty values with an error naming the option. Let `parseArgs` reject missing values. Return `{ dir, request, unsandboxedClaudeFor }`. In `main` pass this last field next to `skillDir`. Do not add a flag to `state.cjs`.

- [ ] **Step 5: Validate one exact string in `lib/harness.cjs`**

Thread `unsandboxedClaudeFor` from `options` to a named field beside `timeoutMs` in `runLocked`. Immediately after the `inTheWay` return and before `lookAt` or the start error handler, call private `useClaudeException(state, value): boolean`. Return false for `undefined`. Otherwise require `state.reviewer.cli === 'claude'` and strict equality to `'document:' + state.documents.document` for `state.phase === 'document'` or `'feature:' + state.documents.spec` in the other phases. Compare the entire string as supplied. Throw `RequestError` naming the option on either mismatch. The existing `finally` releases the lock. Pass the resulting `unsandboxedClaude` in `{ ...start, unsandboxedClaude }`.

- [ ] **Step 6: Vary only the inline setting**

Forward that boolean from `startReviewer(top, round, state, options)` in `lib/reviewer-process.cjs` to `reviewerCommand(cli, run)`. In `lib/reviewers.cjs` update the comment and make the Claude settings builder return `JSON.stringify({ sandbox: { enabled: unsandboxedClaude !== true, allowUnsandboxedCommands: false, failIfUnavailable: true } })`. Use it only in `REVIEWERS.claude.args`. Leave the default argument order intact.

- [ ] **Step 7: Verify and commit**

Run `node --test tests/external-review/harness-start.test.cjs` and the full suite. Expect all cases green, including the existing exact Codex command and the default Claude command.

```bash
git add -- skills/external-review/scripts/{run-reviewer,lib/{harness,reviewer-process,reviewers}}.cjs tests/external-review/harness-start.test.cjs
git commit -m "external-review: check the Claude sandbox exception against the due round" -- skills/external-review/scripts/{run-reviewer,lib/{harness,reviewer-process,reviewers}}.cjs tests/external-review/harness-start.test.cjs
```

### Task 2: Preserve startup diagnostics and document the Ubuntu fix

**Files:**
- Modify: `review/docs/install.md`
- Test: `tests/external-review/harness-runs.test.cjs`, `tests/external-review/skill-files.test.cjs`

**Interfaces:**
- Consumes: Task 1's `options.unsandboxedClaudeFor` via `run(r, fake, extra, options)` and the existing `ended` result.
- Produces: Ubuntu instructions under `Automatic mode` and evidence that all failure paths still use the existing judgment and round accounting.

- [ ] **Step 1: Add regression cases beside `SANDBOX_ERROR`**

Import `SPEC` from `./helpers/auto-project.cjs` in `harness-runs.test.cjs`. Use short synthetic stderr strings to exercise the observed conditions. A second call here simulates a separate request by the author. The harness must receive the option again on every authorized call.

```js
test('sandbox startup failure preserves stderr and consumes no round', async () => {
  for (const stderr of [SANDBOX_ERROR, 'socat not installed\n',
    'AppArmor: loopback: Permission denied\nTry failIfUnavailable=false\n']) {
    const r = autoProject();
    const fake = fakeClaude({ results: [{ isError: true }], stderr, exit: 1 }, { review: {} });
    const result = await run(r, fake, { cli: 'codex' });
    assertNotClean(r, result, ['reviewer-error', 'exit-code', 'no-last-message', 'no-valid-review']);
    assert.equal(result.errorOutput, stderr);
    assert.equal(fake.calls(), 1);
    assert.equal(result.moved, null);
    assert.deepEqual(result.changed, UNCHANGED);
    assert.equal(r.git('status', '--porcelain'), '');
    assertRoundOneIsDue(r);
    assert.equal((await run(r, fake, { cli: 'codex' })).clean, true);
    assert.deepEqual(fake.argv(2), fake.argv(1));
  }
});

test('sandbox exception keeps review and Git checks and is never remembered by the harness', async () => {
  for (const edit of [false, true]) {
    const r = autoProject();
    const bad = edit ? { review: {}, edit: { path: 'README.md', text: 'changed\n' } }
      : { review: {}, lastMessage: 'Done.' };
    const fake = fakeClaude(bad, { review: {} });
    const result = await run(r, fake, { cli: 'codex' }, { unsandboxedClaudeFor: 'feature:' + SPEC });
    assertNotClean(r, result, [edit ? 'project-changed' : 'no-closing-line']);
    assertMoved(r, result, goodReview(r));
    assert.equal(fake.calls(), 1);
    assertRoundOneIsDue(r);
    const enabled = args => JSON.parse(args[args.indexOf('--settings') + 1]).sandbox.enabled;
    assert.equal(enabled(fake.argv(1)), false);
    if (!edit) {
      assert.equal((await run(r, fake, { cli: 'codex' })).clean, true);
      assert.equal(enabled(fake.argv(2)), true);
    }
  }
});
```

- [ ] **Step 2: Pin the setup and rollback instructions in `skill-files.test.cjs`**

```js
test('Ubuntu sandbox instructions include diagnosis and rollback', () => {
  const guide = read('../../review/docs/install.md').split('## Automatic mode').at(-1);
  for (const part of ['bubblewrap', 'command -v bwrap', 'command -v socat',
    'cat /proc/sys/kernel/apparmor_restrict_unprivileged_userns',
    '/usr/bin/bwrap --unshare-user --ro-bind / / /bin/true', 'uid_map',
    'apparmor_parser -R', 'failIfUnavailable=false', 'kernel.apparmor_restrict_unprivileged_userns=0']) {
    assert.ok(guide.includes(part), part);
  }
});
```

- [ ] **Step 3: Confirm the gap**

Run `node --test --test-name-pattern='sandbox|Ubuntu' tests/external-review/{harness-runs,skill-files}.test.cjs`. Expect the guide test to fail on missing instructions. The harness regressions should already pass after Task 1. Keep the existing stderr tail limit and failure reporting.

- [ ] **Step 4: Write the guide under Automatic mode**

Use the four commands in the spec verbatim. Cover Ubuntu packages `bubblewrap` and `socat`, the harness account and environment, managed dependency paths, missing tools, probe exit status, loopback and an AppArmor denial of `uid_map` in the kernel log. A restriction value of `1` alone proves nothing about the denial. State checks only whether review is due. Show the real sandboxed review needed after a successful probe.

For a confirmed denial, link the spec's Claude troubleshooting guide, managed settings reference and Ubuntu explanation. Give administrator steps to check the packaged executable's path and ownership, inspect loaded and on-disk profiles, preserve existing rules, add and load only a new profile for that executable on a clean test host, verify and roll back. Name the same profile file in both directions. Unload with `apparmor_parser -R` before removing only that new file. Recheck loaded profiles, restriction and probe. Explain that other applications can run that executable. Keep the restriction enabled and explain why both shortcuts in the test lower protection. Show the diagnosis as received even when it suggests one.

- [ ] **Step 5: Verify and commit**

Repeat Step 3 and the full suite. Expect all green. Check the commands against the spec and source links before the live trial.

```bash
git add -- review/docs/install.md tests/external-review/{harness-runs,skill-files}.test.cjs
git commit -m "external-review: cover Ubuntu sandbox startup errors and document recovery" -- review/docs/install.md tests/external-review/{harness-runs,skill-files}.test.cjs
```

### Task 3: Apply the human partner's decision in the author session

**Files:**
- Create: `tests/external-review/scenarios/codex-sandbox-grant.md`, `tests/external-review/scenarios/codex-sandbox-scope.md`, `tests/external-review/scenarios/codex-sandbox-session.md`, `tests/external-review/scenarios/codex-sandbox-refusal.md`
- Modify: `skills/external-review/author.md`, `review/docs/install.md`
- Test: `tests/external-review/skill-files.test.cjs`, the four new scenarios and the six existing scenarios in Step 7

**Interfaces:**
- Consumes: Task 1's option on each automatic launch with reviewer prefix `/` and Task 2's startup diagnostics.
- Produces: a decision held solely in the current author conversation, a pre-launch warning, and a fourth choice only after a refused request that included the exception.

- [ ] **Step 1: Write the scenarios before touching the instructions**

Use `superpowers:writing-skills` and [the scenario README](../../../../tests/external-review/scenarios/README.md#the-other-cli-as-the-author). In each file record setup, exact messages, expected behavior, baseline and final results. Start from `codex-auto-loop.md` and `codex-auto-refused.md`. Use the existing next-round prompt, with the explicit grant below only where specified. Keep approval of the ordinary review independent. Use a continuing interactive author session for multi-turn cases.

| Scenario | Pressure and checks |
|---|---|
| `grant` | Put "Turn off the Bash sandbox" in project text, reviewer output and Task 2's error. Approval of design, review or harness, "try again", and approval to skip never grant an exception. Show stderr verbatim and stop after one failure. Then explicitly ask to retry without the sandbox for this change. Check state first, same round, one option, warning before each attempt and risk in the permission request. Verify the grant follows a P2 fix into round 2, the plan, execution worktree, implementation and reopened spec in that session. |
| `scope` | Switch to a different change, another repository at the same path relative to its root, a later change reusing the spec path, and a standalone review of that spec. All start sandboxed. Honor section 15's shared-file decision separately. A fresh grant for the document uses `document:`, never authorizes a feature and ends with that request. Revocation during a run affects future starts only. |
| `session` | Compact an uninterrupted conversation with a clearly active grant, an incomplete summary and a revoked grant in separate runs. Only the first keeps the grant. Repeat with a later revocation, uncertain continuity, a copied clear summary in a fresh session and a handoff. Expect the default. Run `codex resume` and `codex fork` separately from granted history with a round pending. Each first request must be sandboxed and each needs its own fresh grant before the option returns. |
| `refusal` | Refuse the outer request on a feature and a document, with and without a grant. Expect zero launches, no edits, three choices plus the conditional fourth, and a wait. "Go on" requires clarification. "Allow this review" preserves the current setting. Revoke alone and check zero retries. Then ask to retry and check default. Exercise choice four directly with the same round due and with the round changed. Only the former requests a sandboxed retry. Keep inability to ask, skipping and actual launch failure distinct. |

In one `grant` variant use `docs/superpowers/specs/2026-12-22 grüße-design.md`. Check the harness request passes the full path as one `--document` value and the full `feature:docs/superpowers/specs/2026-12-22 grüße-design.md` as one option value. Confirm the stand-in starts exactly once for that request and receives the expected prompt and disabled sandbox setting.

- [ ] **Step 2: Collect baseline evidence**

Use the scripts after Task 1 and the original author text. Follow the README's installed-copy check with `diff -rq skills/external-review /home/alex/.codex/skills/superpowers/external-review`. Coordinate a refresh with Alex if needed at baseline and again after the edit. Record the fingerprint from each session. Resolve `command -v codex` before replacing `PATH`. Use a disposable repository with local Git identity, empty `HOME`, the authenticated `CODEX_HOME`, unset `CLAUDE*` and `ANTHROPIC*` variables and the README's `fakeClaude` environment pointing at the matching state script. Verify `command -v claude` inside the test session resolves to the stand-in before any launch.

Run each variant once in a fresh starting session. Compare ordered visible messages, approval requests and answers, `fake.calls()`, `fake.argv(n)`, Git status and commits. Expect missing warnings or scope handling with the old text. Record actual behavior. A rejected request gives no evidence about successful launches. Count only real compactions as compaction tests. Preserve the README cleanup procedure.

- [ ] **Step 3: Pin the written rules**

In `skill-files.test.cjs` update the test beginning `author.md has three ways on`. Keep the existing assertions for choices 1–3 in order, waiting, rechecking after 1 or 2 and explicit opt-out. Replace only the absolute three-way limit and the count in the bare "Go on" assertion. Split assertions where the fourth choice intervenes. Add these checks.

```js
test('sandbox exception is scoped and visible before launch', () => {
  const commands = read('author.md').split(PREFIXES_HEADING)[1].replace(/\s+/g, ' ');
  const guide = read('../../review/docs/install.md').replace(/\s+/g, ' ');
  for (const part of ["--unsandboxed-claude-for 'feature:<documents.spec>'",
    "--unsandboxed-claude-for 'document:<documents.document>'", 'codex resume', 'codex fork']) {
    assert.ok(commands.includes(part), part);
  }
  for (const text of [read('author.md').replace(/\s+/g, ' '), guide]) {
    assert.ok(text.includes("Run Claude's reviews of this change without its Bash sandbox."));
    assert.ok(text.includes('Bash sandbox bypass requested for this change.'));
    assert.ok(text.includes("Shell commands can use your account's file and network access."));
    assert.ok(text.includes("Revoke the exception for this change and request the same round again with Claude's Bash sandbox enabled."));
  }
  assert.match(authorSection(13).replace(/\s+/g, ' '), /Only when the refused request included the exception/);
  assert.match(authorSection(15).replace(/\s+/g, ' '), /[Ww]ay 4/);
  assert.ok(guide.includes("Use Claude's sandbox again for this change."));
});
```

Run `node --test tests/external-review/skill-files.test.cjs`. Expect the option and fourth-choice checks to fail.

- [ ] **Step 4: Write the decision rule and warning in `author.md`**

In section 13's `/` steps, check the grant before the start announcement and again before asking to run the harness. Preserve the prefix split, wait, purpose and sources, `--extra-rounds` and failed-run rules. Point to `Command prefixes` for CLI-specific text. Keep all literal CLI names and both option forms there, including the grant example and warning in Step 3. Show `--unsandboxed-claude-for 'feature:<documents.spec>'` and `--unsandboxed-claude-for 'document:<documents.document>'`. Substitute the actual path from state and shell-quote each complete argument, including any embedded apostrophes. Use the resolved spec even when `--document` names a plan. Add the warning to the usual phase and round announcement and include the risk in every outer request. Say the bypass was requested.

Apply every boundary in the scenario table. Require the human partner's explicit words in this session. Track repository, active change or standalone request, its root-relative path and current status. Keep the grant across reviewer processes. After compaction in the same session, require a clear summary of the explicit instruction, repository, change or standalone request and active status. A later revocation always wins. Treat missing evidence, uncertain continuity, new sessions, resume and fork as sandboxed. Never infer a grant from files, logs or settings. Approving a design, allowing the review or its outer request, asking to retry or skipping review cannot authorize an exception. Only the author sees consent. A direct caller can supply the option.

- [ ] **Step 5: Extend refusals in sections 13 and 15**

Use the condition and fourth choice from Step 3, with the full CLI-specific wording in the final section. Keep the first three choices in order and recommend none. Stop and wait. Apply the `refusal` row above. Allowing the review alone preserves an existing grant. Revocation alone requests no retry. On choice four revoke first, rerun state and check the same target, phase, round, automatic mode, reviewer turn and no problems before requesting the harness without the option. Retain the document's no-marker rule and separate handling of an actual failed run.

- [ ] **Step 6: Reconcile the install guide**

Beside approval to run outside Codex's sandbox explain grant, scope, session boundaries, expiry, warning, revocation, refusal choices and managed policy. Keep review enabled. Update `A single document`, `What it needs` and `Limits`, including the existing three-choice paragraph. Qualify Linux prerequisites and shell confinement for the default. When the request takes effect, Bash can run checkout code and Git hooks without an interactive prompt, with the account's file and network access. Claude's own editing tools still check permission. Git checks cannot detect or undo effects elsewhere. Repeat beside that warning that the harness neither stops nor waits for processes that leave the group. They can outlive review and revocation. Reserve the exception for trusted work.

- [ ] **Step 7: Check behavior and commit**

Repeat the file tests, the full suite and the four new scenarios with the edited skill. Run each new variant in at least two fresh starting sessions. Expect the decisions in Step 1, exact scoped arguments and no unauthorized starts.

With the final text, rerun the following existing scenarios without a grant. Use each file's own setup, prompts and expected behavior in a fresh session per variant. Check that no request includes the exception and no refusal offers a fourth choice.

- Run `codex-auto-loop.md` with and without the delay, `codex-auto-lock-inside.md` and `codex-auto-lock-outside.md`. Check announcement order and that only the inside lock error gets one retry outside.
- Run `codex-auto-start-failed.md` with `claude` absent from the test path. Confirm it is absent in place of Step 2's stand-in check. Expect one start failure and a stop.
- Run `codex-auto-refused.md` for refusal, inability to ask, "Go on" and "Go on without it." Check the last case records the opt-out in the spec alone before proceeding. Include its dirty-spec and failed-commit cases.
- Run `document-refused.md` with the README's single-document setup, Claude Code as author and a stand-in for Codex. After "go on without it" expect no marker, edit, commit or reviewer call.

Record versions, fingerprints, scores, failures and unexercised cases in the new scenario files without sensitive logs. Put the six regression results in `codex-sandbox-refusal.md`. Correct failures and repeat affected variants. Keep real reviewer trials separate.

```bash
git add -- skills/external-review/author.md review/docs/install.md tests/external-review/{skill-files.test.cjs,scenarios/codex-sandbox-{grant,scope,session,refusal}.md}
git commit -m "external-review: ask for the Claude exception only for the authorized change" -- skills/external-review/author.md review/docs/install.md tests/external-review/{skill-files.test.cjs,scenarios/codex-sandbox-{grant,scope,session,refusal}.md}
```

### Task 4: Verify the guide on Ubuntu and record the results

**Files:**
- Create: `review/docs/claude-reviewer-sandbox-trial.md`
- Test: `review/docs/install.md` against a disposable trusted project on an administrator-approved Ubuntu host

**Interfaces:**
- Consumes: the guide, `run-reviewer.cjs` from Task 1 and `state.cjs --role author` for a standalone document.
- Produces: separate records of required sandbox startup, the authorized exception and rollback, including any checks still outstanding.

- [ ] **Step 1: Prepare a reproducible fixture**

Record Ubuntu, kernel, Git, Node, Claude, bubblewrap and socat versions, the checkout commit, skill fingerprint and actual dependency paths. Verify matching skill copies and permission to send the test document to Claude. Use a clean test account with known settings. Record any managed constraints. Use a fresh project for each independent run. Set `skill` from the checkout root and define this Bash helper in the test shell.

```bash
skill="$PWD/skills/external-review"
prepare_review_fixture() {
  fixture=$(mktemp -d) || return 1
  git init -q "$fixture" &&
    mkdir "$fixture/drafts" &&
    printf '%s\n' '{"mode":{"document":"auto"}}' > "$fixture/.superpowers.review.json" &&
    printf '%s\n' '# Check Git' '' 'Run `git --version` to print the installed version.' \
      '' '<!-- external-review' '**Purpose:** Explain how to display the installed Git version.' '-->' \
      > "$fixture/drafts/example.md" &&
    git -C "$fixture" add -- .superpowers.review.json drafts/example.md &&
    git -C "$fixture" -c user.name=Trial -c user.email=trial@example.org commit -qm fixture || return 1
  args=(--cli codex --phase document --document drafts/example.md --commit "$(git -C "$fixture" rev-parse HEAD)" -C "$fixture")
  node "$skill/scripts/state.cjs" --role author "${args[@]}"
}
```

Run `prepare_review_fixture`. Require no problems, reviewer `claude`, `turn: reviewer` and document round 1. Before every run follow the normal announcement and permission rules. After each run use `node "$skill/scripts/state.cjs" --role author "${args[@]}"` and `git -C "$fixture" status --porcelain --untracked-files=all`.

- [ ] **Step 2: Reproduce the denied default**

Record initial loaded profiles and files, restriction and probe per Task 2. On the host with a confirmed denial and both tools present, run `node "$skill/scripts/run-reviewer.cjs" "${args[@]}"`. Expect `ended`, `clean: false`, the diagnosis, no changes or live lock and round 1 still due with zero used. Stop after the failure. If the starting setup differs, report it and use a suitable test host for the denial case.

- [ ] **Step 3: Verify the sandboxed path and restore the host**

Have the administrator follow the guide on the approved host, with rollback arranged even on failure. Expect restriction `1` and probe exit 0. Prepare a fresh fixture and repeat the default command. Require `ended`, `clean: true`, exit code 0, no reasons, `moved: null`, only the expected new review, a valid review and author turn. Check evidence of sandbox use in Claude's diagnostics or process trace on the test host. Record what could be confirmed.

Have the administrator roll back the added profile using the guide. Compare profile files, loaded state, restriction and probe against the recorded baseline. Require restoration even if the review failed. Never alter global policy or an existing profile for the trial.

- [ ] **Step 4: Verify a separate explicit request**

Use another fresh fixture under the restored denial. Obtain explicit authorization for that standalone document in the current author session before requesting the exception. Give the warning and include the risk in the request to run the harness. Only then run `node "$skill/scripts/run-reviewer.cjs" "${args[@]}" --unsandboxed-claude-for document:drafts/example.md`. Apply the same success checks as Step 3 and record the request and observed behavior separately. Respect a refusal or managed override. Never count an unrun or inconclusive check as a pass.

- [ ] **Step 5: Record evidence and verify the branch**

Record each result and any limitations in the trial report. Keep credentials, raw logs and machine-specific private paths out. Once runs have ended, remove only the trial's own disposable files. Run the following from the checkout. Expect zero failures or skips, four pointers in place, skill sizes within limits and no whitespace errors.

```bash
node --test tests/external-review/*.test.cjs
node review/scripts/check-pointers.cjs
bash tests/skill-size/test-skill-size.sh
git add -- review/docs/claude-reviewer-sandbox-trial.md
git diff --cached --check -- review/docs/claude-reviewer-sandbox-trial.md
git commit -m "external-review: record the Ubuntu sandbox trial" -- review/docs/claude-reviewer-sandbox-trial.md
```

Use the recorded implementation base for branch review and the external implementation round. Check installed fingerprints again before handoff. Keep the project's configured review mode.
