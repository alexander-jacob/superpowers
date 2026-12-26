'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');

const {
  canStart, reviewerCommand, prefixOf,
} = require('../../skills/external-review/scripts/lib/reviewers.cjs');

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
