'use strict';
// Thin wrappers around the git command line.

const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

class GitError extends Error {
  constructor(args, status, stderr) {
    super(`git ${args.join(' ')} failed: ${stderr.trim() || `exit ${status}`}`);
    this.name = 'GitError';
    this.status = status;
    this.stderr = stderr;
  }
}

// A submodule whose settings Git could not show.
class SubmoduleError extends Error {
  constructor(where, cause) {
    super(`the Git config of the submodule ${where} could not be read: ${cause.stderr.trim() || cause.message}`, { cause });
    this.name = 'SubmoduleError';
    this.where = where;
  }
}

// With the encoding "latin1" the output has one character per byte, for a comparison of names
// that need not be valid UTF-8.
function git(cwd, args, encoding = 'utf8', env = gitEnv()) {
  try {
    const stdout = execFileSync('git', args, {
      cwd,
      env,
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
// environment says about locks. GIT_CONFIG is left out: git config alone reads it, and then
// reads the file it names in place of the settings that every other command works with.
function scriptGitEnv(env) {
  const { GIT_CONFIG: _, ...rest } = env;
  return {
    ...withSettings(rest, ['core.fsmonitor=false', `core.hooksPath=${os.devNull}`]), GIT_OPTIONAL_LOCKS: '0',
  };
}

// The environment of every call of Git from a script. That of the process stays as it is.
const gitEnv = () => scriptGitEnv(process.env);

// The filter programs that the settings of one repository name. Left out are the scopes in
// `apart`: the person's own config and the system's, and for a submodule also the settings
// of the command that called us, which the checkout around it has shown already.
function filterSettings(cwd, env, apart = ['global', 'system']) {
  let found;
  try {
    found = git(cwd, ['config', '--show-scope', '-z', '--get-regexp', '^filter\\..*\\.(clean|smudge|process)$'], 'utf8', env);
  } catch (error) {
    // Exit 1: no such setting.
    if (error instanceof GitError && error.status === 1) return [];
    throw error;
  }
  const fields = found.split('\0');
  const names = [];
  for (let at = 0; at + 1 < fields.length; at += 2) {
    const [name, ...value] = fields[at + 1].split('\n');
    if (!apart.includes(fields[at]) && value.join('\n') !== '') names.push(name);
  }
  return [...new Set(names)];
}

// The environment in which Git itself looks into a submodule: without the variables that
// tie a command to the repository around it, with the settings of the command line, and
// with the Git folder named, so that a folder without a usable one is an error and not a
// look at the repository around it.
function submoduleEnv(top, env) {
  const { ...own } = env;
  for (const name of git(top, ['rev-parse', '--local-env-vars'], 'utf8', env).split('\n')) {
    if (!['GIT_CONFIG_PARAMETERS', 'GIT_CONFIG_COUNT'].includes(name)) delete own[name];
  }
  return { ...own, GIT_DIR: '.git' };
}

// The submodules that Git looks into from this working tree: the entries of the index that
// are repositories, where a Git folder or a pointer to one is in place. Reading the index
// this way reads no file of the working tree.
function submodules(dir, env) {
  return git(dir, ['ls-files', '--stage', '-z'], 'latin1', env).split('\0')
    .filter((entry) => entry.startsWith('160000 '))
    .map((entry) => Buffer.from(entry.slice(entry.indexOf('\t') + 1), 'latin1').toString())
    .filter((name, at, all) => all.indexOf(name) === at && fs.existsSync(path.join(dir, name, '.git')));
}

// The filter programs that Git could run when it looks at this checkout, each as the name
// of its setting, and for a submodule with the path of the submodule. A filter cannot be
// switched off for a call, because files that are stored through it would count as changed.
// Git looks into a submodule with the settings of that submodule, so each one is asked,
// and theirs in turn. Throws a SubmoduleError for one that cannot be asked.
function checkoutFilters(cwd) {
  const top = git(cwd, ['rev-parse', '--show-toplevel']);
  const found = [...filterSettings(top, gitEnv())];
  let inside = null;
  const walk = (dir, prefix, env) => {
    for (const name of submodules(dir, env)) {
      inside ??= submoduleEnv(top, gitEnv());
      const where = `${prefix}${name}`;
      const sub = path.join(dir, name);
      try {
        const names = filterSettings(sub, inside, ['global', 'system', 'command']);
        found.push(...names.map((setting) => `${setting} in the submodule ${where}`));
        walk(sub, `${where}/`, inside);
      } catch (error) {
        if (!(error instanceof GitError)) throw error;
        throw new SubmoduleError(where, error);
      }
    }
  };
  walk(top, '', gitEnv());
  return found;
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
  GitError, SubmoduleError, git, tryGit, gitEnv, scriptGitEnv, reviewerGitEnv, checkoutFilters, tops, resolveCommit,
};
