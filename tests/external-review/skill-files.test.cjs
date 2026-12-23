'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const skill = path.join(__dirname, '../../skills/external-review');
const { OPT_OUT_LINE } = require(path.join(skill, 'scripts/lib/documents.cjs'));

const read = (file) => fs.readFileSync(path.join(skill, file), 'utf8');
const lines = (file) => read(file).split('\n');

const PREFIXES_HEADING = '## Command prefixes';
const CODES = [
  'config-invalid', 'review-invalid', 'review-stale', 'uncommitted-inputs', 'unrecorded-change',
  'cap-reached', 'upheld', 'artifact-missing', 'not-head', 'commit-missing', 'inputs-missing',
  'uncommitted-artifact', 'wrong-phase', 'author-turn', 'approval-invalid', 'approval-unverifiable',
  'earlier-review-dirty', 'range-empty', 'base-unrelated', 'base-changed',
  'skill-mismatch',
];

test('SKILL.md has name and a description that starts with "Use when"', () => {
  const [, frontmatter] = /^---\n([\s\S]*?)\n---\n/.exec(read('SKILL.md')) ?? [];
  assert.ok(frontmatter, 'the frontmatter is missing');
  assert.match(frontmatter, /^name: external-review$/m);
  assert.match(frontmatter, /^description: Use when /m);
  assert.ok(frontmatter.length <= 1024, `the frontmatter has ${frontmatter.length} characters`);
});

test('SKILL.md is under 20000 bytes', () => {
  assert.ok(Buffer.byteLength(read('SKILL.md')) < 20000);
});

test('SKILL.md, author.md and reviewer.md name no CLI as author or reviewer', () => {
  const cli = /codex|claude/i;
  assert.doesNotMatch(read('SKILL.md'), cli);
  assert.doesNotMatch(read('reviewer.md'), cli);

  const author = lines('author.md');
  const heading = author.indexOf(PREFIXES_HEADING);
  assert.notEqual(heading, -1, `author.md has no heading "${PREFIXES_HEADING}"`);
  assert.doesNotMatch(author.slice(0, heading).join('\n'), cli);
  const section = author.slice(heading + 1);
  assert.equal(section.some((line) => line.startsWith('## ')), false, 'the prefixes are the last section');
  assert.match(section.join('\n'), /claude/i);
  assert.match(section.join('\n'), /codex/i);
});

test('the list of problem codes is that of the state script', () => {
  const source = ['state.cjs', 'state-checks.cjs'].map((file) => read(`scripts/lib/${file}`)).join('\n');
  const literals = new Set([...source.matchAll(/'([a-z]+(?:-[a-z]+)*)'/g)].map((match) => match[1]));
  for (const code of CODES) assert.ok(literals.has(code), `the script has no code "${code}"`);

  const reported = [
    ...source.matchAll(/(?:report|fault)\('([a-z-]+)'/g),
    ...source.matchAll(/code: '([a-z-]+)'/g),
  ].map((match) => match[1]);
  for (const code of reported) assert.ok(CODES.includes(code), `"${code}" is not in the list`);
});

test('every problem code of the state script appears in author.md or reviewer.md', () => {
  const text = read('author.md') + read('reviewer.md');
  for (const code of CODES) assert.ok(text.includes(`\`${code}\``), `"${code}" is not explained`);
});

test('the fixed markers appear exactly as in the spec', () => {
  assert.ok(lines('reviewer.md').includes('<!-- recheck -->'));
  assert.ok(lines('author.md').includes('<!-- author-response -->'));
  assert.equal(OPT_OUT_LINE, 'External review: off for this change. <!-- external-review: off -->');
  assert.ok(lines('author.md').includes(OPT_OUT_LINE));
  assert.ok(read('author.md').includes('`**Sources:**`'));
});

test('reviewer.md passes the fingerprint of the command to the state script', () => {
  const text = read('reviewer.md');
  for (const part of ['skill=<fingerprint>', '--skill=', '`skill-mismatch`']) {
    assert.ok(text.includes(part), `reviewer.md does not mention ${part}`);
  }
});
