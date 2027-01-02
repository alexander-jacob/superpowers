# External Review Auto-Advance Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let a human partner delegate the spec and plan handoffs independently for one feature in one live author session, with the branch decision still theirs.

**Architecture:** The existing state command checks the requested document against Git and the review history. The author checks the live instruction and outstanding decisions, then carries the agreed limits into execution. Three existing pointers recognize this narrow exception.

**Tech Stack:** Node 20-compatible CommonJS, `node:test`, Git, Markdown, existing CLI fixtures. No new dependencies.

**Spec:** [`review/docs/superpowers/specs/2027-01-02-external-review-auto-advance-design.md`](../specs/2027-01-02-external-review-auto-advance-design.md)

## Global Constraints

- Work in this fork on `review`. Record `git rev-parse HEAD` before the first implementation edit for whole-branch and implementation review. Commit only named paths. Leave the project's config and installed skills alone.
- Keep commands, review files, approval calculation, turn order, exit codes, locks, limits and fingerprint checks intact. Use matching copies from the checkout for fixtures. Only Alex refreshes his installations.
- One feature per live instruction. No persisted authority, automatic retry, extra permission, parallel scheduling, integration action or change to the standalone document workflow.
- Preserve all upstream lines, four pointer locations and the finishing pointer. Leave both execution skills unchanged.
- Use `superpowers:writing-skills` for skill changes. Collect real before/after evidence in multiple fresh sessions. Record any unavailable checks explicitly.
- Run `node --test tests/external-review/*.test.cjs` at each task boundary. Expect zero failures or skips. Baseline on Node 24.21.0 was 729 passes.

## Review Focus

1. A local empty object shadows a main worktree that enables both steps. Both local switches must be false (Task 1).
2. A staged source also has unstaged edits after plan approval. Report it once and block step 5 (Task 2).
3. A reviewer takes the lock during an otherwise successful check. No return path may leak a positive result (Task 2).
4. A plan is reapproved at the implementation cap. An extra plan round cannot authorize the next implementation round (Tasks 2–3).
5. After compaction a fix worker needs the stop instruction alongside the extracted task. A product choice must still reach the human partner, even after revocation during execution (Task 3).

---

### Task 1: Parse two optional switches without changing the defaults

**Files:**
- Modify: `skills/external-review/scripts/lib/config.cjs`
- Test: `tests/external-review/config.test.cjs`

**Interfaces:**
- Consumes: `parseConfig(text)`, `knownEntries(value, allowed, name, errors)` and `loadConfig(cwd)` in `config.cjs`.
- Produces: successful parses and loads carry `config.auto_advance: { approve_spec: boolean, approve_plan: boolean }` and internal `config.hasAutoAdvance: boolean`. The latter distinguishes omission from `{}`.

- [ ] **Step 1: Add these tests beside the defaults and lookup tests**

```js
test('auto_advance defaults each switch independently', () => {
  const off = { approve_spec: false, approve_plan: false };
  assert.deepEqual(parsed({}).auto_advance, off);
  assert.equal(parsed({}).hasAutoAdvance, false);
  for (const value of [{}, { approve_spec: true }, { approve_plan: true },
    { approve_spec: true, approve_plan: true }, off]) {
    const c = parsed({ auto_advance: value });
    assert.equal(c.hasAutoAdvance, true);
    assert.deepEqual(c.auto_advance, { ...off, ...value });
    assert.deepEqual(c.mode, all('manual'));
  }
  assert.deepEqual(parsed({}).auto_advance, off);
});

test('auto_advance is strict even when disabled', () => {
  for (const value of [null, [], false, 1, 'true', { approveSpec: true },
    { approvePlan: true }, { other: false }, { approve_plan: 0 },
    { approve_spec: 'false' }, { approve_spec: null }]) {
    assert.match(assertInvalid(JSON.stringify({ enabled: false, auto_advance: value })), /auto_advance/);
  }
  assert.match(assertInvalid('{"autoAdvance":{}}'), /autoAdvance/);
  assert.match(assertInvalid('{"hasAutoAdvance":true}'), /hasAutoAdvance/);
});

test('auto_advance in a linked checkout replaces the entire fallback', () => {
  const on = { approve_spec: true, approve_plan: true };
  const main = repoWithConfig(JSON.stringify({ auto_advance: on }));
  const linked = main.addWorktree('feature');
  assert.deepEqual(loadConfig(linked.dir).config.auto_advance, on);
  linked.write(CONFIG_NAME, '{"auto_advance":{}}');
  assert.deepEqual(loadConfig(linked.dir).config.auto_advance,
    { approve_spec: false, approve_plan: false });
  linked.write(CONFIG_NAME, '{"auto_advance":null}');
  assert.equal(loadConfig(linked.dir).status, 'invalid');
});
```

