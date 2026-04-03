import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

for (const target of ['dist', 'dist-electron', 'dist-electron-cjs']) {
  try {
    fs.rmSync(path.join(rootDir, target), {
      recursive: true,
      force: true,
      maxRetries: 5,
      retryDelay: 200
    });
  } catch {
    // Windows file locks can linger briefly; keep build moving when cleanup is best-effort.
  }
}
