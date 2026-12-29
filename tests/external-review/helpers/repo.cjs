'use strict';
// Throwaway Git repositories and review files for the external-review tests.

const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const SKILL_DIR = path.join(__dirname, '../../../skills/external-review');
const { fingerprint } = require(path.join(SKILL_DIR, 'scripts/lib/fingerprint.cjs'));

// Keep the user's Git setup (and that of a surrounding hook) out of the tests,
// including the Git calls of the scripts under test.
process.env.GIT_CONFIG_GLOBAL = os.devNull;
process.env.GIT_CONFIG_NOSYSTEM = '1';
for (const name of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_COMMON_DIR']) {
  delete process.env[name];
}
// The same for settings that the caller hands down, as the harness does for a reviewer that
// then runs these tests: with them Git starts no monitor and rewrites no index for git
// status, and a fixture that has to see Git start a program would see none. A test that
// stands for such a caller sets them itself. The stand-in for a reviewer is no test: it
// takes them back (fake-codex.cjs).
const handedDownGit = {};
for (const name of Object.keys(process.env)) {
  if (/^GIT_CONFIG(_PARAMETERS|_COUNT|_KEY_\d+|_VALUE_\d+)?$/.test(name) || name === 'GIT_OPTIONAL_LOCKS') {
    handedDownGit[name] = process.env[name];
    delete process.env[name];
  }
}

const folders = new Set();

function removeFolder(dir) {
  fs.rmSync(dir, { recursive: true, force: true });
  folders.delete(dir);
}

process.on('exit', () => {
  for (const dir of folders) removeFolder(dir);
});

function tempFolder() {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'external-review-')));
  folders.add(dir);
  return dir;
}

// Throws for a folder that cannot stand in PATH. With the delimiter in it, it would be two
// entries, and a search could go on to a program of the caller, such as a real reviewer.
function checkForPath(dir) {
  if (!dir.includes(path.delimiter)) return;
  throw new Error(`the temporary folder ${dir} contains "${path.delimiter}", which separates the folders of PATH; `
    + 'set TMPDIR to another one');
}

const notOnPath = (tool) => `the tests need ${tool}, and it is not on the PATH`;

// Runs a tool of the system for a test. A tool that is missing is named: without that it
// shows only as a status that is null.
function runTool(tool, args, options = {}) {
  const result = spawnSync(tool, args, { encoding: 'utf8', ...options });
  if (result.error?.code === 'ENOENT') throw new Error(notOnPath(tool));
  return result;
}

function repoAt(dir) {
  const git = (...args) =>
    execFileSync('git', args, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
      .replace(/\n$/, '');
  const head = () => git('rev-parse', '--short=7', 'HEAD');

  return {
    dir,
    git,
    head,
    write(relPath, text) {
      const file = path.join(dir, relPath);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, text);
    },
    commit(message, ...paths) {
      if (paths.length === 0) {
        git('add', '-A');
        git('commit', '-q', '-m', message);
      } else {
        git('add', '--', ...paths);
        git('commit', '-q', '-m', message, '--', ...paths);
      }
      return head();
    },
    addWorktree(branch) {
      const other = tempFolder();
      git('worktree', 'add', '-q', '-b', branch, other);
      return repoAt(other);
    },
    cleanup() {
      removeFolder(dir);
    },
  };
}

function makeRepo() {
  const repo = repoAt(tempFolder());
  repo.git('init', '-q');
  repo.git('symbolic-ref', 'HEAD', 'refs/heads/main');
  repo.git('config', 'user.name', 'Test');
  repo.git('config', 'user.email', 'test@example.com');
  repo.git('config', 'commit.gpgsign', 'false');
  repo.git('config', 'core.excludesFile', os.devNull);
  repo.git('commit', '-q', '--allow-empty', '-m', 'first');
  return repo;
}

function countSeverities(findings) {
  const open = { P0: 0, P1: 0, P2: 0, P3: 0 };
  for (const { severity } of findings) open[severity] += 1;
  return open;
}

function reviewText({
  phase, round, commit, base, verdict,
  findings = [], recheck, upheld = [], response, open = countSeverities(findings),
}) {
  const lines = ['---', `phase: ${phase}`, `round: ${round}`, `commit: ${commit}`];
  if (base !== undefined) lines.push(`base: ${base}`);
  lines.push(
    `verdict: ${verdict}`,
    `open: { P0: ${open.P0}, P1: ${open.P1}, P2: ${open.P2}, P3: ${open.P3} }`,
    `upheld: ${JSON.stringify(upheld)}`,
    '---',
    '# Review',
    '',
    'Summary.',
  );
  if (recheck) {
    lines.push('', '<!-- recheck -->', '| Finding | Status | Result |', '|---|---|---|');
    for (const { id, status } of recheck) lines.push(`| ${id} | ${status} | Checked. |`);
  }
  findings.forEach(({ severity, title }, index) => {
    lines.push('', `### ${index + 1}. ${severity} · ${title}`, '', 'Evidence.');
  });
  if (response) {
    lines.push('', '<!-- author-response -->', '## Author response', '');
    if (response === true) {
      lines.push('Nothing to answer.');
    } else {
      const { rows = [], records = [] } = response;
      if (rows.length > 0) {
        lines.push('| Finding | Decision | Where or why |', '|---|---|---|');
        for (const { finding, decision } of rows) lines.push(`| ${finding} | ${decision} | Reason. |`);
      }
      if (records.length > 0) lines.push('', ...records);
    }
  }
  return `${lines.join('\n')}\n`;
}

// The fingerprint of the checkout under test, which every reviewer has to name.
const ownSkill = fingerprint(SKILL_DIR);

module.exports = { checkForPath, notOnPath, runTool, makeRepo, reviewText, ownSkill, SKILL_DIR, handedDownGit };
