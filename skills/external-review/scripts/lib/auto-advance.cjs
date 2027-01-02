'use strict';
// What the author can establish about an approved spec or plan from this checkout.

const path = require('node:path');
const { CONFIG_NAME, configEdits } = require('./config.cjs');
const { resolveCommit } = require('./git.cjs');
const { uncommittedInputs, missingInputs } = require('./inputs.cjs');

const edited = ({ tracked, staged, unstaged }) => tracked && (staged || unstaged);
const hasApproval = ({ approved, reopened }) => approved && !reopened;

function assessHandoff(top, { phase }, state) {
  const { config, documents, phases, problems, phase: due } = state;
  // A plan review covers the spec but not its sources. Check both sets of inputs
  // even when the ordinary turn checks have moved on to the next phase.
  const required = phase === 'plan' ? ['spec', 'plan'] : ['spec'];
  const blocked = new Set();
  for (const name of required) {
    const { staged, unstaged } = uncommittedInputs(top, name, documents);
    const missing = missingInputs(top, name, documents, 'HEAD');
    for (const file of [...staged, ...unstaged, ...missing]) blocked.add(file);
  }
  // config.edits describes this worktree even when the file came from the main one.
  if (config.source === 'main') {
    const main = path.dirname(path.resolve(top, config.path));
    if (edited(configEdits(main))) blocked.add(CONFIG_NAME);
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

module.exports = { assessHandoff };
