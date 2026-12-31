'use strict';
// Which paths a phase's verdict covers, and whether they changed.
// All paths are relative to the top of the working tree, with "/".

const { git } = require('./git.cjs');
const { reviewPath, readAt, sourcesOfSpec } = require('./documents.cjs');

// The paths that differ in one comparison. Without --no-renames a renamed file
// shows only its new name; without -z Git quotes a non-ASCII name. A conflicted
// path can be reported twice.
function differing(top, ...comparison) {
  const output = git(top, ['diff', '--no-renames', '--name-only', '-z', ...comparison, '--']);
  return [...new Set(output.split('\0').filter(Boolean))];
}

function isReviewFile(file, { spec, plan }) {
  const round = /-([1-9]\d*)\.md$/.exec(file)?.[1];
  if (round === undefined) return false;
  return [['spec', spec], ['plan', plan], ['implementation', plan]]
    .some(([phase, document]) => document !== null && file === reviewPath(phase, document, round));
}

// A test for "does the verdict of this phase cover this path". For a spec, the
// sources are those the spec names in any of the given commits (null: the
// working tree).
function coveredBy(top, phase, docs, commits) {
  if (phase === 'implementation') return (file) => !isReviewFile(file, docs);
  const own = phase === 'document' ? docs.document : docs.spec;
  const paths = new Set(phase === 'plan' ? [docs.plan, docs.spec] : [own]);
  if (phase === 'spec' || phase === 'document') {
    for (const commit of commits) {
      const text = readAt(top, commit, own) ?? '';
      for (const source of sourcesOfSpec(text, own)) paths.add(source);
    }
  }
  return (file) => paths.has(file);
}

function changedInputs(top, phase, docs, from, to) {
  return differing(top, from, to).filter(coveredBy(top, phase, docs, [from, to]));
}

// Untracked files are in neither comparison.
function uncommittedInputs(top, phase, docs) {
  const covered = coveredBy(top, phase, docs, ['HEAD', null]);
  return {
    staged: differing(top, '--cached').filter(covered),
    unstaged: differing(top).filter(covered),
  };
}

// The spec or document, the plan and the sources the phase needs that the commit lacks.
function missingInputs(top, phase, docs, commit) {
  const own = phase === 'document' ? docs.document : docs.spec;
  const needed = phase === 'spec' || phase === 'document' ? [own] : [docs.spec, docs.plan];
  if (phase === 'spec' || phase === 'document') {
    needed.push(...sourcesOfSpec(readAt(top, commit, own) ?? '', own));
  }
  return needed.filter((file) => file !== null && readAt(top, commit, file) === null);
}

module.exports = { changedInputs, uncommittedInputs, missingInputs };
