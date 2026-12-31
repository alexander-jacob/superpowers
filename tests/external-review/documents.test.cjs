'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { makeRepo, reviewText } = require('./helpers/repo.cjs');
const {
  reviewPath, listReviews, readAt, specOfPlan, sourcesOfSpec, OPT_OUT_LINE, hasOptOut, plansOfSpec, purposeOf, duplicatedMetadata,
} = require('../../skills/external-review/scripts/lib/documents.cjs');

const SPEC = 'docs/superpowers/specs/2026-12-22-foo-design.md';
const PLAN = 'docs/superpowers/plans/2026-12-23-foo.md';
const SPEC_LINK = '**Spec:** [x](../specs/2026-12-22-foo-design.md)';
// The same from any folder: a path from the top.
const SPEC_QUOTED = `**Spec:** \`${SPEC}\``;

const review = (round, extra = {}) =>
  reviewText({ phase: 'spec', round, commit: 'abc1234', verdict: 'approved', ...extra });

// A repository with one committed, answered spec review.
function answeredReview() {
  const repo = makeRepo();
  const file = reviewPath('spec', SPEC, 1);
  repo.write(file, review(1, { response: true }));
  repo.commit('review');
  return { repo, file };
}

test('review paths', () => {
  assert.equal(reviewPath('spec', SPEC, 2), 'docs/superpowers/specs/2026-12-22-foo-design/review-2.md');
  assert.equal(reviewPath('plan', PLAN, 1), 'docs/superpowers/plans/2026-12-23-foo/plan-review-1.md');
  assert.equal(reviewPath('implementation', PLAN, 1), 'docs/superpowers/plans/2026-12-23-foo/implementation-review-1.md');
  assert.equal(reviewPath('spec', 'design.md', 1), 'design/review-1.md');
});

test('spec of a plan, link form', () => {
  assert.equal(specOfPlan(`# Plan\n\n${SPEC_LINK}\n`, PLAN), SPEC);
});

test('spec of a plan, plain and backtick form', () => {
  const spec = 'docs/superpowers/specs/a-design.md';
  assert.equal(specOfPlan(`**Spec:** ${spec}\n`, PLAN), spec);
  assert.equal(specOfPlan(`**Spec:** \`${spec}\`\r\n`, PLAN), spec);
});

test('plan dated differently from its spec', () => {
  const repo = makeRepo();
  repo.write(SPEC, '# Spec\n');
  repo.write(PLAN, `# Plan\n\n${SPEC_LINK}\n`);
  repo.commit('documents');
  assert.deepEqual(plansOfSpec(repo.dir, SPEC), [PLAN]);
});

test('no Spec line', () => {
  assert.equal(specOfPlan('# Plan\n\nThe **Spec:** is elsewhere.\n', PLAN), null);
});

test('sources', () => {
  const text = '# Spec\n\n**Sources:** [a](../../prompts/a.md), [`b`](notes/b.md#L3)\n';
  assert.deepEqual(sourcesOfSpec(text, SPEC),
    ['docs/prompts/a.md', 'docs/superpowers/specs/notes/b.md']);
});

// What a link gives on the Sources line and on the Spec line.
const LINKS = [
  ["[brief](brief.md 'Notes')", 'brief.md'],
  ['[brief](brief.md "Notes")', 'brief.md'],
  ['[brief](brief.md (Notes))', 'brief.md'],
  ["[brief](brief.md 'it\\'s')", 'brief.md'],
  ["[brief]( brief.md  'Notes' )", 'brief.md'],
  ['[brief](brief(v2).md)', 'brief(v2).md'],
  ['[brief](a(b(c)).md#L3 "Notes")', 'a(b(c)).md'],
  [String.raw`[brief](brief\(v2.md)`, 'brief(v2.md'],
  ["[brief](<my brief(v2.md> 'Notes')", 'my brief(v2.md'],
  ['[the [short] brief](brief.md)', 'brief.md'],
  ['[brief [part [1]]](brief.md)', 'brief.md'],
  ['[`a]` and \\[](brief.md)', 'brief.md'],
  ['[![icon](icon.png)](brief.md)', 'brief.md'],
  ["[brief](brief.md '[x](y.md)')", 'brief.md'],
];

