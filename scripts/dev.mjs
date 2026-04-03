import http from 'node:http';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const toProcess = (command, args, env = {}) =>
  spawn(command, args, {
    cwd: rootDir,
    stdio: 'inherit',
    shell: process.platform === 'win32',
    env: {
      ...process.env,
      ...env
    }
  });

const childProcesses = [];

const waitForServer = async (url) => {
  const maxAttempts = 60;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const isReady = await new Promise((resolve) => {
      const request = http.get(url, (response) => {
        response.resume();
        resolve(true);
      });

      request.on('error', () => resolve(false));
    });

    if (isReady) {
      return;
    }

    await new Promise((resolve) => {
      setTimeout(resolve, 1000);
    });
  }

  throw new Error(`Vite dev server did not respond at ${url}`);
};

const start = async () => {
  const buildProcess = toProcess('npm', ['run', 'clean']);
  await new Promise((resolve, reject) => {
    buildProcess.on('exit', (code) => {
      if (code === 0) {
        resolve(undefined);
      } else {
        reject(new Error(`clean exited with code ${code}`));
      }
    });
  });

  const tscProcess = toProcess('npx', ['tsc', '-p', 'tsconfig.node.json', '--watch', '--preserveWatchOutput']);
  childProcesses.push(tscProcess);

  const preloadProcess = toProcess('npx', [
    'tsc',
    '-p',
    'tsconfig.preload.json',
    '--watch',
    '--preserveWatchOutput'
  ]);
  childProcesses.push(preloadProcess);

  const viteProcess = toProcess('npx', ['vite', '--host', '127.0.0.1', '--port', '5173']);
  childProcesses.push(viteProcess);

  await waitForServer('http://127.0.0.1:5173');

  const electronProcess = toProcess('npx', ['electron', '.'], {
    VITE_DEV_SERVER_URL: 'http://127.0.0.1:5173'
  });
  childProcesses.push(electronProcess);
};

const shutdown = () => {
  for (const child of childProcesses) {
    if (!child.killed) {
      child.kill();
    }
  }
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

void start();
