import type { PerformanceMarkPayload } from '../types/ipc.js';

export const markRendererPerformance = async (payload: PerformanceMarkPayload): Promise<void> => {
  if (typeof window === 'undefined' || !window.ora2my) {
    return;
  }

  await window.ora2my.performance.mark(payload);
};
