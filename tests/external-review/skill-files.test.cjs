'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const skill = path.join(__dirname, '../../skills/external-review');
const { OPT_OUT_LINE } = require(path.join(skill, 'scripts/lib/documents.cjs'));
const { FEATURE_PHASES } = require(path.join(skill, 'scripts/lib/request.cjs'));

const read = (file) => fs.readFileSync(path.join(skill, file), 'utf8');
const lines = (file) => read(file).split('\n');

const PREFIXES_HEADING = '## Command prefixes';
const CODES = [
  'config-invalid', 'review-invalid', 'review-stale', 'uncommitted-inputs', 'unrecorded-change',
  'cap-reached', 'upheld', 'artifact-missing', 'not-head', 'commit-missing', 'inputs-missing',
  'uncommitted-artifact', 'wrong-phase', 'author-turn', 'approval-invalid', 'approval-unverifiable',
  'earlier-review-dirty', 'range-empty', 'base-unrelated', 'base-changed',
  'skill-mismatch', 'run-in-progress', 'purpose-missing', 'metadata-duplicate',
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
  const source = ['request.cjs', 'state.cjs', 'state-checks.cjs'].map((file) => read(`scripts/lib/${file}`)).join('\n');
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
  for (const code of CODES) {
    assert.ok(text.includes(`\`${code}\``), `"${code}" is not explained`);
  }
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

test('reviewer.md is read again for every command, before anything else', () => {
  const [opening, rest] = read('reviewer.md').split(/^## 1\./m);
  assert.match(opening, /\bagain\b/);
  assert.match(opening, /every\s+command/);
  const [beforeCall] = rest.split('scripts/state.cjs');
  assert.match(beforeCall, /Once\s+you\s+have\s+read\s+this\s+file[^.]*run\s+the\s+state\s+script[^.]*before\s+you\s+read\s+anything\s+else/);
});

test('reviewer.md quotes an error of the script and leaves its cause open', () => {
  const row = lines('reviewer.md').find((line) => /^\|.*exit code 2/.test(line));
  assert.ok(row, 'reviewer.md has no row for exit code 2');
  assert.match(row, /word for word/);
  assert.ok(row.includes('`state.cjs:`'));
  assert.doesNotMatch(row, /author has to settle/i);
});

test('reviewer.md passes on the output of a script that could not be started', () => {
  const row = lines('reviewer.md').find((line) => /^\|.*could not be started/.test(line));
  assert.ok(row, 'reviewer.md has no row for a script that could not be started');
  assert.match(row, /no JSON/);
  assert.match(row, /word for word/);
});

// The text of the section of author.md whose heading starts with `## <number>.`
function authorSection(number) {
  const all = lines('author.md');
  const start = all.findIndex((line) => line.startsWith(`## ${number}. `));
  assert.notEqual(start, -1, `author.md has no section ${number}`);
  const end = all.findIndex((line, index) => index > start && line.startsWith('## '));
  return all.slice(start, end === -1 ? undefined : end).join('\n');
}

test('author.md prints the fingerprint and handles its refusal', () => {
  const [, block] = /^```\n([\s\S]*?)^```$/m.exec(authorSection(4)) ?? [];
  assert.ok(block, 'section 4 has no block to print');
  assert.match(block, /^ {4}<prefix>superpowers:external-review review spec \S+ \S+ skill=<fingerprint>$/m);
  for (const form of ['review plan <plan> <commit>', 'review implementation <plan> <base>..<head>']) {
    assert.ok(authorSection(4).includes(`\`${form} skill=<fingerprint>\``), `section 4 has no complete "${form}"`);
  }
  assert.ok(authorSection(1).includes('`skill.fingerprint`'), 'section 1 does not name `skill.fingerprint`');
  assert.ok(authorSection(4).includes('`skill.fingerprint`'), 'section 4 does not name `skill.fingerprint`');
  assert.ok(authorSection(12).includes('`skill-mismatch`'), 'section 12 does not handle `skill-mismatch`');
});

test('author.md asks for a new reviewer session after a refresh', () => {
  const [, block] = /^```\n([\s\S]*?)^```$/m.exec(authorSection(4)) ?? [];
  assert.ok(block, 'section 4 has no block to print');
  assert.ok(block.includes(
    'I recommend a new reviewer session for each round.\n'
    + "If you refreshed the reviewer's copy, run this in a new reviewer session.\n"));
  assert.match(authorSection(12), /new\s+reviewer\s+session/);
});

test('author.md handles a refusal without its line and an error without a code', () => {
  const section = authorSection(12);
  assert.match(section, /ask\s+for\s+the\s+line/);
  const rows = section.split('\n').filter((line) => line.startsWith('| an'));
  for (const part of ['part of the request', '`the skill folder cannot be read:`', '`state.cjs: spawnSync git ENOENT`']) {
    assert.equal(rows.filter((row) => row.split(' | ')[0].includes(part)).length, 1, `one row for ${part}`);
  }
});

test('author.md and reviewer.md call the scripts with options they have', () => {
  const optionsOf = (script) => {
    const [, block] = /\n {4}options: \{\n([\s\S]*?)\n {4}\},\n/.exec(read(`scripts/${script}`)) ?? [];
    assert.ok(block, `${script} has no options block`);
    const names = [...block.matchAll(/^ +'?([a-z-]+)'?: \{/gm)].map((match) => `--${match[1]}`);
    const shorts = [...block.matchAll(/short: '(\w)'/g)].map((match) => `-${match[1]}`);
    return [...names, ...shorts];
  };
  for (const file of ['author.md', 'reviewer.md']) {
    // A call that goes on in the next line ends with "\".
    const calls = [...read(file).replace(/\\\n/g, ' ').matchAll(/^.*scripts\/(state|check-review|run-reviewer)\.cjs.*$/gm)];
    assert.ok(calls.length > 0, `${file} calls no script`);
    for (const [line, name] of calls) {
      const known = optionsOf(`${name}.cjs`);
      const used = [...line.matchAll(/(?<=\s)--?[a-zA-Z][a-z-]*/g)].map((match) => match[0]);
      for (const option of used) {
        assert.ok(known.includes(option), `${file}: ${name}.cjs has no option ${option}`);
      }
    }
  }
});

test('author.md runs the harness only in an auto phase and never deletes or unstages', () => {
  const text = read('author.md').replace(/\s+/g, ' ');
  assert.match(text, /scripts\/run-reviewer\.cjs --cli <your CLI>/);
  assert.match(text, /Never do the round yourself/);
  assert.match(text, /give the review to a subagent/);
  assert.match(text, /Never start the other CLI, except through the harness in an `auto` phase\./);
  assert.match(text, /does not delete, revert, reset, unstage, switch or amend/);
  assert.match(text, /hands? the loop over/);
  for (const word of ['not-started', 'start-failed', 'timed-out', 'harness-ended', 'no-round-due', 'run-in-progress']) {
    assert.ok(text.includes(`\`${word}\``), `"${word}" is not explained`);
  }
});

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

test('author.md gives each prefix its own way to wait: `$` the background command, `/` the wait inside the turn', () => {
  const section = authorSection(13).replace(/\s+/g, ' ');
  assert.ok(section.includes(
    'How you go on depends on the prefix of your reviewer in the last section. With `$`, steps 2 to 4 follow. ' +
    'With `/`, "When your reviewer\'s prefix is `/`" below takes their place.'), 'the sentence that sends each prefix its way');

  const background = section.indexOf('Run the harness as a background command');
  const second = section.indexOf('**When your reviewer\'s prefix is `/`,** nothing tells you later that a command has ended, ' +
    'so you wait for the harness inside your turn. In place of steps 2 to 4:');
  const inTurn = section.indexOf('Run the harness as one command that you wait for inside your turn, and ask to run it outside the sandbox');
  const refused = section.indexOf('**When that request does not go through,**');
  assert.ok(background !== -1 && second !== -1 && inTurn !== -1 && refused !== -1, 'one of the four places is missing');
  assert.ok(background < second, 'the background command belongs to the steps before the block for `/`');
  assert.ok(second < inTurn && inTurn < refused, 'the wait inside the turn belongs to the block for `/`');

  assert.ok(section.includes(
    '**The last row has one exception,** for an author whose reviewer\'s prefix is `/`, and only for output that holds ' +
    '`the lock could not be written`'), 'the exception is for `/`');
  assert.ok(section.includes('With the prefix `$` the row holds as it stands, also for this output'), '`$` has no exception');
});

test('author.md lets nothing of a later phase go on after a rejected request', () => {
  const section = authorSection(13).replace(/\s+/g, ' ');
  assert.match(section, /\*\*It was rejected:\*\* say that the request was refused, with what your CLI answered\./);
  assert.match(section, /The answer may tell you to go on with other work\. Nothing after this review is other work: /);
  assert.match(section, /write no plan and no code, commit nothing and start no later phase until the review has run or the state script reports that this phase needs none\./);
});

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

test('a document grant covers later rounds of the same request', () => {
  const row = lines('author.md').find(line => line.includes("'document:<documents.document>'"));
  assert.match(row, /all rounds, fixes and retries/);
  assert.match(row, /until the document is approved or the request ends/);
  const guide = read('../../review/docs/install.md').split('## A single document')[1].split('## Automatic mode')[0];
  assert.match(guide, /all rounds, fixes and retries/);
  assert.match(guide, /A new request for the same file needs a fresh grant/);
});

test('way 4 checks the refused review path as well as the grant scope', () => {
  const section = authorSection(13).replace(/\s+/g, ' ');
  const rule = section.split('**For way 4, revoke first.**')[1]?.split('**Wait for their choice')[0];
  assert.ok(rule);
  assert.match(rule, /same repository and the same feature or standalone document request/);
  assert.match(rule, /match `documents\.spec` and, for plan and implementation, `documents\.plan` too/);
  assert.match(rule, /For a standalone document, match `documents\.document`/);
  assert.match(rule, /Otherwise say what changed and stay stopped/);
});

test('author.md keeps the first three ways on after a rejected request, and the third is theirs to say', () => {
  const section = authorSection(13).replace(/\s+/g, ' ');
  assert.doesNotMatch(section, /has said how to go on/);
  assert.doesNotMatch(section, /is neither way/);
  assert.match(section, /Offer your human partner these ways on: 1\. They allow this review in their own words\. 2\. They change the mode of the phase in the config file, which only they do\. 3\. They tell you to go on without the review\. That switches external review off for this whole change, not for this phase alone, and you record it in the spec\. For a document, section 15\./);
  assert.match(section, /Name them in this order and recommend none: which one it is, is theirs to say\. After the first or the second, run the state script and go by what it reports: when the round is still due, ask for the same run again\./);
  assert.match(section, /Never write the line before they have said so, and never because a refusal told you to go on\./);
  assert.match(section, /"Go on" alone names none of the ways: ask which one they mean\./);
});

test('author.md records "go on without it" in the spec before anything else goes on', () => {
  const text = read('author.md');
  const start = text.indexOf('**When they tell you to go on without the review**');
  const end = text.indexOf('**The message that ends your turn,**');
  assert.ok(start !== -1 && start < end, 'the paragraph stands before "The message that ends your turn"');
  assert.ok(start > text.indexOf('## 13. Mode `auto`'), 'the paragraph is in section 13');
  const block = text.slice(start, end);
  const flat = block.replace(/\s+/g, ' ');
  assert.match(flat, /record their word before anything else\. Without the record nothing is off: the config still asks for the review, and the state script reports it as due in every later phase\./);

  // The line is the one the state script looks for, and it stands in a code block of its own.
  const fenced = block.split('\n').map((line) => line.trim());
  const at = fenced.indexOf(OPT_OUT_LINE);
  assert.ok(at !== -1, 'the opt-out line is in the paragraph');
  assert.equal(fenced[at - 1], '```');
  assert.equal(fenced[at + 1], '```');

  assert.match(flat, /In this order, and stop at the first step that does not come out as it says:/);
  const steps = [
    /1\. Run the state script, before you change anything\. `problems` that is not empty comes first \(section 12\)\. Go on only when it still reports the review that was refused as due: the same `phase` and `round`, the same `documents\.spec`, and `turn` is `"reviewer"`\. Otherwise say what is different and ask again\./,
    /2\. Run `git status --porcelain -- <spec>` for the spec that `documents\.spec` names\. It must print nothing\. A change that is there, staged or not, would go into your commit: show what the command printed and ask what is to happen with it\./,
    /3\. Put the line below into that spec, as its last line after an empty one, whole, not in backticks and not in a code block:/,
    /4\. Commit the spec by path, with nothing else in the commit\. `git show HEAD` then shows the empty line and this line added to the spec, and nothing else\./,
    /When the commit does not go through, say that the line stands in the spec and is not committed, with what Git or your CLI answered\. Leave the line where it is, and write no plan and no code: nothing is off before the line is committed\./,
    /5\. Run the state script\. Only when `documents\.optOut` is `true` and `documents\.optOutUncommitted` is `false`, say "External review is off for this change\." and carry on\./,
  ];
  let last = -1;
  for (const step of steps) {
    const found = flat.search(step);
    assert.ok(found > last, `missing or out of order: ${step}`);
    last = found;
  }
});

test('author.md does not carry on from an opt-out line that is not committed', () => {
  const rows = authorSection(1).split('\n').filter((line) => line.startsWith('| `'));
  const at = rows.findIndex((row) => row.startsWith('| `documents.optOutUncommitted` is `true` |'));
  assert.ok(at !== -1, 'the row is in the table of section 1');
  assert.ok(rows[at + 1].startsWith('| `documents.optOut` is `true` |'), 'it stands directly before the row for the opt-out');
  assert.match(rows[at], /\| The line that switches the review off is in the spec but not in the spec's last commit, so the review is off in this folder alone\. Stop and say that\. Your human partner commits the spec with the line, or takes the line out: what they have written or staged in the spec since is theirs to judge, so you do neither on your own\. Run the state script again when they say it is done\. \|$/);
});

test('a live auto-advance request gets both waits before drafting with review disabled or opted out', () => {
  assert.match(read('SKILL.md').replace(/\s+/g, ' '), /even when review is off.*steps 2 and 5/i);
  const section = authorSection(1);
  const rows = section.split('\n');
  for (const [condition, reason] of [
    ['`config.enabled` is `false`', 'External review is disabled for this project.'],
    ['`documents.optOut` is `true`', 'External review is off for this change.'],
  ]) {
    const row = rows.find(line => line.startsWith(`| ${condition} |`));
    assert.ok(row?.includes(reason), condition);
    assert.match(row, /on an auto-advance request.*steps 2 and 5/i);
  }
  assert.match(section.replace(/\s+/g, ' '), /before drafting.*disabled.*opted out.*steps 2 and 5/i);
});

test('author.md has the state script and the stop for a running review before the question about a small change', () => {
  const section = authorSection(3).replace(/\s+/g, ' ');
  const steps = [
    'the state script comes first: before you write the short design',
    'If `problems` holds `run-in-progress`, either time, report the run and end your turn',
    'ask exactly once:',
    '> External review is on for this project. Run it for this small change?',
  ];
  const places = steps.map((step) => section.indexOf(step));
  assert.ok(!places.includes(-1), `section 3 lacks: ${steps.filter((step, index) => places[index] === -1).join(' | ')}`);
  assert.deepEqual(places, [...places].sort((a, b) => a - b), 'the order of section 3');
});

test('author.md looks for a response before it takes a review it did not start, and appends no second one', () => {
  const section = authorSection(13).replace(/\s+/g, ' ');
  assert.match(section, /ask whether you are to take it, that and nothing else\./);
  assert.match(section, /after the yes and before your first edit run `check-review\.cjs` [^.]*\(section 6\), again when you ran it before the yes/);
  assert.match(section, /`valid` is not `true`:\*\* [^-]*show what the command printed, and end your turn\. Their yes to taking the review does not allow you to restore a missing file/);
  assert.match(section, /\*\*`answered` is `true`,\*\* [^-]*ask how the response is to be finished, [^.]*, and end your turn\./);
  assert.match(section, /Never append a second marker or a second table\./);
});

test('author.md asks whether a reviewer is running before it asks to remove a lock that cannot be read', () => {
  assert.match(authorSection(12), /a lock cannot be read, show it and ask them to confirm that no reviewer is running; if they are not sure, the lock stays\./);
});

test('author.md checks a response from the top folder, wherever the session is', () => {
  const calls = read('author.md').split('\n').filter((line) => line.startsWith('node <skill>/scripts/check-review.cjs'));
  assert.equal(calls.length, 2);
  for (const call of calls) assert.match(call, /check-review\.cjs <reviewFile> -C <top folder> --phase /);
  assert.match(read('author.md'), /`<top folder>` is the output of `git rev-parse --show-toplevel`/);
});

test('author.md has the line about an unchanged short design in the rule and in the message template', () => {
  const line = 'The review approved the design unchanged, so I went on to the plan.';
  assert.ok(authorSection(8).replace(/\s+/g, ' ').includes(`"${line}"`), 'section 8 does not give the line');
  assert.match(authorSection(13), /Committed as \w+\.\n +The review approved the design unchanged, so I went on to the plan\.\n +Plan committed at/);
});

test('only the last section of author.md names plugin commands, as the human partner\'s', () => {
  const command = /plugin (?:remove|add|install)/;
  assert.doesNotMatch(read('reviewer.md'), command);
  assert.doesNotMatch(read('SKILL.md'), command);
  const [before, prefixes] = read('author.md').split(`\n${PREFIXES_HEADING}\n`);
  assert.doesNotMatch(before, command);
  assert.match(prefixes, command);
  const words = prefixes.replace(/\s+/g, ' ');
  assert.match(words, /human partner/);
  assert.match(words, /never run/i);
});

test('reviewer.md compares a status that lists every file', () => {
  const text = read('reviewer.md');
  assert.equal(text.split('`git status --porcelain --untracked-files=all`').length - 1, 2);
  assert.doesNotMatch(text, /git status --porcelain`/);
});

test('author.md names the review files in the plan\'s folder', () => {
  const text = read('author.md');
  for (const name of ['`<plan>/plan-review-N.md`', '`<plan>/implementation-review-N.md`', '`<plan>/implementation-review-1.md`']) {
    assert.ok(text.includes(name), name);
  }
  assert.doesNotMatch(text, /<plan>\.(plan|implementation)-review/);
});

test('author.md names the error of a reviewer whose copy knows three phases', () => {
  const error = '`state.cjs: phase must be one of spec, plan, implementation`';
  assert.ok(read('author.md').includes(error), 'author.md does not name the error');
  assert.equal(error, `\`state.cjs: phase must be one of ${FEATURE_PHASES.join(', ')}\``);
});

test('author.md and reviewer.md have a row for each code of the document phase', () => {
  for (const file of ['author.md', 'reviewer.md']) {
    for (const code of ['purpose-missing', 'metadata-duplicate']) {
      assert.ok(lines(file).some((line) => line.startsWith(`| \`${code}\``)), `${file} has no row for ${code}`);
    }
  }
});

test('the texts name the command for a single document', () => {
  for (const file of ['author.md', 'reviewer.md']) assert.ok(read(file).includes('review document '), file);
  const [, description] = /^description: (.*)$/m.exec(read('SKILL.md')) ?? [];
  assert.ok(description, 'SKILL.md has no description');
  assert.ok(description.includes('review document'), 'the description does not name `review document`');
  assert.ok(description.includes('single document'), 'the description does not name a single document');
});

test('the section of author.md for a single document has no opt-out line', () => {
  const all = lines('author.md');
  const start = all.findIndex((line) => /^## \d+\. A Single Document$/.test(line));
  assert.notEqual(start, -1, 'author.md has no section "A Single Document"');
  const end = all.findIndex((line, index) => index > start && line.startsWith('## '));
  const section = all.slice(start, end === -1 ? undefined : end).join('\n');
  assert.ok(section.replace(/\s+/g, ' ').includes('This document is not reviewed.'));
  assert.ok(!section.includes('external-review: off'), 'the section has the opt-out line');
});

test('install.md explains the review of a single document', () => {
  const text = fs.readFileSync(path.join(__dirname, '../../review/docs/install.md'), 'utf8').replace(/\s+/g, ' ');
  for (const part of ['mode.document', 'maxCycles.document', 'review document', 'This document is not reviewed.']) {
    assert.ok(text.includes(part), `install.md does not name ${part}`);
  }
});

test('author.md starts the harness for a document and shows its purpose with the start line', () => {
  const section = authorSection(13).replace(/\s+/g, ' ');
  assert.ok(section.includes('run-reviewer.cjs --cli <your CLI> --phase document --document <file> --commit <commit>'));
  assert.ok(section.includes('"Spec", "Plan", "Implementation" or "Document"'));
  assert.ok(section.includes('<Spec|Plan|Implementation|Document> committed at'));
  assert.ok(section.includes('For a document, its purpose and its sources stand directly above the last line.'));
  assert.ok(section.includes('for a document its purpose and its sources, and the start line'));
});

test('Ubuntu sandbox instructions include diagnosis and rollback', () => {
  const all = lines('../../review/docs/install.md');
  const start = all.indexOf('## Automatic mode');
  assert.notEqual(start, -1, 'install.md has no heading "Automatic mode"');
  const end = all.findIndex((line, index) => index > start && line.startsWith('## '));
  const section = all.slice(start + 1, end === -1 ? undefined : end);
  const guide = section.join('\n');
  for (const part of ['bubblewrap', 'command -v bwrap', 'command -v socat',
    'cat /proc/sys/kernel/apparmor_restrict_unprivileged_userns',
    '/usr/bin/bwrap --unshare-user --ro-bind / / /bin/true', 'uid_map',
    'apparmor_parser -R', 'failIfUnavailable=false', 'kernel.apparmor_restrict_unprivileged_userns=0']) {
    assert.ok(guide.includes(part), part);
  }
  const rollback = section.find((line) => line.startsWith('**Rollback.**'));
  assert.ok(rollback, 'Automatic mode has no rollback instructions');
  assert.match(rollback, /Unload the trial profile on every exit after it loads, even if the probe fails or no review runs/);
});

test('delegated handoff uses author checks and reaches fix workers', () => {
  const [, frontmatter] = /^---\n([\s\S]*?)\n---\n/.exec(read('SKILL.md')) ?? [];
  assert.match(frontmatter, /^description: Use when [^\n]*\bauto-advance\b/im);
  assert.match(authorSection(1), /auto_advance/);
  assert.match(authorSection(1), /Implementation checks omit .*without revoking/);
  assert.match(authorSection(8), /autoAdvanceEligible/);
  assert.match(authorSection(8), /autoAdvanceBlockedPaths/);
  assert.match(authorSection(10), /NEEDS_CONTEXT/);
  assert.match(authorSection(10), /progress\.md/);
});

test('ordinary reviews correct verified errors, delegated reviews stop on unresolved choices', () => {
  const [beforeFixes] = authorSection(5).split('3. **Verify, then decide.**');
  const text = beforeFixes.replace(/\s+/g, ' ');
  assert.match(text, /A document they approved is not a list of their decisions/);
  assert.match(text, /When a finding is right and the approved spec or plan is wrong, don't ask/);
  assert.match(text, /with a live grant.*fifth stop/i);
  assert.match(text,
    /any unresolved product choice, stop before any fix\. Explain the consequences and ask/i);
  assert.match(authorSection(8), /autoAdvanceLinkedPaths/);
  assert.match(authorSection(1), /autoAdvanceMessage/);
  assert.match(authorSection(8), /autoAdvanceMessage/);
});

test('Claude notices use one read-only recheck to resume without a reply', () => {
  const activation = authorSection(1).replace(/\s+/g, ' ');
  assert.match(read('SKILL.md'), /background state check/);
  assert.match(activation, /same read-only state command.*run_in_background: true/);
  assert.match(activation, /after the background call.*complete notice/i);
  assert.match(activation, /the notice is above/i);
  assert.match(activation, /last visible message.*missing.*send the complete notice/i);
  assert.match(activation, /once per notice.*never loop/);
  assert.match(authorSection(8), /Sending a notice with background notifications/);
});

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
