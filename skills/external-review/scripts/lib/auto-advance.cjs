'use strict';
// What the author can establish about an approved spec or plan from this checkout.

const fs = require('node:fs');
const path = require('node:path');
const { CONFIG_NAME, configEdits } = require('./config.cjs');
const { resolveCommit, tryGit } = require('./git.cjs');
const { uncommittedInputs, missingInputs } = require('./inputs.cjs');
const { outside } = require('./request.cjs');

const edited = ({ tracked, staged, unstaged }) => tracked && (staged || unstaged);
const hasApproval = ({ approved, reopened }) => approved && !reopened;

// Whether the file is a link, in the working tree or as HEAD has it.
function isLink(top, file) {
  if (outside(file)) return false;
  try {
    if (fs.lstatSync(path.join(top, file), { throwIfNoEntry: false })?.isSymbolicLink()) return true;
  } catch (error) {
    // A file where a folder of the path should be: the document is not there.
    if (error.code !== 'ENOTDIR') throw error;
  }
  return /^120000 /.test(tryGit(top, ['--literal-pathspecs', 'ls-tree', 'HEAD', '--', file]) ?? '');
}

function assessHandoff(top, { phase }, state) {
  const { config, documents, phases, problems, phase: due } = state;
  // A plan review covers the spec but not its sources. Check both sets of inputs
  // even when the ordinary turn checks have moved on to the next phase.
  // With both later reviews off, the ordinary personal handoff can leave the plan uncommitted.
  const needsPlan = phase === 'plan' && (phases.plan.mode !== 'off' || documents.commitBeforeExecution);
  const required = needsPlan ? ['spec', 'plan'] : ['spec'];
  const blocked = new Set();
  for (const name of required) {
    const { staged, unstaged } = uncommittedInputs(top, name, documents);
    const missing = missingInputs(top, name, documents, 'HEAD');
    for (const file of [...staged, ...unstaged, ...missing]) blocked.add(file);
  }
  // Git records the path a link points to. An edit to the target leaves that path unchanged.
  const inputs = new Set([...required.map((name) => documents[name]), ...documents.sources]);
  for (const file of inputs) {
    if (!blocked.has(file) && isLink(top, file)) blocked.add(file);
  }
  // config.edits describes this worktree even when the file came from the main one.
  const supplier = path.dirname(path.resolve(top, config.path));
  const edits = config.source === 'main' ? configEdits(supplier) : config.edits;
  if ((config.source === 'main' && edited(edits)) || (edits.tracked && isLink(supplier, CONFIG_NAME))) {
    blocked.add(CONFIG_NAME);
  }
  if (blocked.size > 0) return { autoAdvanceEligible: false, autoAdvanceBlockedPaths: [...blocked] };

  // The next implementation round needs its own limit check, with its own grant.
  const implementationCap = phase === 'plan' && due === 'implementation'
    && problems.some(({ code }) => code === 'wrong-phase');
  const requested = phases[phase];
  const autoAdvanceEligible = config.enabled && config.auto_advance[`approve_${phase}`]
    && requested.mode === 'auto' && !documents.optOut && !edited(config.edits)
    && state.request.commit !== null && state.request.commit === resolveCommit(top, 'HEAD')
    && hasApproval(requested) && (phase === 'spec' || phases.spec.mode === 'off' || hasApproval(phases.spec))
    && !required.includes(due)
    && problems.every(({ code }) => code === 'wrong-phase' || (implementationCap && code === 'cap-reached'));
  return { autoAdvanceEligible };
}

module.exports = { assessHandoff, isLink };
