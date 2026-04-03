import type { HistoryPage, HistoryRecord } from '../shared/types/history.js';

export const historyStore = {
  list: (): Promise<HistoryRecord[]> => window.ora2my.history.list(),
  listPage: (limit?: number, offset?: number): Promise<HistoryPage> =>
    window.ora2my.history.listPage(limit, offset),
  add: (record: HistoryRecord): Promise<HistoryRecord[]> => window.ora2my.history.add(record),
  remove: (id: string): Promise<HistoryRecord[]> => window.ora2my.history.remove(id),
  clear: (): Promise<HistoryRecord[]> => window.ora2my.history.clear()
};