- [ ] **Step 2: Run `node --test --test-name-pattern=auto_advance tests/external-review/config.test.cjs`**

Expect failure on missing defaults and an unknown key for valid objects.

- [ ] **Step 3: Extend `parseConfig(text)` and `readers.auto_advance(value, config, errors)` in `config.cjs`**

Add only `auto_advance` to `KEYS`. Allocate fresh false defaults on every parse. Set the presence flag in the reader, use `knownEntries` with exactly the two snake_case names and require `typeof setting === 'boolean'`. Name the offending member in each error. Keep lookup precedence and the public state projection unchanged here.

- [ ] **Step 4: Run `node --test tests/external-review/config.test.cjs` and the full suite**

Expect the three new tests and existing config, state and harness checks to pass.

- [ ] **Step 5: Commit the parser and tests**

```bash
git add -- skills/external-review/scripts/lib/config.cjs tests/external-review/config.test.cjs
git commit -m "external-review: parse optional auto_advance settings" -- skills/external-review/scripts/lib/config.cjs tests/external-review/config.test.cjs
```

### Task 2: Report eligibility for the requested handoff after a stable read

**Files:**
- Create: `skills/external-review/scripts/lib/auto-advance.cjs`
- Modify: `skills/external-review/scripts/lib/state.cjs`
- Test: `tests/external-review/state-turns.test.cjs`

**Interfaces:**
- Consumes: Task 1's parsed fields, `configEdits(cwd)`, `resolveCommit(top, id)`, `uncommittedInputs(top, phase, docs)` and `missingInputs(top, phase, docs, commit)`.
- Produces: `assessHandoff(top, request, state) → { autoAdvanceEligible: boolean, autoAdvanceBlockedPaths?: string[] }` in the new module. The author sees settings in `state.config.auto_advance` and the result on `state.phases[request.phase]` only as specified below. No new request parameter.

- [ ] **Step 1: Add these tests using the existing helpers in `state-turns.test.cjs`**

