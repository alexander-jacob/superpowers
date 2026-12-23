'use strict';
// The fingerprint of a skill folder: two copies with the same files have the
// same one. The bytes count as they are on disk, line endings included.

const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

// The skill this module belongs to. Links are resolved in this path, so the state
// script does not use it: a linked module would name the copy it leads to.
const SKILL_DIR = path.resolve(__dirname, '../..');

// Files the operating system leaves behind in a folder.
const SYSTEM_FILES = ['.DS_Store', 'Thumbs.db', 'desktop.ini'];

// Says which entry of the folder failed; the reader of the message has to repair it.
function reading(file, read) {
  try {
    return read(file);
  } catch (error) {
    throw new Error(`the skill folder cannot be read: ${file} (${error.code ?? error.message})`, { cause: error });
  }
}

// The relative paths of all regular files, with "/". Links are followed, and one
// that leads nowhere throws.
function filesBelow(dir, prefix = '') {
  return reading(path.resolve(dir, prefix), (folder) => fs.readdirSync(folder)).flatMap((name) => {
    const file = `${prefix}${name}`;
    const stat = reading(path.resolve(dir, file), (entry) => fs.statSync(entry));
    if (stat.isDirectory()) return filesBelow(dir, `${file}/`);
    return stat.isFile() && !SYSTEM_FILES.includes(name) ? [file] : [];
  });
}

function fingerprint(dir) {
  const hash = createHash('sha256');
  // sort() without a comparison goes by code unit, so no locale plays a part.
  for (const file of filesBelow(dir).sort()) {
    const bytes = reading(path.resolve(dir, file), (entry) => fs.readFileSync(entry));
    hash.update(`${file}\0${bytes.length}\0`).update(bytes);
  }
  return hash.digest('hex').slice(0, 12);
}

module.exports = { fingerprint, SKILL_DIR };
