'use strict';
// Thin wrappers around the git command line.

const { execFileSync } = require('node:child_process');
const os = require('node:os');

class GitError extends Error {
  constructor(args, status, stderr) {
    super(`git ${args.join(' ')} failed: ${stderr.trim() || `exit ${status}`}`);
    this.name = 'GitError';
    this.status = status;
    this.stderr = stderr;
  }
}

// With the encoding "latin1" the output has one character per byte, for a comparison of names
// that need not be valid UTF-8.
function git(cwd, args, encoding = 'utf8') {
  try {
    const stdout = execFileSync('git', args, {
      cwd,
      env: gitEnv(),
      encoding,
      stdio: ['ignore', 'pipe', 'pipe'],
      maxBuffer: 64 * 1024 * 1024,
    });
    return stdout.replace(/\n$/, '');
  } catch (error) {
    // Without an exit status Git did not run at all; that is not a GitError.
    if (typeof error.status !== 'number') throw error;
    throw new GitError(args, error.status, error.stderr);
  }
}

// --- What Git may start ---
//
// Git starts programs that its config names, and the config of a checkout can name a file of
// the project: a monitor whenever Git reads the index (core.fsmonitor), a hook when it
// rewrites the index (core.hooksPath), a filter when it reads a file again (filter.*).

// Settings for Git, after those that the environment already hands down. Git passes its -c
// options to the commands it starts in this variable, they come before every other setting,
// and of two entries for a key the later one counts.
function withSettings(env, settings) {
  const quoted = settings.map((setting) => `'${setting.replaceAll("'", "'\\''")}'`);
  const handedDown = (env.GIT_CONFIG_PARAMETERS ?? '').trim();
  return { ...env, GIT_CONFIG_PARAMETERS: [handedDown, ...quoted].filter((part) => part !== '').join(' ') };
}

// For the reviewer: no monitor, and no rewrite of the index by a command that only reads,
// so that no hook follows one. The hooks of its own commands are left alone: those run in
// its sandbox, and a project's tests may need them.
const reviewerGitEnv = (env) => ({ ...withSettings(env, ['core.fsmonitor=false']), GIT_OPTIONAL_LOCKS: '0' });

// For the calls of the scripts themselves. They only read, and a session may run them
// outside a sandbox: no hooks at all either. git diff rewrites the index whatever the
// environment says about locks.
const scriptGitEnv = (env) => ({
  ...withSettings(env, ['core.fsmonitor=false', `core.hooksPath=${os.devNull}`]), GIT_OPTIONAL_LOCKS: '0',
});

// The environment of every call of Git from a script. That of the process stays as it is.
const gitEnv = () => scriptGitEnv(process.env);

// The filter programs that the settings of this checkout, or of the command that called us,
// name: everything but the person's own config and the system's. A filter cannot be switched
// off for a call, because files that are stored through it would count as changed.
function checkoutFilters(cwd) {
  let found;
  try {
    found = git(cwd, ['config', '--show-scope', '-z', '--get-regexp', '^filter\\..*\\.(clean|smudge|process)$']);
  } catch (error) {
    // Exit 1: no such setting.
    if (error instanceof GitError && error.status === 1) return [];
    throw error;
  }
  const fields = found.split('\0');
  const names = [];
  for (let at = 0; at + 1 < fields.length; at += 2) {
    const [name, ...value] = fields[at + 1].split('\n');
    if (!['global', 'system'].includes(fields[at]) && value.join('\n') !== '') names.push(name);
  }
  return [...new Set(names)];
}

function tryGit(cwd, args) {
  try {
    return git(cwd, args);
  } catch (error) {
    if (error instanceof GitError) return null;
    throw error;
  }
}

// top: this working tree. mainTop: the first entry of the worktree list.
function tops(cwd) {
  const top = git(cwd, ['rev-parse', '--show-toplevel']);
  const [first] = git(cwd, ['worktree', 'list', '--porcelain']).split('\n');
  return { top, mainTop: first.slice('worktree '.length) };
}

function resolveCommit(cwd, id) {
  return tryGit(cwd, ['rev-parse', '--verify', '--quiet', '--end-of-options', `${id}^{commit}`]);
}

module.exports = {
  GitError, git, tryGit, gitEnv, scriptGitEnv, reviewerGitEnv, checkoutFilters, tops, resolveCommit,
};
