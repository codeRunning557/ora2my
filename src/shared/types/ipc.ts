import type { HistoryPage, HistoryRecord } from './history.js';
import type { ReplacementRule, RuleSetExport } from './rules.js';

export type AppTheme = 'light' | 'dark';
export type MenuAction = 'convert' | 'copy' | 'clear' | 'format';

export interface AppInfo {
  name: string;
  version: string;
}

export interface AppSettings {
  theme: AppTheme;
  customRulesEnabled: boolean;
}

export interface PerformanceMarkPayload {
  name: string;
  detail?: string;
  durationMs?: number;
}

export interface Ora2MyApi {
  app: {
    getInfo: () => Promise<AppInfo>;
    getScaleFactor: () => Promise<number>;
  };
  settings: {
    get: () => Promise<AppSettings>;
    setTheme: (theme: AppTheme) => Promise<AppSettings>;
    setCustomRulesEnabled: (value: boolean) => Promise<AppSettings>;
  };
  rules: {
    list: () => Promise<ReplacementRule[]>;
    save: (rules: ReplacementRule[]) => Promise<ReplacementRule[]>;
    import: () => Promise<ReplacementRule[]>;
    export: (payload: RuleSetExport) => Promise<boolean>;
  };
  history: {
    list: () => Promise<HistoryRecord[]>;
    listPage: (limit?: number, offset?: number) => Promise<HistoryPage>;
    add: (record: HistoryRecord) => Promise<HistoryRecord[]>;
    remove: (id: string) => Promise<HistoryRecord[]>;
    clear: () => Promise<HistoryRecord[]>;
  };
  clipboard: {
    writeText: (text: string) => Promise<void>;
  };
  performance: {
    mark: (payload: PerformanceMarkPayload) => Promise<void>;
  };
  onMenuAction: (callback: (action: MenuAction) => void) => () => void;
}

declare global {
  interface Window {
    ora2my: Ora2MyApi;
  }
}

export {};
