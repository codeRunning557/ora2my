import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';

import type { HistoryPage, HistoryRecord } from '../../src/shared/types/history.js';
import type { MenuAction, Ora2MyApi, PerformanceMarkPayload } from '../../src/shared/types/ipc.js';
import type { ReplacementRule, RuleSetExport } from '../../src/shared/types/rules.js';

const api: Ora2MyApi = {
  app: {
    getInfo: () => ipcRenderer.invoke('app:get-info'),
    getScaleFactor: () => ipcRenderer.invoke('app:get-scale-factor')
  },
  settings: {
    get: () => ipcRenderer.invoke('settings:get'),
    setTheme: (theme) => ipcRenderer.invoke('settings:set-theme', theme),
    setCustomRulesEnabled: (value) =>
      ipcRenderer.invoke('settings:set-custom-rules-enabled', value)
  },
  rules: {
    list: () => ipcRenderer.invoke('rules:list'),
    save: (rules: ReplacementRule[]) => ipcRenderer.invoke('rules:save', rules),
    import: () => ipcRenderer.invoke('rules:import'),
    export: (payload: RuleSetExport) => ipcRenderer.invoke('rules:export', payload)
  },
  history: {
    list: () => ipcRenderer.invoke('history:list'),
    listPage: (limit?: number, offset?: number): Promise<HistoryPage> =>
      ipcRenderer.invoke('history:list-page', limit, offset),
    add: (record: HistoryRecord) => ipcRenderer.invoke('history:add', record),
    remove: (id: string) => ipcRenderer.invoke('history:remove', id),
    clear: () => ipcRenderer.invoke('history:clear')
  },
  clipboard: {
    writeText: (text: string) => ipcRenderer.invoke('clipboard:write-text', text)
  },
  performance: {
    mark: (payload: PerformanceMarkPayload) => ipcRenderer.invoke('performance:mark', payload)
  },
  onMenuAction: (callback: (action: MenuAction) => void) => {
    const listener = (_event: IpcRendererEvent, action: MenuAction) => {
      callback(action);
    };

    ipcRenderer.on('menu-action', listener);

    return () => {
      ipcRenderer.removeListener('menu-action', listener);
    };
  }
};

contextBridge.exposeInMainWorld('ora2my', api);
