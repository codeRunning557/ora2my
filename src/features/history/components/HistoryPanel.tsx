import { relayWheelToPage } from '../../../shared/utils/scroll.js';
import type { HistoryPanelProps } from '../types.js';

export const HistoryPanel = ({
  history,
  hasMore,
  isLoadingMore,
  onLoadMore,
  onSelectHistory,
  onDeleteHistory,
  onClearHistory
}: HistoryPanelProps) => (
  <section className="extension-card extension-card--fixed extension-card--history">
    <header className="panel-heading">
      <span>????</span>
      <button className="subtle-button button--small" onClick={() => void onClearHistory()} type="button">
        ????
      </button>
    </header>

    <div className="extension-scrollable" onWheelCapture={(event) => relayWheelToPage(event)}>
      <div className="history-list history-list--compact">
        {history.length === 0 ? (
          <p className="empty-state">???????????? 200 ????</p>
        ) : (
          history.map((record) => (
            <article className="history-card history-card--compact" key={record.id}>
              <div className="history-meta">
                <strong className="history-summary">{record.summary || '??? SQL'}</strong>
                <span>{new Date(record.createdAt).toLocaleString()}</span>
              </div>
              <div className="history-actions">
                <button className="subtle-button button--small" onClick={() => onSelectHistory(record)} type="button">
                  ??
                </button>
                <button
                  className="ghost-button danger-button button--small"
                  onClick={() => void onDeleteHistory(record.id)}
                  type="button"
                >
                  ??
                </button>
              </div>
            </article>
          ))
        )}
      </div>

      {hasMore ? (
        <div className="history-load-more">
          <button
            className="subtle-button button--small"
            disabled={isLoadingMore}
            onClick={() => void onLoadMore()}
            type="button"
          >
            {isLoadingMore ? '???...' : '????'}
          </button>
        </div>
      ) : null}
    </div>
  </section>
);
