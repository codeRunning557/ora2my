import fs from 'node:fs/promises';
import path from 'node:path';

import { app } from 'electron';

import type { PerformanceMarkPayload } from '../../src/shared/types/ipc.js';

let writeQueue = Promise.resolve();

const getLogFilePath = () => path.join(app.getPath('userData'), 'performance.log');

export const recordPerformanceMark = async (payload: PerformanceMarkPayload): Promise<void> => {
  const logEntry = JSON.stringify({
    ...payload,
    timestamp: new Date().toISOString(),
    processType: 'main',
    pid: process.pid
  });

  writeQueue = writeQueue
    .then(async () => {
      const filePath = getLogFilePath();
      await fs.mkdir(path.dirname(filePath), { recursive: true });
      await fs.appendFile(filePath, `${logEntry}\n`, 'utf8');
    })
    .catch(() => undefined);

  await writeQueue;
};