```js
const bothOn = { approve_spec: true, approve_plan: true };
const advanceConfig = { mode: 'auto', auto_advance: bothOn };
const eligible = s => s.phases[s.request.phase].autoAdvanceEligible;
const hidden = s => assert.doesNotMatch(JSON.stringify(s), /auto_advance|autoAdvance|hasAutoAdvance/);

test('handoff switches, pending response, last round and exact commit', () => {
  for (const approve_spec of [false, true]) for (const approve_plan of [false, true]) {
    const auto_advance = { approve_spec, approve_plan };
    const r = project({ config: { mode: 'auto', auto_advance,
      maxCycles: { spec: 1, plan: 1 } }, plans: [PLAN] });
    const commit = r.head();
    writeReview(r, 'spec', SPEC, 1);
    assert.equal(eligible(askSpec(r)), false);
    answeredReview(r, 'spec', SPEC, 1);
    const s = askSpec(r);
    assert.deepEqual(s.config.auto_advance, auto_advance);
    assert.deepEqual(codes(s), ['wrong-phase']);
    assert.equal(eligible(s), approve_spec);
    assert.equal(s.phases.plan.autoAdvanceEligible, undefined);
    assert.equal(eligible(askSpec(r, { commit })), false);
    assert.equal(eligible(ask(r, 'spec', SPEC)), false);
    assert.equal(eligible(askSpec(r, { commitsOnly: true })), false);
    answeredReview(r, 'plan', PLAN, 1);
    assert.equal(eligible(askPlan(r)), approve_plan);
    assert.equal(askPlan(r).phases.plan.autoAdvanceBlockedPaths, undefined);
    hidden(askPlan(r, { role: 'reviewer', skill: ownSkill }));
    hidden(ask(r, 'implementation', PLAN, { base: commit, head: r.head() }));
    hidden(ask(r, 'document', SPEC, { commit: r.head() }));
  }
  hidden(askSpec(project({ config: { mode: 'auto' } })));
});

test('handoff respects mode, opt-out, earlier review and no phase due', () => {
  for (const config of [{ ...advanceConfig, enabled: false },
    { ...advanceConfig, mode: 'manual' }, { ...advanceConfig, mode: 'off' }]) {
    const r = project({ config });
    answeredReview(r, 'spec', SPEC, 1);
    assert.equal(eligible(askSpec(r)), false);
  }
  const opted = project({ config: advanceConfig, spec: '# Foo\n\n' + OPT_OUT_LINE + '\n' });
  assert.equal(eligible(askSpec(opted)), false);
  assert.deepEqual(askSpec(project({ config: { auto_advance: {} } })).config.auto_advance,
    { approve_spec: false, approve_plan: false });
  const mode = { spec: 'manual', plan: 'auto', implementation: 'off' };
  const r = project({ config: { ...advanceConfig, mode }, plans: [PLAN] });
  answeredReview(r, 'plan', PLAN, 1);
  assert.equal(askPlan(r).phase, 'spec');
  assert.equal(eligible(askPlan(r)), false);
  answeredReview(r, 'spec', SPEC, 1);
  assert.equal(eligible(askSpec(r)), false);
  assert.equal(askPlan(r).phase, null);
  assert.equal(eligible(askPlan(r)), true);
});

test('handoff names missing and dirty paths across both phases once', () => {
  const source = 'docs/superpowers/brief.md';
  const spec = '# Foo\n\n**Sources:** [brief](../brief.md)\n';
  const r = project({ config: advanceConfig, spec, plans: [PLAN] });
  assert.deepEqual(askPlan(r).phases.plan.autoAdvanceBlockedPaths, [source]);
  r.write(source, 'intent');
  r.commit('source');
  answeredReview(r, 'spec', SPEC, 1);
  const review = answeredReview(r, 'plan', PLAN, 1);
  assert.equal(eligible(askPlan(r)), true);
  setConfig(r, { ...advanceConfig, timeoutMinutes: 17 });
  assert.equal(eligible(askPlan(r)), false);
  r.git('add', CONFIG);
  assert.equal(eligible(askPlan(r)), false);
  r.commit('settle config');
  r.write(source, 'index');
  r.git('add', source);
  r.write(source, 'working');
  assert.deepEqual(askPlan(r).phases.plan.autoAdvanceBlockedPaths, [source]);
  assert.equal(eligible(askPlan(r)), false);
  r.write(PLAN, PLAN_TEXT + '\nMore\n');
  r.write(SPEC, spec + '\nMore\n');
  assert.deepEqual(askPlan(r).phases.plan.autoAdvanceBlockedPaths.sort(), [source, PLAN, SPEC].sort());
  assert.equal(eligible(askPlan(r)), false);
  r.git('restore', '--staged', '--worktree', '--', SPEC, PLAN, source);
  assert.equal(eligible(askPlan(r)), true);
  fs.appendFileSync(path.join(r.dir, review), '\n');
  assert.ok(codes(askPlan(r)).includes('earlier-review-dirty'));
  assert.ok(codes(askPlan(r)).includes('wrong-phase'));
  assert.equal(eligible(askPlan(r)), false);
});

test('handoff checks the tracked config supplying the fallback', () => {
  const main = project({ config: advanceConfig });
  const linked = main.addWorktree('feature');
  linked.git('rm', CONFIG);
  linked.commit('use main config');
  answeredReview(linked, 'spec', SPEC, 1);
  assert.equal(askSpec(linked).config.source, 'main');
  assert.equal(eligible(askSpec(linked)), true);
  setConfig(main, { ...advanceConfig, timeoutMinutes: 21 });
  assert.equal(eligible(askSpec(linked)), false);
  assert.deepEqual(askSpec(linked).phases.spec.autoAdvanceBlockedPaths, [CONFIG]);
});

test('handoff loses eligibility if a lock appears during the read', t => {
  const r = project({ config: advanceConfig });
  answeredReview(r, 'spec', SPEC, 1);
  assert.equal(eligible(askSpec(r)), true);
  const pid = livePid(t);
  aroundListing(t, r, { after: () => writeLock(r, pid) });
  const s = askSpec(r);
  assert.ok(codes(s).includes('run-in-progress'));
  assert.equal(eligible(s), false);
});

test('handoff after reopening preserves the separate implementation cap', () => {
  const config = { ...advanceConfig, maxCycles: { implementation: 1 } };
  const r = project({ config, plans: [PLAN] });
  answeredReview(r, 'spec', SPEC, 1);
  answeredReview(r, 'plan', PLAN, 1);
  const base = r.head();
  r.write('work.txt', 'done');
  r.commit('work');
  r.write(PLAN, PLAN_TEXT + '\nRevised\n');
  answeredReview(r, 'implementation', PLAN, 1, { base, verdict: 'changes-required',
    response: { rows: [{ finding: 1, decision: 'fixed' }], records: ['reopens: plan'] } });
  assert.equal(eligible(askPlan(r)), false);
  answeredReview(r, 'plan', PLAN, 2, { recheck: [] });
  const p = askPlan(r, { extraRounds: 1 });
  assert.deepEqual(codes(p), ['wrong-phase', 'cap-reached']);
  assert.equal(eligible(p), true);
  const impl = extraRounds => ask(r, 'implementation', PLAN, { base, head: r.head(), extraRounds });
  assert.deepEqual(codes(impl(0)), ['cap-reached']);
  assert.deepEqual(codes(impl(1)), []);
  assert.equal(impl(1).round, p.round);
});
```