test('link titles and parentheses in a target', () => {
  for (const [link, file] of LINKS) {
    const wanted = `docs/superpowers/specs/${file}`;
    assert.deepEqual(sourcesOfSpec(`**Sources:** ${link}, [b](b.md)\n`, SPEC),
      [wanted, 'docs/superpowers/specs/b.md'], link);
    assert.equal(specOfPlan(`**Spec:** ${link}\n`, 'docs/superpowers/specs/plan.md'), wanted, link);
  }
});

test('a link that cannot be read stands for itself, never for another file', () => {
  for (const link of ['[`a.md`](brief(v2.md)', "[`a.md`](brief.md 'Notes)", '[`a.md`](my brief.md)', '[`a.md`](<brief.md)']) {
    assert.deepEqual(sourcesOfSpec(`**Sources:** [b](b.md), ${link}\n`, SPEC),
      ['docs/superpowers/specs/b.md', link], link);
    assert.equal(specOfPlan(`**Spec:** ${link}\n`, PLAN), link);
  }
});

test('brackets on the Sources line that belong to no readable link are reported', () => {
  const b = 'docs/superpowers/specs/b.md';
  for (const [rest, wanted] of [
    ['[brief][req]', ['[brief][req]']],
    ['[brief][]', ['[brief][]']],
    ['[brief]', ['[brief]']],
    ['[brief] (brief.md)', ['[brief] (brief.md)']],
    ['[b](b.md), [brief][req] and [c][req]', [b, '[brief][req] and [c][req]']],
    ['[brief][req], [b](b.md)', [b, '[brief][req], [b](b.md)']],
    ['[brief, [b](b.md)', [b, '[brief, [b](b.md)']],
    ['brief](brief.md)', ['](brief.md)']],
    ['[see [b](b.md)](brief.md)', [b, '[see [b](b.md)](brief.md)']],
    ['`[brief](brief.md)`', ['`[brief](brief.md)`']],
    ['[it`s](a.md), [it`s](b.md)', ['[it`s](a.md), [it`s](b.md)']],
  ]) assert.deepEqual(sourcesOfSpec(`**Sources:** ${rest}\n`, SPEC), wanted, rest);
});

test('text and backticks without a link on the Sources line are no sources', () => {
  for (const rest of ['the call with Alex', 'brief.md', '`brief.md`', '`app/[id]/page.md`', String.raw`\[none\]`]) {
    assert.deepEqual(sourcesOfSpec(`**Sources:** ${rest}\n`, SPEC), [], rest);
    assert.deepEqual(sourcesOfSpec(`**Sources:** ${rest}; [b](b.md) and ${rest}\n`, SPEC),
      ['docs/superpowers/specs/b.md'], rest);
  }
});

test('brackets on the Spec line that belong to no link change nothing', () => {
  for (const [rest, wanted] of [
    ['docs/[a]/x.md', 'docs/[a]/x.md'],
    ['`docs/[a]/x.md`', 'docs/[a]/x.md'],
    ['[draft] `docs/x.md`', 'docs/x.md'],
    ['[draft] [x](../specs/x.md)', 'docs/superpowers/specs/x.md'],
    ['[spec][req]', '[spec][req]'],
  ]) assert.equal(specOfPlan(`**Spec:** ${rest}\n`, PLAN), wanted, rest);
});

test('links that name no file are no sources', () => {
  assert.deepEqual(sourcesOfSpec("**Sources:** [a](https://x.org/a_(b) 'c'), [b](#c), [c]()\n", SPEC), []);
});

test('no Sources line', () => {
  assert.deepEqual(sourcesOfSpec('# Spec\n\n[a](a.md)\n', SPEC), []);
});

test('opt-out line', () => {
  assert.equal(OPT_OUT_LINE, 'External review: off for this change. <!-- external-review: off -->');
  assert.equal(hasOptOut(`# Spec\n\n${OPT_OUT_LINE}\n`), true);
  assert.equal(hasOptOut(`# Spec\n\n   ${OPT_OUT_LINE}\n`), true);
  assert.equal(hasOptOut('# Spec\n'), false);
});

test('opt-out marker only quoted', () => {
  assert.equal(hasOptOut('Write `<!-- external-review: off -->` to opt out.\n'), false);
  assert.equal(hasOptOut(`\`\`\`\n${OPT_OUT_LINE}\n\`\`\`\n`), false);
  assert.equal(hasOptOut(`\`\`\`\`\n\`\`\`\n${OPT_OUT_LINE}\n\`\`\`\n\`\`\`\`\n`), false);
});

