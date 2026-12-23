'use strict';
// The fingerprint of a skill folder: two copies with the same files have the
// same one. The bytes count as they are on disk, line endings included.

const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

// The skill this script belongs to, wherever the copy is installed.
const SKILL_DIR = path.resolve(__dirname, '../..');

// Files the operating system leaves behind in a folder.
const SYSTEM_FILES = ['.DS_Store', 'Thumbs.db', 'desktop.ini'];

// The relative paths of all regular files, with "/". Links are followed, and one
// that leads nowhere throws.
function filesBelow(dir, prefix = '') {
  return fs.readdirSync(path.join(dir, prefix)).flatMap((name) => {
    const file = `${prefix}${name}`;
    const stat = fs.statSync(path.join(dir, file));
    if (stat.isDirectory()) return filesBelow(dir, `${file}/`);
    return stat.isFile() && !SYSTEM_FILES.includes(name) ? [file] : [];
  });
}

function fingerprint(dir) {
  const hash = createHash('sha256');
  // sort() without a comparison goes by code unit, so no locale plays a part.
  for (const file of filesBelow(dir).sort()) {
    const bytes = fs.readFileSync(path.join(dir, file));
    hash.update(`${file}\0${bytes.length}\0`).update(bytes);
  }
  return hash.digest('hex').slice(0, 12);
}

module.exports = { fingerprint, SKILL_DIR };