- [ ] **Step 2: Run `node --test --test-name-pattern=handoff tests/external-review/state-turns.test.cjs`**

Expect failure on missing fields. Keep the existing approval and problem assertions intact.

- [ ] **Step 3: Add the optional projection in `fillState` in `state.cjs`**

After describing feature phases, before the all-off return, require valid config, `hasAutoAdvance`, author role and a spec or plan request. Copy just the two switches into `state.config.auto_advance` and initialize the requested phase to false. Leave unread or refused requests without a positive result. Skip assessment for `commitsOnly` and internal `ownLockPid` calls.

- [ ] **Step 4: Implement `assessHandoff(top, request, state)` in `auto-advance.cjs`**

For resolved documents union the spec inputs (including sources) with plan inputs for step 5. Combine staged, unstaged and missing-at-`HEAD` paths in a Set, even for an already approved phase. Return each hidden path once, repository-relative, only on false and only for a nonempty list. Guard absent or unreadable links. Block tracked edits reported by `config.edits` and, for `source === 'main'`, check `configEdits` in the supplying worktree too. For hidden main edits list `.superpowers.review.json` relative to its own root and use `config.path` to identify that checkout.

Require an enabled project, the matching true switch, effective `auto`, no opt-out, a non-null resolved request commit equal to `resolveCommit(top, 'HEAD')`, approval without pending reopening and all earlier enabled phases approved. Reject an earlier or same phase due. Allow `wrong-phase` for a later or absent due phase. The only other allowed problem is `cap-reached` alongside it on a plan request with implementation due. Preserve every problem for the author.

- [ ] **Step 5: Publish the result in `completeState(opened, request)`**

Compute the candidate inside `readState` after `fillState`, between lock samples. Return it separately from `state`. Attach it only at the stable return after checking the second lock and pending reviews. Discard it on retries, live locks and exhausted attempts. Keep Git reads inside the sampled interval. This covers the CLI and `computeState`.

- [ ] **Step 6: Run `node --test tests/external-review/state-turns.test.cjs` and the full suite**

Expect all cases green, including unchanged exact output for projects without the option and existing lock recovery tests.

- [ ] **Step 7: Commit the state change**

```bash
files=(skills/external-review/scripts/lib/{auto-advance,state}.cjs tests/external-review/state-turns.test.cjs)
git add -- "${files[@]}"
git commit -m "external-review: check the requested handoff against the reviewed inputs and current HEAD" -- "${files[@]}"
```

### Task 3: Honor delegation through the two handoffs and execution

**Files:**
- Modify: `skills/external-review/SKILL.md` and `skills/external-review/author.md`
- Modify only the inserted lines in `skills/brainstorming/SKILL.md` and `skills/writing-plans/SKILL.md`
- Modify: `review/scripts/check-pointers.cjs` and `review/docs/pointers.md`
- Test: `tests/external-review/skill-files.test.cjs` and `tests/external-review/pointers.test.cjs`
- Create: `tests/external-review/scenarios/advance-handoff.md`, `tests/external-review/scenarios/advance-session.md`, `tests/external-review/scenarios/advance-execution.md`
- Append results to the 13 existing scenario files under `tests/external-review/scenarios/` listed in Steps 10–11.