test('opt-out line in an indented code block', () => {
  for (const indent of ['    ', '     ', '\t', ' \t']) {
    assert.equal(hasOptOut(`# Spec\n\nExample:\n\n${indent}${OPT_OUT_LINE}\n`), false, JSON.stringify(indent));
  }
  assert.equal(hasOptOut(`# Spec\n\nExample:\n\n   ${OPT_OUT_LINE}  \n`), true);
});

test('the design of this feature does not opt out', () => {
  const design = path.join(__dirname,
    '../../review/docs/superpowers/specs/2026-12-22-external-review-design.md');
  const text = fs.readFileSync(design, 'utf8');
  assert.match(text, /external-review: off/);
  assert.equal(hasOptOut(text), false);
});

test('plans of a spec', () => {
  const repo = makeRepo();
  const second = 'docs/superpowers/plans/2026-12-22-foo-second.md';
  repo.write(PLAN, `${SPEC_LINK}\n`);
  repo.write(second, `**Spec:** \`${SPEC}\`\n`);
  repo.write('docs/superpowers/plans/2026-12-23-bar.md', '**Spec:** [y](../specs/bar-design.md)\n');
  repo.write(reviewPath('plan', PLAN, 1), `${SPEC_QUOTED}\n`);
  repo.commit('documents');
  repo.write('docs/superpowers/plans/uncommitted.md', `${SPEC_LINK}\n`);
  assert.deepEqual(plansOfSpec(repo.dir, SPEC), [second, PLAN]);
});

test('a review is no plan, and a plan may be called like one', () => {
  const repo = makeRepo();
  const ofPlan = reviewPath('plan', PLAN, 1);
  const calledLikeOne = 'docs/superpowers/plans/review-1.md';
  for (const file of [ofPlan, calledLikeOne]) assert.equal(specOfPlan(`${SPEC_QUOTED}\n`, file), SPEC);
  repo.write(PLAN, `${SPEC_LINK}\n`);
  repo.write(ofPlan, `${SPEC_QUOTED}\n`);
  repo.write(calledLikeOne, `${SPEC_QUOTED}\n`);
  repo.commit('documents');
  assert.deepEqual(plansOfSpec(repo.dir, SPEC), [PLAN, calledLikeOne]);
});

test('a document review that quotes a Spec line is no plan, a plan of that name is', () => {
  const r = makeRepo();
  r.write('drafts/issue.md', '# Issue\n');
  r.write('drafts/issue/document-review-1.md', '**Spec:** [issue](../issue.md)\n');
  r.write('plans/document-review-1.md', '**Spec:** [issue](../drafts/issue.md)\n');
  r.commit('all');
  assert.deepEqual(plansOfSpec(r.dir, 'drafts/issue.md'), ['plans/document-review-1.md']);
});
test('the rounds of a document are listed by their own name', () => {
  const r = makeRepo();
  r.write('issue.md', '# Issue\n');
  r.write('issue/document-review-1.md', 'x\n');
  r.write('issue/review-1.md', 'x\n');
  r.commit('all');
  assert.deepEqual(listReviews(r.dir, 'document', 'issue.md').map((v) => v.path), ['issue/document-review-1.md']);
  assert.deepEqual(listReviews(r.dir, 'spec', 'issue.md').map((v) => v.path), ['issue/review-1.md']);
});
test('the path of a document review', () => {
  assert.equal(reviewPath('document', 'drafts/issue.md', 2), 'drafts/issue/document-review-2.md');
});

test('plans of a spec, none', () => {
  const repo = makeRepo();
  assert.deepEqual(plansOfSpec(repo.dir, SPEC), []);
});

test('plans of a spec, non-ASCII name', () => {
  const repo = makeRepo();
  const plan = 'docs/superpowers/plans/über.md';
  const text = `# Über\n\n${SPEC_LINK}\n`;
  repo.write(plan, text);
  repo.commit('plan');
  assert.deepEqual(plansOfSpec(repo.dir, SPEC), [plan]);
  assert.equal(readAt(repo.dir, 'HEAD', plan), text);
});

test('readAt reads a commit or the working tree, and null for a missing file', () => {
  const repo = makeRepo();
  repo.write('docs/a.md', 'old');
  repo.commit('a');
  repo.write('docs/a.md', 'new\n\n');
  assert.equal(readAt(repo.dir, 'HEAD', 'docs/a.md'), 'old');
  assert.equal(readAt(repo.dir, null, 'docs/a.md'), 'new\n\n');
  assert.equal(readAt(repo.dir, 'HEAD', 'docs/b.md'), null);
  assert.equal(readAt(repo.dir, null, 'docs/b.md'), null);
  assert.equal(readAt(repo.dir, 'HEAD', 'docs'), null);
  assert.equal(readAt(repo.dir, null, 'docs'), null);
});

