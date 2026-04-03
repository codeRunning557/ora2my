import type { HistoryRecord } from '../../shared/types/history.js';

const summarizeSql = (sql: string): string =>
  sql
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 96);

export const createHistoryRecord = (
  inputSql: string,
  outputSql: string,
  customRulesEnabled: boolean
): HistoryRecord => ({
  id: crypto.randomUUID(),
  inputSql,
  outputSql,
  createdAt: new Date().toISOString(),
  customRulesEnabled,
  summary: summarizeSql(inputSql)
});