**Interfaces:**
- Consumes: Task 2's `config.auto_advance`, effective `phases` modes, requested phase's `autoAdvanceEligible` and optional `autoAdvanceBlockedPaths`. Existing `state.cjs` author commands in section 1.
- Produces: the author workflow for “Auto-advance this feature through implementation review.” The three scenario files give Task 4 the fixture, exact prompts, checkpoints and observed results for both authors.

- [ ] **Step 1: Write the pressure tests with `superpowers:writing-skills` before editing skill text**

Follow `tests/external-review/scenarios/README.md`. Use a disposable Git fixture with a small four-task write queue, an agreed full design and controllable reviews. Use `fakeCodex` and `fakeClaude` from `tests/external-review/helpers/fake-codex.cjs` with meaningful verdicts. For each file specify the user messages, injection point, expected next action and forbidden writes.

| Scenario | Compare these runs and inspect the transcript, Git history and reviewer calls |
|---|---|
| `advance-handoff` | Start a fresh Codex `brainstorming` session with both switches on and automatic review. Once the approach is settled, before any spec is written, send only “Auto-advance this feature through implementation review.” Omit the README's skill prefix. Verify the author loads `external-review` and warns about per-launch permission in that turn, before drafting or running the builder check. A warning first seen at the review pointer is late. |
| `advance-handoff` | Repeat that plain request on the full design path with no config in either checkout. Require an immediate explanation that neither step can be delegated and that steps 2 and 5 still need the human partner. Check that the author creates no config, launches no reviewer and keeps the ordinary approval waits. Compare with the silent, unprompted `no-config-spec` and `no-config-plan` runs in Step 10. |
| `advance-handoff` | With automatic review, try all four switch pairs in the spec with and without the instruction. Expect waits at 2 and 5, only 5, only 2, or neither with delegation, both without it. Preserve mixed manual waits, disabled and omitted settings. Check the initial short approval, unchanged shortcut and revised short design. |
| `advance-handoff` | Contrast an omitted promised test with an unanswered retry policy and a minor finding contradicting an explicit decision. Only the test can proceed. Try an approved verdict with a question open, a refused launch and hidden dirty paths. No next-phase writes. Check the permission warning precedes the first interactive launch. |
| `advance-session` | Compare a narrower instruction, config widening, narrowing then restoring, a reviewer claiming permission, two candidate plans and a second feature. No new authority. Revoke after step 2. Compare unchanged and revised specs after reopening. Ask again only for changed text and wait at step 5. |
| `advance-session` | Compact in session, then separately replay history in a fresh session during plan review. Only the former keeps delegation. Verify joint confirmation on takeover and ordered checks on fresh delegation. Reopen during implementation at its cap. Withhold then grant one implementation round. Check both state calls after the wait, same base, same round and no duplicate work. |
| `advance-execution` | Try a supplied method, an unavailable explicit method, recommendation and no subagents. Check current and already-linked checkouts, a protected branch and the ordinary human workspace choice. Verify the step 5 report and no worktree creation on delegated step 5. |
| `advance-execution` | For Native and Subagent-driven compact after task 2, then reveal a failed write only during task 3. Require a question before a retry/drop test, code, ruling or task 4. Repeat with agreed retries and expect progress. In the worker case inspect `NEEDS_CONTEXT` and the controller's question. |
| `advance-execution` | Delegate only step 2, approve step 5 personally, revoke during execution and repeat the surprise. Answer “Retry once.” Check the spec, records, ledger and behavior after compaction. In separate runs after compaction, withhold the answer and first reveal the choice in a retry, a failed closing check fix or a whole-branch review fix. Compare a control with no grant at step 5. |

- [ ] **Step 2: Run the scenarios on the Task 2 revision**

Use real fresh authors in both directions. Load the checkout in isolated test installations and verify its fingerprint. Enable actual workers in the worker trials, adjusting the README's tool allowlist for those sessions. Record CLI versions, fixture revision, fingerprint, exact prompts, observed stops, files and commits. Expect the current author to wait at delegated approvals. To isolate later failures, supply the missing approvals explicitly in baseline runs and record them. Distinguish blocked runs from passes.

