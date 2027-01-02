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

// Draft for a request covering both steps. Only the author knows which
// steps were requested, who handles permissions and what changed.
function activationMessage({ config, phases }, cli) {
  const allowed = name => config.auto_advance[`approve_${name}`] && phases[name].mode === 'auto';
  const step = (number, name) => {
    const action = allowed(name) ? 'I can approve it for you' : "I'll wait for your approval";
    const reason = phases[name].mode === 'auto' && !allowed(name) ? ', delegation off' : '';
    return `At step ${number} (${name}, ${phases[name].mode}${reason}) ${action}.`;
  };
  const workspace = allowed('plan') ? "I'll choose the method and implement in this checkout."
    : "I'll ask about the method and workspace.";
  const modes = Object.values(phases).map(p => p.mode);
  const manual = modes.includes('manual') ? " I'll wait for you at manual reviews." : '';
  const permission = cli === 'codex'
    ? ' Each reviewer launch needs permission outside the sandbox from round 1.'
    : ' Reviewer launches may need permission from round 1.';
  return `${step(2, 'spec')} ${step(5, 'plan')} ${workspace}${manual}`
    + " I'll stop for new product decisions and review problems, and leave the final branch choice to you."
    + (modes.includes('auto') ? permission : '');
}

function messageForAuthor(state, cli) {
  const { config, documents, phases, request, problems } = state;
  if (!config.enabled || documents.optOut) {
    if (documents.optOutUncommitted || problems.length) return;
    const reason = config.enabled ? 'off for this change' : 'disabled for this project';
    return `External review is ${reason}. No reviewer will launch. `
      + "I'll wait for you at step 2 to approve the design and at step 5 to approve the plan.";
  }
  if (Object.values(phases).every(p => p.mode === 'off')) return;
  const settings = request.commit === null && problems.every(p => p.code === 'artifact-missing');
  const takingReview = state.turn === 'author' && state.review?.valid && problems.length === 0;
  if (settings || takingReview) return activationMessage(state, cli);

  const phase = request.phase;
  if (!phases[phase].autoAdvanceEligible || problems.some(p => p.code !== 'wrong-phase')) return;
  const next = phase === 'plan'
    ? "I'll use <method> because <reason>. Next I'll implement in this checkout."
    : "Next I'll write the plan.";
  return `Delegated approval of [${phase}](${documents[phase]}) at ${request.commit}. <Significant changes or none.> ${next}`;
}

module.exports = { assessHandoff, isLink, messageForAuthor };
