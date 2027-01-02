'use strict';
// The project's external-review config file: parsing, lookup and Git state.

const fs = require('node:fs');
const path = require('node:path');

const { GitError, git, tryGit, tops } = require('./git.cjs');
const { FEATURE_PHASES, DOCUMENT_PHASE, PHASES, CLIS } = require('./request.cjs');

const CONFIG_NAME = '.superpowers.review.json';

const MODES = ['manual', 'auto', 'off'];
const DEFAULT_MAX_CYCLES = { spec: 4, plan: 4, implementation: 6, document: 4 };
const DEFAULT_TIMEOUT_MINUTES = 30;
const KEYS = ['enabled', 'mode', 'maxCycles', 'reviewer', 'timeoutMinutes', 'auto_advance'];
const REVIEWER_KEYS = ['model', 'effort'];
const AUTO_ADVANCE_KEYS = ['approve_spec', 'approve_plan'];

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

// Returns the entries of an object whose keys are all allowed, reporting the rest.
function knownEntries(value, allowed, name, errors) {
  if (!isObject(value)) {
    errors.push(`${name || 'the file'} must be a JSON object`);
    return [];
  }
  return Object.entries(value).filter(([key]) => {
    if (allowed.includes(key)) return true;
    errors.push(`unknown key "${name ? `${name}.${key}` : key}"`);
    return false;
  });
}

function checkMode(value, name, errors) {
  if (!MODES.includes(value)) {
    errors.push(`${name} must be one of ${MODES.join(', ')}, not ${JSON.stringify(value)}`);
  }
  return value;
}

const isCount = (value) => Number.isInteger(value) && value >= 1;

const readers = {
  enabled(value, config, errors) {
    if (typeof value !== 'boolean') errors.push('enabled must be true or false');
    config.enabled = value;
  },
  mode(value, config, errors) {
    if (typeof value === 'string') {
      checkMode(value, 'mode', errors);
      for (const phase of PHASES) config.mode[phase] = value;
      return;
    }
    for (const [phase, mode] of knownEntries(value, PHASES, 'mode', errors)) {
      config.mode[phase] = checkMode(mode, `mode.${phase}`, errors);
    }
  },
  maxCycles(value, config, errors) {
    for (const [phase, max] of knownEntries(value, PHASES, 'maxCycles', errors)) {
      if (!isCount(max)) {
        errors.push(`maxCycles.${phase} must be a whole number of 1 or more`);
      }
      config.maxCycles[phase] = max;
    }
  },
  reviewer(value, config, errors) {
    for (const [cli, entry] of knownEntries(value, CLIS, 'reviewer', errors)) {
      const name = `reviewer.${cli}`;
      for (const [key, setting] of knownEntries(entry, REVIEWER_KEYS, name, errors)) {
        if (typeof setting !== 'string') errors.push(`${name}.${key} must be a string`);
      }
      config.reviewer[cli] = entry;
    }
  },
  timeoutMinutes(value, config, errors) {
    if (!isCount(value)) errors.push('timeoutMinutes must be a whole number of 1 or more');
    config.timeoutMinutes = value;
  },
  auto_advance(value, config, errors) {
    config.hasAutoAdvance = true;
    for (const [key, setting] of knownEntries(value, AUTO_ADVANCE_KEYS, 'auto_advance', errors)) {
      if (typeof setting === 'boolean') config.auto_advance[key] = setting;
      else errors.push(`auto_advance.${key} must be true or false`);
    }
  },
};

function parseConfig(text) {
  let data;
  try {
    data = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch (error) {
    return { ok: false, errors: [`not valid JSON: ${error.message}`] };
  }

  const config = {
    enabled: true,
    mode: { spec: 'manual', plan: 'manual', implementation: 'manual', document: 'manual' },
    maxCycles: { ...DEFAULT_MAX_CYCLES },
    reviewer: {},
    timeoutMinutes: DEFAULT_TIMEOUT_MINUTES,
    auto_advance: { approve_spec: false, approve_plan: false },
    hasAutoAdvance: false,
  };
  const errors = [];
  for (const [key, value] of knownEntries(data, KEYS, '', errors)) {
    readers[key](value, config, errors);
  }
  return errors.length > 0 ? { ok: false, errors } : { ok: true, config };
}

// A file that is there but cannot be read is invalid, never absent.
function readConfigFile(file, source) {
  try {
    fs.lstatSync(file);
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    return { status: 'invalid', path: file, errors: [error.message] };
  }
  let text;
  try {
    // To open a pipe, a socket or a device can wait for ever, also at the end of a link.
    const stat = fs.statSync(file, { throwIfNoEntry: false });
    if (stat && !stat.isFile() && !stat.isDirectory()) {
      return { status: 'invalid', path: file, errors: ['it is not a regular file'] };
    }
    text = fs.readFileSync(file, 'utf8');
  } catch (error) {
    return { status: 'invalid', path: file, errors: [error.message] };
  }
  const result = parseConfig(text);
  return result.ok
    ? { status: 'ok', path: file, source, config: result.config }
    : { status: 'invalid', path: file, errors: result.errors };
}

function loadConfig(cwd) {
  const { top, mainTop } = tops(cwd);
  return readConfigFile(path.join(top, CONFIG_NAME), 'worktree')
    ?? readConfigFile(path.join(mainTop, CONFIG_NAME), 'main')
    ?? { status: 'none' };
}

function effectiveMode(config, phase) {
  return config.enabled ? config.mode[phase] : 'off';
}

function reviewerFor(config, authorCli) {
  const cli = CLIS.find((name) => name !== authorCli);
  return { cli, ...config.reviewer[cli] };
}

// `git diff --quiet` exits 1 for a difference; any other failure is an error.
function differs(cwd, args) {
  try {
    git(cwd, ['diff', ...args, '--quiet', '--', CONFIG_NAME]);
    return false;
  } catch (error) {
    if (error instanceof GitError && error.status === 1) return true;
    throw error;
  }
}

function configEdits(cwd) {
  const { top } = tops(cwd);
  const tracked = tryGit(top, ['ls-files', '--error-unmatch', '--', CONFIG_NAME]) !== null
    || tryGit(top, ['cat-file', '-e', `HEAD:${CONFIG_NAME}`]) !== null;
  return { tracked, staged: differs(top, ['--cached']), unstaged: differs(top, []) };
}

module.exports = {
  FEATURE_PHASES, DOCUMENT_PHASE, PHASES, CLIS, CONFIG_NAME, parseConfig, loadConfig, effectiveMode, reviewerFor, configEdits,
};