test('listReviews', () => {
  const repo = makeRepo();
  for (const round of [1, 2]) repo.write(reviewPath('spec', SPEC, round), review(round, { response: true }));
  repo.commit('reviews');
  repo.write(reviewPath('spec', SPEC, 3), review(3));
  const entry = (round, committed) => ({
    round,
    path: reviewPath('spec', SPEC, round),
    inHead: committed,
    answeredInHead: committed,
    dirty: !committed,
  });
  assert.deepEqual(listReviews(repo.dir, 'spec', SPEC), [entry(1, true), entry(2, true), entry(3, false)]);
});

test('listReviews sorts rounds as numbers and finds a file deleted from the working tree', () => {
  const repo = makeRepo();
  for (const round of [10, 2]) repo.write(reviewPath('spec', SPEC, round), review(round));
  repo.commit('reviews');
  fs.rmSync(path.join(repo.dir, reviewPath('spec', SPEC, 2)));
  assert.deepEqual(listReviews(repo.dir, 'spec', SPEC).map((r) => [r.round, r.inHead, r.dirty]),
    [[2, true, true], [10, true, false]]);
});

test('listReviews without the folder of the document', () => {
  const repo = makeRepo();
  assert.deepEqual(listReviews(repo.dir, 'spec', SPEC), []);
});

test('listReviews, staged edit taken back', () => {
  const { repo, file } = answeredReview();
  repo.write(file, `${review(1, { response: true })}more\n`);
  repo.git('add', '--', file);
  repo.write(file, review(1, { response: true }));
  assert.equal(listReviews(repo.dir, 'spec', SPEC)[0].dirty, true);
});

test('listReviews, unstaged edit', () => {
  const { repo, file } = answeredReview();
  repo.write(file, `${review(1, { response: true })}more\n`);
  assert.equal(listReviews(repo.dir, 'spec', SPEC)[0].dirty, true);
});

test('listReviews, quoted marker', () => {
  const repo = makeRepo();
  repo.write(reviewPath('spec', SPEC, 1), `${review(1)}\n\`\`\`\n<!-- author-response -->\n\`\`\`\n`);
  repo.commit('review');
  assert.equal(listReviews(repo.dir, 'spec', SPEC)[0].answeredInHead, false);
});

test('listReviews, response after a closed example', () => {
  const repo = makeRepo();
  repo.write(reviewPath('spec', SPEC, 1),
    `${review(1)}\n\`\`\`\`\n\`\`\`\nexample\n\`\`\`\n\`\`\`\`\n\n<!-- author-response -->\nDone.\n`);
  repo.commit('review');
  assert.equal(listReviews(repo.dir, 'spec', SPEC)[0].answeredInHead, true);
});

test('listReviews ignores other phases', () => {
  const repo = makeRepo();
  repo.write(reviewPath('plan', PLAN, 1), review(1));
  repo.commit('review');
  assert.deepEqual(listReviews(repo.dir, 'implementation', PLAN), []);
  assert.deepEqual(listReviews(repo.dir, 'spec', PLAN), []);
  assert.equal(listReviews(repo.dir, 'plan', PLAN).length, 1);
});

const rounds = (repo, phase, document) => listReviews(repo.dir, phase, document).map((r) => r.round);

test("a plan's folder holds the rounds of both phases", () => {
  const repo = makeRepo();
  for (const round of [1, 2]) repo.write(reviewPath('plan', PLAN, round), review(round));
  repo.write(reviewPath('implementation', PLAN, 1), review(1));
  repo.commit('reviews');
  assert.deepEqual(rounds(repo, 'plan', PLAN), [1, 2]);
  assert.deepEqual(rounds(repo, 'implementation', PLAN), [1]);
});

test('a file under an old name is no round', () => {
  const repo = makeRepo();
  repo.write('docs/superpowers/specs/2026-12-22-foo-design.review-1.md', review(1));
  repo.commit('old name');
  assert.deepEqual(rounds(repo, 'spec', SPEC), []);
});

