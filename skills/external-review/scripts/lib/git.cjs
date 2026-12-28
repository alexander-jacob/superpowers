'use strict';
// Thin wrappers around the git command line.

const { execFileSync } = require('node:child_process');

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

// The environment with the file system monitor of Git switched off, after whatever it sets
// for Git already. Git starts the program that core.fsmonitor names whenever it reads the
// index, and the config of a checkout can name a file of the project.
function withoutMonitor(env) {
  const count = /^\d+$/.test(env.GIT_CONFIG_COUNT ?? '') ? Number(env.GIT_CONFIG_COUNT) : 0;
  return {
    ...env,
    GIT_CONFIG_COUNT: String(count + 1),
    [`GIT_CONFIG_KEY_${count}`]: 'core.fsmonitor',
    [`GIT_CONFIG_VALUE_${count}`]: 'false',
  };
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

module.exports = { GitError, git, tryGit, withoutMonitor, tops, resolveCommit };
