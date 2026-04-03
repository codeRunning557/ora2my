import fs from 'node:fs/promises';
import { performance } from 'node:perf_hooks';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import Store from 'electron-store';
import {
  BrowserWindow,
  app,
  clipboard,
  dialog,
  ipcMain,
  nativeTheme,
  screen,
  shell
} from 'electron';

import { APP_CONFIG } from '../../src/shared/constants/app.js';
import type { HistoryPage, HistoryRecord } from '../../src/shared/types/history.js';
import type {
  AppInfo,
  AppSettings,
  MenuAction,
  PerformanceMarkPayload
} from '../../src/shared/types/ipc.js';
import type { ReplacementRule, RuleSetExport } from '../../src/shared/types/rules.js';
import { createAppMenu, installContextMenu } from './menu.js';
import { recordPerformanceMark } from './performance.js';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(currentDir, '..', '..', '..');
const preloadPath = path.resolve(currentDir, '..', 'preload', 'index.cjs');
const isDev = !app.isPackaged;

type TypedStore<T extends object> = Store<T> & {
  get<K extends keyof T>(key: K): T[K];
  set<K extends keyof T>(key: K, value: T[K]): void;
  store: T;
};

interface StoreBundle {
  settings: TypedStore<AppSettings>;
  rules: TypedStore<{ rules: ReplacementRule[] }>;
  history: TypedStore<{ items: HistoryRecord[] }>;
}

let mainWindow: BrowserWindow | null = null;
let stores: StoreBundle | null = null;

const createStores = (): StoreBundle => ({
  settings: new Store<AppSettings>({
    name: 'settings',
    defaults: {
      theme: 'dark',
      customRulesEnabled: false
    }
  }) as TypedStore<AppSettings>,
  rules: new Store<{ rules: ReplacementRule[] }>({
    name: 'rules',
    defaults: {
      rules: []
    }
  }) as TypedStore<{ rules: ReplacementRule[] }>,
  history: new Store<{ items: HistoryRecord[] }>({
    name: 'history',
    defaults: {
      items: []
    }
  }) as TypedStore<{ items: HistoryRecord[] }>
});

const getStores = (): StoreBundle => {
  stores ??= createStores();
  return stores;
};

const getSplashHtml = (): string => {
  const markup = `<!DOCTYPE html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="Content-Security-Policy" content="default-src 'self' 'unsafe-inline' data:;" />
    <title>${APP_CONFIG.name}</title>
    <style>
      :root {
        color-scheme: dark;
      }

      * {
        box-sizing: border-box;
      }

      body {
        margin: 0;
        min-height: 100vh;
        display: grid;
        place-items: center;
        font-family: 'Segoe UI', 'Microsoft YaHei UI', sans-serif;
        background:
          radial-gradient(circle at top left, rgba(30, 144, 255, 0.22), transparent 28%),
          radial-gradient(circle at top right, rgba(56, 189, 248, 0.18), transparent 32%),
          linear-gradient(145deg, #09101b 0%, #0f1b2c 100%);
        color: #f4f7fb;
      }

      .shell {
        width: min(560px, calc(100vw - 64px));
        padding: 28px 30px;
        border-radius: 24px;
        border: 1px solid rgba(255, 255, 255, 0.1);
        background: rgba(10, 17, 29, 0.82);
        box-shadow: 0 24px 48px rgba(0, 0, 0, 0.28);
        backdrop-filter: blur(12px);
      }

      .badge {
        display: inline-flex;
        align-items: center;
        gap: 10px;
        padding: 8px 12px;
        border-radius: 999px;
        background: rgba(30, 144, 255, 0.16);
        border: 1px solid rgba(255, 255, 255, 0.1);
        font-weight: 600;
      }

      h1 {
        margin: 18px 0 8px;
        font-size: 30px;
      }

      p {
        margin: 0;
        color: rgba(244, 247, 251, 0.74);
        line-height: 1.7;
      }

      .loader {
        margin-top: 22px;
        display: flex;
        align-items: center;
        gap: 14px;
      }

      .spinner {
        width: 18px;
        height: 18px;
        border-radius: 50%;
        border: 2px solid rgba(255, 255, 255, 0.14);
        border-top-color: #4ea8ff;
        animation: spin 0.9s linear infinite;
      }

      @keyframes spin {
        to {
          transform: rotate(360deg);
        }
      }
    </style>
  </head>
  <body>
    <main class="shell">
      <div class="badge">${APP_CONFIG.name}</div>
      <h1>?????????</h1>
      <p>?????,?????????????????</p>
      <div class="loader">
        <div class="spinner"></div>
        <span>Preparing Oracle to MySQL workspace...</span>
      </div>
    </main>
  </body>
</html>`;

  return `data:text/html;charset=UTF-8,${encodeURIComponent(markup)}`;
};