test('only whole names in the folder are rounds', () => {
  const repo = makeRepo();
  const folder = 'docs/superpowers/specs/2026-12-22-foo-design';
  for (const name of ['notes.md', 'review-1.md.bak', 'review-01.md', 'plan-review-1.md', 'review-2.md/inside.txt']) {
    repo.write(`${folder}/${name}`, review(1));
  }
  repo.commit('other things');
  assert.deepEqual(rounds(repo, 'spec', SPEC), []);
});

test('a document in the top folder', () => {
  const repo = makeRepo();
  repo.write('design/review-1.md', review(1));
  repo.commit('review');
  repo.write('design/review-2.md', review(2));
  assert.deepEqual(listReviews(repo.dir, 'spec', 'design.md').map((r) => [r.round, r.path, r.inHead]),
    [[1, 'design/review-1.md', true], [2, 'design/review-2.md', false]]);
});

test('a path with a space', () => {
  const repo = makeRepo();
  const spec = 'docs/my specs/a-design.md';
  const file = reviewPath('spec', spec, 1);
  assert.equal(file, 'docs/my specs/a-design/review-1.md');
  repo.write(file, review(1));
  repo.commit('review');
  assert.deepEqual(listReviews(repo.dir, 'spec', spec),
    [{ round: 1, path: file, inHead: true, answeredInHead: false, dirty: false }]);
  assert.equal(readAt(repo.dir, 'HEAD', file), review(1));
});

test('a name with pattern characters is taken literally', () => {
  const repo = makeRepo();
  const spec = 'docs/[a]-design.md';
  repo.write(reviewPath('spec', spec, 1), review(1));
  repo.write('docs/a-design/review-1.md', review(1));
  repo.commit('reviews');
  repo.write('docs/a-design/review-1.md', 'changed\n');
  assert.equal(listReviews(repo.dir, 'spec', spec)[0].dirty, false);
});

const fenced = (line) => `\`\`\`markdown\n${line}\n\`\`\`\n`;

test('a Spec line only inside a fence gives null', () => {
  assert.equal(specOfPlan(`# Plan\n\n${fenced(SPEC_LINK)}`, PLAN), null);
});

test('a fenced Spec example before the header line', () => {
  const text = `${fenced('**Spec:** docs/example-design.md')}\n${SPEC_LINK}\n`;
  assert.equal(specOfPlan(text, PLAN), SPEC);
});

test('a Sources line only inside a fence gives no sources', () => {
  assert.deepEqual(sourcesOfSpec(`# Spec\n\n${fenced('**Sources:** [a](a.md)')}`, SPEC), []);
});

test('a fenced Sources example before the real line', () => {
  const text = `${fenced('**Sources:** [a](a.md)')}\n**Sources:** [b](b.md)\n`;
  assert.deepEqual(sourcesOfSpec(text, SPEC), ['docs/superpowers/specs/b.md']);
});

test('plans of a spec ignores a file that only quotes the line in a fence', () => {
  const repo = makeRepo();
  repo.write('docs/notes.md', `# Notes\n\n${fenced(`**Spec:** ${SPEC}`)}`);
  repo.commit('notes');
  assert.deepEqual(plansOfSpec(repo.dir, SPEC), []);
});

const COMMENT = '<!-- external-review\n**Purpose:** A maintainer can reproduce the crash.\n**Sources:** [log](../notes/crash.md)\n-->\n';
test('purpose and sources are read inside a comment', () => {
  assert.equal(purposeOf(`# Issue\n\n${COMMENT}`), 'A maintainer can reproduce the crash.');
  assert.deepEqual(sourcesOfSpec(`# Issue\n\n${COMMENT}`, 'drafts/issue.md'), ['notes/crash.md']);
});
test('a purpose that is empty or only in a code block is none', () => {
  assert.equal(purposeOf('**Purpose:**   \n'), null);
  assert.equal(purposeOf('```\n**Purpose:** x\n```\n'), null);
  assert.equal(purposeOf('# Issue\n'), null);
});
test('the first purpose line counts', () => {
  assert.equal(purposeOf('**Purpose:** one\n**Purpose:** two\n'), 'one');
});
test('lines of one kind that stand twice are named', () => {
  assert.deepEqual(duplicatedMetadata(`**Sources:** [a](a.md)\n${COMMENT}`), ['**Sources:**']);
  assert.deepEqual(duplicatedMetadata(`**Purpose:** x\n**Sources:** [a](a.md)\n${COMMENT}`), ['**Purpose:**', '**Sources:**']);
  assert.deepEqual(duplicatedMetadata(`${COMMENT}\n\`\`\`\n**Purpose:** quoted\n\`\`\`\n`), []);
});
