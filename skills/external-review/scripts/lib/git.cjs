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
// rewrites the index (core.hooksPath), a filter when it reads a file again (filter.*). The
// first two are switched off below. A filter is not: without it, files that are stored
// through it would count as changed, and no check finds every place where Git reads the
// setting. It is a limit that the install notes name.

// Settings for Git, after those that the environment already hands down. Git passes its -c
// options to the commands it starts in this variable, they come before every other setting,
// and of two entries for a key the later one counts.
function withSettings(env, settings) {
  const quoted = settings.map((setting) => `'${setting.replaceAll("'", "'\\''")}'`);
  const handedDown = (env.GIT_CONFIG_PARAMETERS ?? '').trim();
  return { ...env, GIT_CONFIG_PARAMETERS: [handedDown, ...quoted].filter((part) => part !== '').join(' ') };
}

// For the reviewer: no monitor, and no refresh of the index by git status, which leaves it
// out when it has the choice, so that no hook follows it. git diff refreshes the index
// whatever the environment says, and a post-index-change hook can follow. The hooks of its
// own commands are left alone: those run in its sandbox, and a project's tests may need them.
const reviewerGitEnv = (env) => ({ ...withSettings(env, ['core.fsmonitor=false']), GIT_OPTIONAL_LOCKS: '0' });

// For the calls of the scripts themselves. They only read, and a session may run them
// outside a sandbox: no hooks at all either. git diff rewrites the index whatever the
// environment says about locks.
const scriptGitEnv = (env) => ({
  ...withSettings(env, ['core.fsmonitor=false', `core.hooksPath=${os.devNull}`]), GIT_OPTIONAL_LOCKS: '0',
});

// The environment of every call of Git from a script. That of the process stays as it is.
const gitEnv = () => scriptGitEnv(process.env);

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

module.exports = { GitError, git, tryGit, gitEnv, scriptGitEnv, reviewerGitEnv, tops, resolveCommit };