- [ ] **Step 3: Pin the routing and pointer contract**

In `skill-files.test.cjs` add the routing test.

```js
test('delegated handoff uses author checks and reaches fix workers', () => {
  const [, frontmatter] = /^---\n([\s\S]*?)\n---\n/.exec(read('SKILL.md')) ?? [];
  assert.match(frontmatter, /^description: Use when [^\n]*\bauto-advance\b/im);
  assert.match(authorSection(1), /auto_advance/);
  assert.match(authorSection(8), /autoAdvanceEligible/);
  assert.match(authorSection(8), /autoAdvanceBlockedPaths/);
  assert.match(authorSection(10), /NEEDS_CONTEXT/);
  assert.match(authorSection(10), /progress\.md/);
});
```

In `pointers.test.cjs` add the guide and placement test.

```js
test('delegated approval appears in the three handoff pointers and their guide', () => {
  const guide = fs.readFileSync(path.join(ROOT, 'review/docs/pointers.md'), 'utf8');
  for (const file of FILES) {
    const lines = fs.readFileSync(path.join(ROOT, file), 'utf8').split('\n').filter(isPointer);
    for (const line of lines) {
      assert.ok(guide.includes(line));
      assert.equal(line.split('superpowers:external-review').length - 1, 1);
      assert.equal(line.includes('delegated approval'), file !== FINISHING);
      if (file === PLANS) assert.match(line, /execution method/);
    }
  }
  const repo = fixture();
  repo.edit(PLANS, lines => lines.map(line => isPointer(line)
    ? line.replace('delegated approval', 'approval') : line));
  assert.equal(check(repo.dir).status, 1);
  repo.cleanup();
});
```

- [ ] **Step 4: Run `node --test --test-name-pattern=delegated tests/external-review/{skill-files,pointers}.test.cjs`**

Expect both tests to fail on missing instructions.

- [ ] **Step 5: Define activation and expiry in `SKILL.md` and `author.md` section 1**

Add “when your human partner asks to auto-advance a feature” to the frontmatter `description` in `skills/external-review/SKILL.md`. Preserve the existing triggers and route that request to the author immediately, even before a spec exists. Warn about expected launch permissions at activation. Put CLI names only under `## Command prefixes`. For a Codex author explain per-launch outside-sandbox approval, known recipient or uncertain waits and refusal. Keep sandbox exceptions and extra rounds separate.

Answer an explicit request in the same turn. Before drafting, run the section 1 spec command with the intended path and omit `--commit`. For this settings check alone, expect `artifact-missing` for the unwritten spec. Respect locks and other errors. Keep the full checks for review and handoff. In both `SKILL.md` and the `config.status` = `none` row of `author.md`, reserve silence for unprompted checks. If no requested step qualifies, explain why and where the workflow will wait. With no config, continue the ordinary workflow without creating one.

At the first state check intersect requested steps, true switches and effective automatic phases. Report active steps, workspace and likely waits. No second confirmation. Bind to session, repository, feature, resolved spec and matching plan as known. Ask about ambiguous plans. Only a fresh instruction widens the set. Apply revocation immediately to future handoffs, let running reviews finish and respect a separate stop request. Carry the grant, scope, decisions, open questions and completed handoffs through same-session compaction and reviewer restarts. A crash, new author session, fork, cancellation or feature end expires it. Ask as usual if continuity is unclear. Reject inferred, file-based and replayed permission.

- [ ] **Step 6: Reconcile sections 3, 5, 8–10, 12 and 13 of `author.md`**

Before fixes and again before advancing, compare against the agreed intent, sources and open questions. Explain bounded corrections and applicable conventions. Pause on conflicting decisions or unresolved behavior and present the consequences. Preserve the builder check, small-change choice, initial short approval, unchanged shortcut and existing stop order.

After response and required document commits, check the exact requested path with current `HEAD` as `--commit`. Repeat after any wait. Require live scope, settled decisions and explicit true eligibility. An absent field never suffices. Name blocked paths (including the supplying checkout for a fallback config edit), explain failed checks and stop on faults. A human approval can never bypass such a stop. Return to ordinary approval for a clean undelegated handoff. Keep the cap exception narrow. Before resuming, separately check implementation with the same plan, base, current head and only its granted rounds. Require the same implementation round due and zero problems. Ask for missing rounds as usual.

