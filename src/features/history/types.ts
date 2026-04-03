import type { HistoryRecord } from '../../shared/types/history.js';

export interface HistoryPanelProps {
  history: HistoryRecord[];
  hasMore: boolean;
  isLoadingMore: boolean;
  onLoadMore: () => void | Promise<void>;
  onSelectHistory: (record: HistoryRecord) => void;
  onDeleteHistory: (id: string) => void | Promise<void>;
  onClearHistory: () => void | Promise<void>;
}