const normalizeRules = (rules: ReplacementRule[]): ReplacementRule[] =>
  [...rules]
    .sort((left, right) => left.priority - right.priority)
    .map((rule, index) => ({
      ...rule,
      priority: index + 1
    }));

const saveRules = (rules: ReplacementRule[]): ReplacementRule[] => {
  const normalized = normalizeRules(rules);
  getStores().rules.set('rules', normalized);
  return normalized;
};

const saveHistory = (records: HistoryRecord[]): HistoryRecord[] => {
  const trimmed = records
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
    .slice(0, APP_CONFIG.historyLimit);

  getStores().history.set('items', trimmed);
  return trimmed;
};

const getHistoryPage = (limit: number = APP_CONFIG.historyPageSize, offset: number = 0): HistoryPage => {
  const items = getStores().history.get('items');
  const pageItems = items.slice(offset, offset + limit);
  const nextOffset = offset + limit < items.length ? offset + limit : null;

  return {
    items: pageItems,
    total: items.length,
    nextOffset
  };
};

const getAppInfo = (): AppInfo => ({
  name: APP_CONFIG.name,
  version: app.getVersion()
});

const sendMenuAction = (action: MenuAction): void => {
  mainWindow?.webContents.send('menu-action', action);
};

const scheduleStoreWarmup = (): void => {
  setTimeout(() => {
    const startedAt = performance.now();
    getStores();
    void recordPerformanceMark({
      name: 'main:stores-warmed',
      durationMs: Math.round((performance.now() - startedAt) * 100) / 100,
      detail: 'settings,rules,history'
    });
  }, APP_CONFIG.storeWarmupDelayMs);
};

