'use strict';
// The fingerprint of a skill folder: two copies with the same files have the
// same one. The bytes count as they are on disk, line endings included.

const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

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

// Throws when anything below `scripts` is a link. Node loads what a script requires from
// beside the script's real file, so a linked script would run code that the fingerprint
// of `dir` does not cover. `dir` itself may be a link, and so may the texts of the skill.
function scriptsInPlace(dir) {
  const root = fs.realpathSync(dir);
  const check = (name) => {
    const file = path.resolve(dir, name);
    const real = reading(file, (entry) => fs.realpathSync(entry));
    if (real !== path.join(root, name)) {
      throw new Error(`the skill folder cannot be used: ${file} is a link (${real}), and links below scripts/ are not supported`);
    }
    if (!fs.statSync(file).isDirectory()) return;
    for (const entry of reading(file, (folder) => fs.readdirSync(folder))) check(path.join(name, entry));
  };
  check('scripts');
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

module.exports = { fingerprint, scriptsInPlace };
