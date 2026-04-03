import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const releaseDir = path.join(rootDir, 'release');

if (!fs.existsSync(releaseDir)) {
  throw new Error('release directory does not exist');
}

const artifacts = fs.readdirSync(releaseDir);
const hasExe = artifacts.some((item) => item.endsWith('.exe'));
const hasZip = artifacts.some((item) => item.endsWith('.zip'));

if (!hasExe || !hasZip) {
  throw new Error(`expected both .exe and .zip artifacts, got: ${artifacts.join(', ')}`);
}

console.log('Distribution artifacts verified.');