const registerIpcHandlers = (): void => {
  ipcMain.handle('app:get-info', () => getAppInfo());

  ipcMain.handle('app:get-scale-factor', () => {
    if (!mainWindow) {
      return 1;
    }

    return screen.getDisplayMatching(mainWindow.getBounds()).scaleFactor;
  });

  ipcMain.handle('settings:get', () => getStores().settings.store);

  ipcMain.handle('settings:set-theme', (_event, theme: AppSettings['theme']) => {
    getStores().settings.set('theme', theme);
    nativeTheme.themeSource = theme;
    return getStores().settings.store;
  });

  ipcMain.handle('settings:set-custom-rules-enabled', (_event, value: boolean) => {
    getStores().settings.set('customRulesEnabled', value);
    return getStores().settings.store;
  });

  ipcMain.handle('rules:list', () => getStores().rules.get('rules'));
  ipcMain.handle('rules:save', (_event, rules: ReplacementRule[]) => saveRules(rules));

  ipcMain.handle('rules:import', async () => {
    const result = mainWindow
      ? await dialog.showOpenDialog(mainWindow, {
          title: 'Import rules',
          filters: [{ name: 'JSON', extensions: ['json'] }],
          properties: ['openFile']
        })
      : await dialog.showOpenDialog({
          title: 'Import rules',
          filters: [{ name: 'JSON', extensions: ['json'] }],
          properties: ['openFile']
        });

    if (result.canceled || result.filePaths.length === 0) {
      return getStores().rules.get('rules');
    }

    const content = await fs.readFile(result.filePaths[0], 'utf8');
    const parsed = JSON.parse(content) as RuleSetExport;
    return saveRules(Array.isArray(parsed.rules) ? parsed.rules : []);
  });

  ipcMain.handle('rules:export', async (_event, payload: RuleSetExport) => {
    const result = mainWindow
      ? await dialog.showSaveDialog(mainWindow, {
          title: 'Export rules',
          defaultPath: `ora2my-rules-${new Date().toISOString().slice(0, 10)}.json`,
          filters: [{ name: 'JSON', extensions: ['json'] }]
        })
      : await dialog.showSaveDialog({
          title: 'Export rules',
          defaultPath: `ora2my-rules-${new Date().toISOString().slice(0, 10)}.json`,
          filters: [{ name: 'JSON', extensions: ['json'] }]
        });

    if (result.canceled || !result.filePath) {
      return false;
    }

    await fs.writeFile(result.filePath, JSON.stringify(payload, null, 2), 'utf8');
    return true;
  });

  ipcMain.handle('history:list', () => getStores().history.get('items'));
  ipcMain.handle('history:list-page', (_event, limit?: number, offset?: number) =>
    getHistoryPage(limit, offset)
  );

  ipcMain.handle('history:add', (_event, record: HistoryRecord) => {
    const nextRecords = [
      record,
      ...getStores().history.get('items').filter((item: HistoryRecord) => item.id !== record.id)
    ];
    return saveHistory(nextRecords);
  });

  ipcMain.handle('history:remove', (_event, id: string) => {
    const nextRecords = getStores().history.get('items').filter((item: HistoryRecord) => item.id !== id);
    return saveHistory(nextRecords);
  });

  ipcMain.handle('history:clear', () => {
    getStores().history.set('items', []);
    return [];
  });

  ipcMain.handle('clipboard:write-text', (_event, text: string) => {
    clipboard.writeText(text);
  });

  ipcMain.handle('performance:mark', async (_event, payload: PerformanceMarkPayload) => {
    await recordPerformanceMark({
      ...payload,
      detail: payload.detail ? `renderer:${payload.detail}` : 'renderer'
    });
  });
};

const loadBusinessPage = async (window: BrowserWindow): Promise<void> => {
  const startedAt = performance.now();

  if (isDev) {
    await window.loadURL(APP_CONFIG.devServerUrl);
  } else {
    await window.loadFile(path.join(appRoot, 'dist', 'index.html'));
  }

  await recordPerformanceMark({
    name: 'main:business-page-loaded',
    durationMs: Math.round((performance.now() - startedAt) * 100) / 100
  });

  scheduleStoreWarmup();
};

const createMainWindow = async (): Promise<void> => {
  const startedAt = performance.now();

  mainWindow = new BrowserWindow({
    width: 1520,
    height: 960,
    minWidth: 1200,
    minHeight: 760,
    show: false,
    backgroundColor: '#0b111d',
    title: APP_CONFIG.name,
    webPreferences: {
      preload: preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
      spellcheck: false
    }
  });

  installContextMenu(mainWindow);

  mainWindow.on('closed', () => {
    if (mainWindow?.isDestroyed()) {
      mainWindow = null;
    }
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    void shell.openExternal(url);
    return { action: 'deny' };
  });

  await mainWindow.loadURL(getSplashHtml());
  mainWindow.show();

  await recordPerformanceMark({
    name: 'main:splash-shown',
    durationMs: Math.round((performance.now() - startedAt) * 100) / 100
  });

  setTimeout(() => {
    if (!mainWindow || mainWindow.isDestroyed()) {
      return;
    }

    void loadBusinessPage(mainWindow);
  }, 16);
};

app.whenReady().then(async () => {
  nativeTheme.themeSource = 'dark';

  await recordPerformanceMark({ name: 'main:app-ready' });
  registerIpcHandlers();
  await createMainWindow();
  createAppMenu(() => mainWindow, sendMenuAction);

  app.on('activate', async () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      await createMainWindow();
      createAppMenu(() => mainWindow, sendMenuAction);
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
