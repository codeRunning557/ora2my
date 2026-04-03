export interface HistoryRecord {
  id: string;
  inputSql: string;
  outputSql: string;
  createdAt: string;
  customRulesEnabled: boolean;
  summary: string;
}

export interface HistoryPage {
  items: HistoryRecord[];
  total: number;
  nextOffset: number | null;
}
