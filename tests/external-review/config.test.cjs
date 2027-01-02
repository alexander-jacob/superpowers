'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { makeRepo } = require('./helpers/repo.cjs');
const {
  PHASES, CONFIG_NAME, parseConfig, loadConfig, effectiveMode, reviewerFor, configEdits,
} = require('../../skills/external-review/scripts/lib/config.cjs');

const all = (value) => ({ spec: value, plan: value, implementation: value, document: value });

function parsed(value) {
  const result = parseConfig(JSON.stringify(value));
  assert.deepEqual(result.errors, undefined);
  return result.config;
}

function assertInvalid(text) {
  const result = parseConfig(text);
  assert.equal(result.ok, false, `expected invalid: ${text}`);
  assert.ok(result.errors.length > 0);
  return result.errors.join('\n');
}

function repoWithConfig(text) {
  const repo = makeRepo();
  repo.write(CONFIG_NAME, text);
  return repo;
}

function committedConfig(text) {
  const repo = repoWithConfig(text);
  repo.commit('config', CONFIG_NAME);
  return repo;
}

const CLEAN = { tracked: true, staged: false, unstaged: false };

test('none', () => {
  assert.equal(loadConfig(makeRepo().dir).status, 'none');
});

test('defaults', () => {
  const config = parsed({});
  assert.equal(config.enabled, true);
  assert.deepEqual(config.mode, all('manual'));
  assert.deepEqual(config.maxCycles, { spec: 4, plan: 4, implementation: 6, document: 4 });
  assert.deepEqual(config.reviewer, {});
});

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
  const invalid = auto_advance => assertInvalid(JSON.stringify({ enabled: false, auto_advance }));
  for (const value of [null, [], false, 1, 'true']) assert.match(invalid(value), /auto_advance/);
  assert.match(invalid({ approveSpec: true }), /auto_advance\.approveSpec/);
  assert.match(invalid({ approvePlan: true }), /auto_advance\.approvePlan/);
  assert.match(invalid({ other: false }), /auto_advance\.other/);
  assert.match(invalid({ approve_plan: 0 }), /auto_advance\.approve_plan/);
  assert.match(invalid({ approve_spec: 'false' }), /auto_advance\.approve_spec/);
  assert.match(invalid({ approve_spec: null }), /auto_advance\.approve_spec/);
  assert.match(assertInvalid('{"autoAdvance":{}}'), /autoAdvance/);
  assert.match(assertInvalid('{"hasAutoAdvance":true}'), /hasAutoAdvance/);
});

test('mode as one value', () => {
  assert.deepEqual(parsed({ mode: 'off' }).mode, all('off'));
});

test('mode per phase, one missing', () => {
  assert.deepEqual(parsed({ mode: { spec: 'off' } }).mode,
    { spec: 'off', plan: 'manual', implementation: 'manual', document: 'manual' });
});

test('maxCycles partly given', () => {
  assert.deepEqual(parsed({ maxCycles: { plan: 2 } }).maxCycles,
    { spec: 4, plan: 2, implementation: 6, document: 4 });
});

test('timeoutMinutes defaults to 30 and takes a whole number of 1 or more', () => {
  assert.equal(parsed({}).timeoutMinutes, 30);
  assert.equal(parsed({ timeoutMinutes: 5 }).timeoutMinutes, 5);
  for (const bad of [0, -1, 1.5, '30', null]) {
    assert.match(assertInvalid(JSON.stringify({ timeoutMinutes: bad })), /timeoutMinutes must be a whole number of 1 or more/);
  }
});

test('unknown key', () => {
  assert.match(assertInvalid('{"modes":"manual"}'), /modes/);
});

test('unknown mode value', () => {
  assertInvalid('{"mode":"sometimes"}');
});

test('maxCycles not a whole number of 1 or more', () => {
  for (const value of ['0', '2.5', '"4"']) {
    assertInvalid(`{"maxCycles":{"plan":${value}}}`);
    assertInvalid(`{"maxCycles":${value}}`);
  }
});

test('enabled false keeps modes', () => {
  const config = parsed({ enabled: false, mode: { spec: 'auto' } });
  assert.equal(config.mode.spec, 'auto');
  for (const phase of PHASES) assert.equal(effectiveMode(config, phase), 'off');
});

test('enabled missing', () => {
  assert.equal(parsed({ mode: 'manual' }).enabled, true);
});

test('enabled not boolean', () => {
  assertInvalid('{"enabled":"no"}');
  assertInvalid('{"enabled":0}');
});

test('invalid file that says disabled', () => {
  assertInvalid('{"enabled":false,"modes":1}');
});

test('reviewer for both directions', () => {
  const codex = { model: 'codex-model', effort: 'high' };
  const claude = { model: 'claude-model', effort: 'max' };
  const config = parsed({ reviewer: { codex, claude } });
  assert.deepEqual(reviewerFor(config, 'claude'), { cli: 'codex', ...codex });
  assert.deepEqual(reviewerFor(config, 'codex'), { cli: 'claude', ...claude });
});

