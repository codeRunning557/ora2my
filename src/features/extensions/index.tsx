import { Suspense, lazy } from 'react';

import { relayWheelToPage } from '../../shared/utils/scroll.js';
import type { HistoryRecord } from '../../shared/types/history.js';
import type { AppTheme } from '../../shared/types/ipc.js';
import type { ReplacementRule } from '../../shared/types/rules.js';

const LazyRulePanel = lazy(async () => {
  const module = await import('../rules/components/RulePanel.js');
  return { default: module.RulePanel };
});

const LazyHistoryPanel = lazy(async () => {
  const module = await import('../history/components/HistoryPanel.js');
  return { default: module.HistoryPanel };
});

interface ExtensionsPanelProps {
  theme: AppTheme;
  onThemeChange: (theme: AppTheme) => void | Promise<void>;
  customRulesEnabled: boolean;
  onCustomRulesEnabledChange: (value: boolean) => void | Promise<void>;
  rules: ReplacementRule[];
  onAddRule: () => void | Promise<void>;
  onUpdateRule: (ruleId: string, patch: Partial<ReplacementRule>) => void | Promise<void>;
  onToggleRule: (ruleId: string) => void | Promise<void>;
  onMoveRule: (ruleId: string, direction: 'up' | 'down') => void | Promise<void>;
  onRemoveRule: (ruleId: string) => void | Promise<void>;
  onImportRules: () => void | Promise<void>;
  onExportRules: () => void | Promise<void>;
  history: HistoryRecord[];
  hasMoreHistory: boolean;
  isLoadingHistory: boolean;
  onLoadMoreHistory: () => void | Promise<void>;
  onSelectHistory: (record: HistoryRecord) => void;
  onDeleteHistory: (id: string) => void | Promise<void>;
  onClearHistory: () => void | Promise<void>;
}

const PanelFallback = ({ title }: { title: string }) => (
  <section className="extension-card extension-card--fixed extension-card--placeholder">
    <header className="panel-heading">
      <span>{title}</span>
    </header>
    <div className="extension-scrollable extension-scrollable--compact">
      <div className="panel-skeleton"></div>
      <div className="panel-skeleton panel-skeleton--short"></div>
      <div className="panel-skeleton"></div>
    </div>
  </section>
);

export const ExtensionsPanel = ({
  theme,
  onThemeChange,
  customRulesEnabled,
  onCustomRulesEnabledChange,
  rules,
  onAddRule,
  onUpdateRule,
  onToggleRule,
  onMoveRule,
  onRemoveRule,
  onImportRules,
  onExportRules,
  history,
  hasMoreHistory,
  isLoadingHistory,
  onLoadMoreHistory,
  onSelectHistory,
  onDeleteHistory,
  onClearHistory
}: ExtensionsPanelProps) => (
  <section className="extensions-grid">
    <section className="extension-card extension-card--fixed extension-card--settings">
      <header className="panel-heading">
        <span>????</span>
        <span>Theme</span>
      </header>
      <div
        className="extension-scrollable extension-scrollable--compact"
        onWheelCapture={(event) => relayWheelToPage(event)}
      >
        <div className="theme-switcher">
          <button
            className={`${theme === 'light' ? 'primary-button' : 'subtle-button'} button--small`}
            onClick={() => void onThemeChange('light')}
            type="button"
          >
            ??
          </button>
          <button
            className={`${theme === 'dark' ? 'primary-button' : 'subtle-button'} button--small`}
            onClick={() => void onThemeChange('dark')}
            type="button"
          >
            ??
          </button>
        </div>
        <p className="panel-description">??????????,Monaco ??????????????</p>
      </div>
    </section>

    <Suspense fallback={<PanelFallback title="?????" />}>
      <LazyRulePanel
        customRulesEnabled={customRulesEnabled}
        onCustomRulesEnabledChange={onCustomRulesEnabledChange}
        rules={rules}
        onAddRule={onAddRule}
        onUpdateRule={onUpdateRule}
        onToggleRule={onToggleRule}
        onMoveRule={onMoveRule}
        onRemoveRule={onRemoveRule}
        onImportRules={onImportRules}
        onExportRules={onExportRules}
      />
    </Suspense>

    <Suspense fallback={<PanelFallback title="????" />}>
      <LazyHistoryPanel
        history={history}
        hasMore={hasMoreHistory}
        isLoadingMore={isLoadingHistory}
        onLoadMore={onLoadMoreHistory}
        onSelectHistory={onSelectHistory}
        onDeleteHistory={onDeleteHistory}
        onClearHistory={onClearHistory}
      />
    </Suspense>
  </section>
);