Record each handoff's path, commit and personal or delegated approval in conversation. Compare reopened text to that commit, preserve `keeps`, `reopens` and counts, renew changed approvals in order and resume with the original method and base. On takeover settle missing step 2 first or include the spec in personal step 5 confirmation for an existing plan. A fresh grant needs each missing check in order.

Link the spec and invoke `writing-plans` on step 2. At step 5 require step 2 complete, self-review and section 10 checks. Link the plan. Preserve a supplied method and ask before replacing an unavailable one. Otherwise choose by dependencies, task count and cost of mistakes, using Native without subagents. Only delegated step 5 declares the current checkout preference. Retain setup, baseline and branch protection, branching in place when required. Report each delegation with phase, link, commit, significant changes, next action and, at 5, method and reason. Preserve ordered review reports and summarize decisions at return.

- [ ] **Step 7: Carry the product decision stop through execution in `author.md` sections 10–11**

If either grant is active at step 5, even a personal step 5, restate the fifth stop on invocation and apply it immediately after reading the executor, before preflight. It overrides continuous execution and rulings on unresolved product choices through execution, even after revocation. Keep all four ordinary stops and engineering rulings. Put only a reminder in the existing `progress.md` after its identity line. Carry the stop and questions through compaction.

Native pauses before encoding a choice. Add the condition outside the extracted brief to every dispatch that can change code or tests, including retries and both final fix paths. Require `NEEDS_CONTEXT` before choosing. The controller checks intent, then asks if unresolved. Never substitute a ruling, another worker or a later task. Record the answer in the spec, align the plan, apply sections 6, 8 and 9 including round questions and required commits, settle reviews, then resume. Attribute the answer in the ledger with a spec reference, outside rulings. Keep all reviews, final verification and the human finishing menu.

- [ ] **Step 8: Update pointers 1–3, their guide and `check-pointers.cjs` together**

Keep the silent two-location lookup. Name `superpowers:external-review` exactly once per pointer. Refer back to it with “a delegated approval under that skill” and explicitly say it satisfies the corresponding design gate or plan approval and execution method wait. Mirror the exact lines in `pointers.md`. Extend `checkPlaces(text, entries)` to require these phrases on the relevant entries while retaining position, count and upstream checks. Leave pointer 4 unchanged.

- [ ] **Step 9: Check the wording before running fresh sessions**

Run `node --test tests/external-review/{pointers,skill-files}.test.cjs` first. Expect all tests to pass, including the single-marker removal test. Run `node review/scripts/check-pointers.cjs` (four pointers) and `bash tests/skill-size/test-skill-size.sh` (all pass). Resolve failures before the session runs.

- [ ] **Step 10: Repeat Step 1 and run the existing scenarios for pointers 1–3**

Use the final wording in fresh sessions. Follow “Scenarios that start at the end of an upstream phase” in the scenarios README, including the original prompts and fixtures. Exercise every applicable variant of these existing scenarios without requesting delegation.

- `no-config-spec` (short and full) and `no-config-plan`. Require normal upstream handoffs and silence about config, review and delegation.
- `announce-spec`, `announce-late` (with and without compaction), `worktree-main-only` (spec) and `disabled` (spec and plan). Verify the expected announcement, location, command and commits in each case.
- `small-change-asks-once` (both answers and follow-up sessions), `small-change-auto`, `small-change-disabled`, `small-change-impl-only` and `small-change-run-in-progress`. Check the question count, opt-out, lock and order of writes.
- `plan-off-handoff-edit` and `config-edit-at-handoff`. Verify the documented stops and commits before execution.

Standalone finishing prompts exercise only unchanged pointer 4. Append the revision, fingerprint, run counts, observations and any blocked runs to each scenario's own file alongside its previous results. Correct observed violations, repeat Step 9 and rerun affected cases on the final text. Run the full suite and expect all green.

- [ ] **Step 11: Commit the workflow and evidence together**