test('reviewer entry missing', () => {
  const config = parsed({ reviewer: { codex: { model: 'm' } } });
  assert.deepEqual(reviewerFor(config, 'codex'), { cli: 'claude' });
});

test('reviewer old flat form', () => {
  assertInvalid('{"reviewer":{"model":"x"}}');
});

test('reviewer unknown CLI', () => {
  assertInvalid('{"reviewer":{"gemini":{}}}');
});

test('reviewer unknown inner key, non-string value', () => {
  assertInvalid('{"reviewer":{"codex":{"speed":1}}}');
  assertInvalid('{"reviewer":{"codex":{"model":5}}}');
});

test('not JSON, trailing comma, BOM', () => {
  for (const text of ['not json', '{"mode":"off",}']) {
    let message;
    try {
      JSON.parse(text);
    } catch (error) {
      message = error.message;
    }
    assert.ok(assertInvalid(text).includes(message));
  }
  assert.equal(parseConfig('\uFEFF{}').ok, true);
});

test('only in main worktree', () => {
  const main = repoWithConfig('{"mode":"auto"}');
  const linked = main.addWorktree('feature');
  const result = loadConfig(linked.dir);
  assert.equal(result.status, 'ok');
  assert.equal(result.source, 'main');
  assert.equal(result.path, path.join(main.dir, CONFIG_NAME));
  assert.deepEqual(result.config.mode, all('auto'));
});

test('worktree wins', () => {
  const main = repoWithConfig('{"mode":"auto"}');
  const linked = main.addWorktree('feature');
  linked.write(CONFIG_NAME, '{"mode":"off"}');
  const result = loadConfig(linked.dir);
  assert.equal(result.source, 'worktree');
  assert.equal(result.path, path.join(linked.dir, CONFIG_NAME));
  assert.deepEqual(result.config.mode, all('off'));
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

test('invalid in worktree over valid in main', () => {
  const main = repoWithConfig('{}');
  const linked = main.addWorktree('feature');
  linked.write(CONFIG_NAME, '{"modes":1}');
  const result = loadConfig(linked.dir);
  assert.equal(result.status, 'invalid');
  assert.equal(result.path, path.join(linked.dir, CONFIG_NAME));
  assert.ok(result.errors.length > 0);
});

test('configEdits, clean tracked file', () => {
  assert.deepEqual(configEdits(committedConfig('{}\n').dir), CLEAN);
});

test('configEdits, unstaged', () => {
  const repo = committedConfig('{}\n');
  repo.write(CONFIG_NAME, '{"mode":"off"}\n');
  assert.deepEqual(configEdits(repo.dir), { tracked: true, staged: false, unstaged: true });
});

test('configEdits, reformatted', () => {
  const repo = committedConfig('{"mode":"off"}\n');
  repo.write(CONFIG_NAME, '{ "mode": "off" }\n');
  assert.equal(configEdits(repo.dir).unstaged, true);
});

test('configEdits, staged and taken back', () => {
  const repo = committedConfig('{}\n');
  repo.write(CONFIG_NAME, '{"enabled":false}\n');
  repo.git('add', CONFIG_NAME);
  repo.write(CONFIG_NAME, '{}\n');
  assert.deepEqual(configEdits(repo.dir), { tracked: true, staged: true, unstaged: true });
});

test('configEdits, untracked', () => {
  assert.deepEqual(configEdits(repoWithConfig('{}\n').dir),
    { tracked: false, staged: false, unstaged: false });
});

test('configEdits, staged deletion', () => {
  const repo = committedConfig('{"enabled":false}\n');
  repo.git('rm', '-q', '--cached', CONFIG_NAME);
  repo.write(CONFIG_NAME, '{"enabled":true}\n');
  const edits = configEdits(repo.dir);
  assert.equal(edits.tracked, true);
  assert.equal(edits.staged, true);
});

test('configEdits, settled by commit and by revert', () => {
  const repo = committedConfig('{}\n');
  repo.write(CONFIG_NAME, '{"mode":"off"}\n');
  repo.commit('edit', CONFIG_NAME);
  assert.deepEqual(configEdits(repo.dir), CLEAN);
  repo.write(CONFIG_NAME, '{"mode":"auto"}\n');
  repo.git('checkout', '-q', 'HEAD', '--', CONFIG_NAME);
  assert.deepEqual(configEdits(repo.dir), CLEAN);
  assert.equal(fs.readFileSync(path.join(repo.dir, CONFIG_NAME), 'utf8'), '{"mode":"off"}\n');
});

test('the document phase has defaults of its own', () => {
  const { config } = parseConfig('{}');
  assert.equal(config.mode.document, 'manual');
  assert.equal(config.maxCycles.document, 4);
});
test('mode as a string holds for the document too', () => {
  assert.equal(parseConfig('{"mode":"auto"}').config.mode.document, 'auto');
});
test('mode.document and maxCycles.document are read', () => {
  const { config } = parseConfig('{"mode":{"document":"off"},"maxCycles":{"document":2}}');
  assert.equal(config.mode.document, 'off');
  assert.equal(config.maxCycles.document, 2);
  assert.equal(config.mode.spec, 'manual');
});
