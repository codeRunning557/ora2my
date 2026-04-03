import { Suspense, lazy, startTransition, useEffect, useMemo, useState } from 'react';

import appMark from '../assets/icons/app-mark.svg';
import { Workbench } from '../features/workbench/index.js';
import { createRule, moveRule, removeRule, toggleRule, updateRule } from '../features/rules/ruleEngine.js';
import { createRuleSetExport } from '../features/rules/ruleNormalizer.js';
import { APP_CONFIG } from '../shared/constants/app.js';
import { historyStore } from '../store/historyStore.js';
import { ruleStore } from '../store/ruleStore.js';
import { settingsStore } from '../store/settingsStore.js';
import { useTheme } from '../theme/useTheme.js';
import { markRendererPerformance } from '../shared/utils/performance.js';
import type { HistoryRecord } from '../shared/types/history.js';
import type { ReplacementRule } from '../shared/types/rules.js';

import '../styles/workbench.css';
import '../styles/app-shell.css';
import '../styles/monaco-overrides.css';
import '../theme/tokens.css';
import '../theme/light.css';
import '../theme/dark.css';

const LazyExtensionsPanel = lazy(async () => {
  const module = await import('../features/extensions/index.js');
  return { default: module.ExtensionsPanel };
});

const scheduleIdleTask = (callback: () => void, timeout = 600) => {
  const idleWindow = window as Window &
    typeof globalThis & {
      requestIdleCallback?: (callback: IdleRequestCallback, options?: IdleRequestOptions) => number;
      cancelIdleCallback?: (handle: number) => void;
    };

  if (typeof idleWindow.requestIdleCallback === 'function') {
    const idleId = idleWindow.requestIdleCallback(callback, { timeout });
    return () => idleWindow.cancelIdleCallback?.(idleId);
  }

  const timer = window.setTimeout(callback, 120);
  return () => window.clearTimeout(timer);
};

const ExtensionsFallback = () => (
  <section className="extensions-grid">
    {['????', '?????', '????'].map((title) => (
      <section className="extension-card extension-card--fixed extension-card--placeholder" key={title}>
        <header className="panel-heading">
          <span>{title}</span>
        </header>
        <div className="extension-scrollable extension-scrollable--compact">
          <div className="panel-skeleton"></div>
          <div className="panel-skeleton panel-skeleton--short"></div>
          <div className="panel-skeleton"></div>
        </div>
      </section>
    ))}
  </section>
);

