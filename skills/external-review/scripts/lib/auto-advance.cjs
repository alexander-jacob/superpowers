'use strict';
// What the author can establish about an approved spec or plan from this checkout.

const fs = require('node:fs');
const path = require('node:path');
const { CONFIG_NAME, configEdits } = require('./config.cjs');
const { resolveCommit, tryGit } = require('./git.cjs');
const { uncommittedInputs, missingInputs } = require('./inputs.cjs');
const { outside, relativeTo } = require('./request.cjs');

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

// A clean link needs personal approval. A missing target or a tracked target
// with staged or unstaged edits still needs attention before that approval.
function linkNeedsWork(top, file) {
  const link = path.join(top, file);
  if (!fs.statSync(link, { throwIfNoEntry: false })?.isFile()) return true;
  const target = relativeTo(top, fs.realpathSync.native(link));
  if (outside(target)) return false; // No Git comparison in this checkout.
  return tryGit(top, ['--literal-pathspecs', 'status', '--porcelain', '-uno', '--', target]) !== '';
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
  const linked = new Set();
  function checkLink(root, file) {
    if (blocked.has(file) || !isLink(root, file)) return;
    if (linkNeedsWork(root, file)) blocked.add(file);
    else linked.add(file);
  }
  const inputs = new Set([...required.map((name) => documents[name]), ...documents.sources]);
  for (const file of inputs) checkLink(top, file);
  // config.edits describes this worktree even when the file came from the main one.
  const supplier = path.dirname(path.resolve(top, config.path));
  const edits = config.source === 'main' ? configEdits(supplier) : config.edits;
  if (config.source === 'main' && edited(edits)) blocked.add(CONFIG_NAME);
  if (edits.tracked) checkLink(supplier, CONFIG_NAME);
  if (blocked.size > 0) return { autoAdvanceEligible: false, autoAdvanceBlockedPaths: [...blocked] };
  if (linked.size > 0) return { autoAdvanceEligible: false, autoAdvanceLinkedPaths: [...linked] };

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

// Give the author the text at the point of use. Only the conversation can
// establish whether to send it, which steps are active and what changed.
function messageForAuthor(state, cli) {
  const { config, phases, request, problems } = state;
  const phase = request.phase;
  const delivery = cli === 'claude'
    ? 'With background notifications, recheck state in the background and end this turn with the notice once. '
    : 'Send a visible message before another tool call. ';
  if (request.commit === null && problems.every(p => p.code === 'artifact-missing')) {
    const step = (number, name) => {
      const mode = phases[name].mode;
      const enabled = config.auto_advance[`approve_${name}`];
      const action = enabled && mode === 'auto' ? 'can delegate' : 'wait for you';
      return `step ${number} (${name}): ${action} (mode ${mode}, approve_${name} ${enabled})`;
    };
    const permission = cli === 'codex'
      ? 'Each reviewer launch needs permission outside the sandbox from round 1. Say who handles it if known.'
      : 'Reviewer launches may need permission, starting with round 1.';
    return 'Only if just asked to auto-advance, reply now. ' + delivery
      + 'Apply the live request to these limits: ' + step(2, 'spec') + ', ' + step(5, 'plan') + '. '
      + 'Delegated step 5 uses this checkout. Otherwise ask about the workspace. '
      + 'Stop for manual reviews, open decisions, review problems and the final branch choice. ' + permission;
  }
  if (!phases[phase].autoAdvanceEligible || problems.some(p => p.code !== 'wrong-phase')) return;
  const method = phase === 'plan' ? ' State the method and why.' : '';
  return 'Only if this step is delegated live and all decisions are settled, report the review and handoff now. '
    + delivery
    + `Delegated approval of [${phase}](${state.documents[phase]}) at ${request.commit}. `
    + 'State significant changes or none.' + method + ' Say what happens next.';
}

module.exports = { assessHandoff, isLink, messageForAuthor };
