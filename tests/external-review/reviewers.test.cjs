'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const {
  reviewerCommand, prefixOf, lastMessageOf,
} = require('../../skills/external-review/scripts/lib/reviewers.cjs');
const { claudeArgs } = require('./helpers/fake-codex.cjs');

test('the codex command, with and without model and effort', () => {
  const base = { top: '/p', lastMessageFile: '/l/last-message.txt', prompt: '$x review spec a.md abc skill=0123456789ab' };
  assert.deepEqual(reviewerCommand('codex', base).args,
    ['exec', '--cd', '/p', '--sandbox', 'workspace-write', '--json', '--output-last-message', '/l/last-message.txt', base.prompt]);
  assert.deepEqual(reviewerCommand('codex', { ...base, model: 'm', effort: 'high' }).args.slice(5, 9),
    ['--model', 'm', '--effort', 'high']);
  assert.deepEqual(reviewerCommand('codex', { ...base, model: '', effort: '' }).args.slice(5, 9),
    ['--model', '', '--effort', '']);
  assert.deepEqual(reviewerCommand('codex', { ...base, effort: 'high' }).args.slice(5, 7), ['--effort', 'high']);
  assert.equal(reviewerCommand('codex', base).file, 'codex');
  assert.equal(prefixOf('codex'), '$');
});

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

test('each reviewer says where its last message is', (t) => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'logs-'));
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  const logs = { events: path.join(folder, 'events.jsonl'), lastMessage: path.join(folder, 'last-message.txt') };
  assert.deepEqual(lastMessageOf('codex', logs), { text: null, error: null });
  fs.writeFileSync(logs.lastMessage, 'from the file');
  fs.writeFileSync(logs.events, `${JSON.stringify({ type: 'result', is_error: false, result: 'from the stream' })}\n`);
  assert.deepEqual(lastMessageOf('codex', logs), { text: 'from the file', error: null });
  assert.deepEqual(lastMessageOf('claude', logs), { text: 'from the stream', error: null });
});