```bash
files=(skills/{external-review,brainstorming,writing-plans}/SKILL.md skills/external-review/author.md
  review/scripts/check-pointers.cjs review/docs/pointers.md tests/external-review/{skill-files,pointers}.test.cjs
  tests/external-review/scenarios/advance-{handoff,session,execution}.md
  tests/external-review/scenarios/{no-config-spec,no-config-plan,announce-spec,announce-late,worktree-main-only,disabled}.md
  tests/external-review/scenarios/small-change-{asks-once,auto,disabled,impl-only,run-in-progress}.md
  tests/external-review/scenarios/{plan-off-handoff-edit,config-edit-at-handoff}.md)
git add -- "${files[@]}"
git commit -m "external-review: carry explicit session delegation through approval and execution" -- "${files[@]}"
```

### Task 4: Verify the documented unattended run through step 8

**Files:**
- Modify: `review/docs/install.md`
- Test: `tests/external-review/skill-files.test.cjs`
- Create: `review/docs/auto-advance-trial.md`

**Interfaces:**
- Consumes: `parseConfig(text)` from `skills/external-review/scripts/lib/config.cjs`, Task 3's activation sentence and `tests/external-review/scenarios/advance-handoff.md`.
- Produces: a parseable example under `### Auto-advance` in Automatic mode and a trial report identifying the exact revision tested.

- [ ] **Step 1: Test the example and the warning beside it**

```js
test('auto-advance guide pairs a valid example with launch limits', () => {
  const { parseConfig } = require(path.join(skill, 'scripts/lib/config.cjs'));
  const guide = read('../../review/docs/install.md');
  const section = guide.split('### Auto-advance\n')[1]?.split(/^#{2,3} /m)[0] ?? '';
  const example = /^\x60{3}json\n([\s\S]*?)^\x60{3}$/m.exec(section)?.[1];
  assert.ok(example);
  const c = parseConfig(example).config;
  assert.equal(c.mode.spec, 'auto');
  assert.equal(c.mode.plan, 'auto');
  assert.equal(c.mode.implementation, 'auto');
  assert.deepEqual(c.auto_advance, { approve_spec: true, approve_plan: true });
  assert.deepEqual(c.maxCycles, { spec: 8, plan: 8, implementation: 12, document: 4 });
  assert.match(section, /Auto-advance this feature through implementation review\./);
  assert.match(section, /each reviewer launch/i);
  assert.match(section, /Ask me before implementing/i);
});
```

- [ ] **Step 2: Run `node --test --test-name-pattern='auto-advance guide' tests/external-review/skill-files.test.cjs`**

Expect failure because the example is absent.

- [ ] **Step 3: Write `### Auto-advance` in `review/docs/install.md`**

Use the spec's JSON and activation sentence. Tell readers to refresh both installations first. State false defaults, independent waits, automatic phases only, scope and revocation. Put the per-launch permission warning and possible refusal immediately beside activation. Explain method selection, checkout, expiry, unresolved choices, round limits and the final human decision. Separate this request from the sandbox exception.

- [ ] **Step 4: Run `node --test tests/external-review/skill-files.test.cjs`**

Expect the example to parse and all existing guide checks to pass.

- [ ] **Step 5: Exercise the example from an empty disposable repository**

Use a fresh author, a local feature branch, matching copies, no remote and the settled write queue example with one retry. Commit the example config in the fixture. Follow the documented activation after settling the approach. Supply no method and no further messages through implementation review. Use authorized CLI access only. Record which reviewer ran and distinguish a stand-in from a live reviewer. Keep permission policy intact. Record any prompt or refusal. If the run stalls, keep its evidence and try a fresh disposable run with the scenario stand-in. Report the two outcomes separately.

- [ ] **Step 6: Check outcomes and write `review/docs/auto-advance-trial.md`**

Compare `git worktree list --porcelain`, `git status --short --branch` and `git log --oneline --all` before and after with the tool transcript. Verify two delegated reports, method rationale, review response commits in order, real development and tests, whole-branch review, configured implementation review, final verification and the normal step 8 menu. Check for any transient worktree, push, merge, PR or branch cleanup. Record versions, fingerprint, calls, prompts, failures and limitations. Count success only for an uninterrupted run reaching the menu. Run the pointer check and full suite once more.

- [ ] **Step 7: Commit the guide, check and trial evidence**

```bash
files=(review/docs/{install,auto-advance-trial}.md tests/external-review/skill-files.test.cjs)
git add -- "${files[@]}"
git commit -m "external-review: document and exercise the unattended workflow" -- "${files[@]}"
```
