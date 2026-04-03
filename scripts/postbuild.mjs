import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const preloadSource = path.join(rootDir, 'dist-electron-cjs', 'electron', 'preload', 'index.js');
const preloadTargetDir = path.join(rootDir, 'dist-electron', 'electron', 'preload');
const preloadTarget = path.join(preloadTargetDir, 'index.cjs');

if (fs.existsSync(preloadSource)) {
  fs.mkdirSync(preloadTargetDir, { recursive: true });
  fs.copyFileSync(preloadSource, preloadTarget);
}

console.log('Build artifacts generated.');