export const App = () => {
  const { theme, hydrateTheme, setTheme } = useTheme();
  const [appInfo, setAppInfo] = useState<{ name: string; version: string }>({
    name: APP_CONFIG.name,
    version: APP_CONFIG.version
  });
  const [rules, setRules] = useState<ReplacementRule[]>([]);
  const [history, setHistory] = useState<HistoryRecord[]>([]);
  const [historyNextOffset, setHistoryNextOffset] = useState<number | null>(null);
  const [historyHasLoaded, setHistoryHasLoaded] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [customRulesEnabled, setCustomRulesEnabled] = useState(false);
  const [selectedHistoryInput, setSelectedHistoryInput] = useState<string | null>(null);
  const [coreReady, setCoreReady] = useState(false);
  const [primaryEditorReady, setPrimaryEditorReady] = useState(false);

  const activeRuleCount = useMemo(() => rules.filter((rule) => rule.enabled).length, [rules]);

  const loadHistoryPage = async (offset = 0, replace = false) => {
    setHistoryLoading(true);
    const startedAt = performance.now();
    const page = await historyStore.listPage(APP_CONFIG.historyPageSize, offset);

    startTransition(() => {
      setHistory((current) => (replace ? page.items : [...current, ...page.items]));
      setHistoryNextOffset(page.nextOffset);
      setHistoryHasLoaded(true);
      setHistoryLoading(false);
    });

    await markRendererPerformance({
      name: 'renderer:history-page-loaded',
      durationMs: Math.round((performance.now() - startedAt) * 100) / 100,
      detail: `count=${page.items.length}`
    });
  };

  useEffect(() => {
    void markRendererPerformance({ name: 'renderer:app-mounted' });

    const infoStartedAt = performance.now();
    void window.ora2my.app.getInfo().then(async (info) => {
      setAppInfo(info);
      await markRendererPerformance({
        name: 'renderer:app-info-loaded',
        durationMs: Math.round((performance.now() - infoStartedAt) * 100) / 100
      });
    });

    const settingsTimer = window.setTimeout(() => {
      const settingsStartedAt = performance.now();
      void settingsStore.get().then(async (settings) => {
        startTransition(() => {
          hydrateTheme(settings.theme);
          setCustomRulesEnabled(settings.customRulesEnabled);
          setCoreReady(true);
        });

        await markRendererPerformance({
          name: 'renderer:settings-loaded',
          durationMs: Math.round((performance.now() - settingsStartedAt) * 100) / 100
        });
      });
    }, 0);

    const cancelRulesTask = scheduleIdleTask(() => {
      const rulesStartedAt = performance.now();
      void ruleStore.list().then(async (nextRules) => {
        startTransition(() => {
          setRules(nextRules);
        });

        await markRendererPerformance({
          name: 'renderer:rules-loaded',
          durationMs: Math.round((performance.now() - rulesStartedAt) * 100) / 100,
          detail: `count=${nextRules.length}`
        });
      });
    });

    const cancelHistoryTask = scheduleIdleTask(() => {
      void loadHistoryPage(0, true);
    }, 900);

    return () => {
      window.clearTimeout(settingsTimer);
      cancelRulesTask();
      cancelHistoryTask();
    };
  }, []);

  const persistRules = async (nextRules: ReplacementRule[]) => {
    const startedAt = performance.now();
    const saved = await ruleStore.save(nextRules);
    setRules(saved);
    await markRendererPerformance({
      name: 'renderer:rules-saved',
      durationMs: Math.round((performance.now() - startedAt) * 100) / 100,
      detail: `count=${saved.length}`
    });
  };

  const refreshHistory = async () => {
    await loadHistoryPage(0, true);
  };

  const handleToggleRules = async (enabled: boolean) => {
    const settings = await settingsStore.setCustomRulesEnabled(enabled);
    setCustomRulesEnabled(settings.customRulesEnabled);
  };

  const startupSettled = coreReady && primaryEditorReady;

  return (
    <main className="app-shell">
      <div className={`startup-overlay ${startupSettled ? 'startup-overlay--hidden' : ''}`}>
        <div className="startup-overlay__panel">
          <div className="hero-badge">
            <img src={appMark} alt="" className="hero-logo" />
            <span>{appInfo.name}</span>
          </div>
          <h2>?????????</h2>
          <p>???????,???????????????????</p>
          <div className="startup-overlay__loader">
            <span className="startup-overlay__spinner"></span>
            <span>{startupSettled ? '??' : 'Loading workspace...'}</span>
          </div>
        </div>
      </div>

      <header className="hero-panel">
        <div className="hero-copy">
          <div className="hero-badge">
            <img src={appMark} alt="" className="hero-logo" />
            <span>{appInfo.name}</span>
          </div>
          <h1>Oracle {'->'} MySQL ?? SQL ?????</h1>
          <p>
            ??????? Oracle ? MySQL ?????,?????????????;???????????,?????????????
          </p>
        </div>
        <div className="hero-meta">
          <span>Version {appInfo.version}</span>
          <span>{activeRuleCount} active rules</span>
          <span>Windows Desktop</span>
        </div>
      </header>

      <Workbench
        theme={theme}
        rules={rules}
        customRulesEnabled={customRulesEnabled}
        externalInput={selectedHistoryInput}
        onExternalInputConsumed={() => setSelectedHistoryInput(null)}
        onPrimaryEditorReady={() => {
          if (!primaryEditorReady) {
            setPrimaryEditorReady(true);
            void markRendererPerformance({ name: 'renderer:primary-editor-ready' });
          }
        }}
        onPersistHistory={async (record) => {
          await historyStore.add(record);
          await refreshHistory();
        }}
      />

      <Suspense fallback={<ExtensionsFallback />}>
        <LazyExtensionsPanel
          theme={theme}
          onThemeChange={setTheme}
          customRulesEnabled={customRulesEnabled}
          onCustomRulesEnabledChange={handleToggleRules}
          rules={rules}
          onAddRule={() => persistRules([...rules, createRule(rules.length + 1)])}
          onUpdateRule={(ruleId, patch) => persistRules(updateRule(rules, ruleId, patch))}
          onToggleRule={(ruleId) => persistRules(toggleRule(rules, ruleId))}
          onMoveRule={(ruleId, direction) => persistRules(moveRule(rules, ruleId, direction))}
          onRemoveRule={(ruleId) => persistRules(removeRule(rules, ruleId))}
          onImportRules={async () => setRules(await ruleStore.import())}
          onExportRules={async () => {
            await ruleStore.export(createRuleSetExport(rules));
          }}
          history={history}
          hasMoreHistory={historyHasLoaded && historyNextOffset !== null}
          isLoadingHistory={historyLoading}
          onLoadMoreHistory={() => {
            if (historyLoading || historyNextOffset === null) {
              return Promise.resolve();
            }

            return loadHistoryPage(historyNextOffset);
          }}
          onSelectHistory={(record) => setSelectedHistoryInput(record.inputSql)}
          onDeleteHistory={async (id) => {
            await historyStore.remove(id);
            await refreshHistory();
          }}
          onClearHistory={async () => {
            await historyStore.clear();
            await refreshHistory();
          }}
        />
      </Suspense>
    </main>
  );
};
