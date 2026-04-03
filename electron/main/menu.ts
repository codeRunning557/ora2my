import { BrowserWindow, Menu, type MenuItemConstructorOptions } from 'electron';

import type { MenuAction } from '../../src/shared/types/ipc.js';
import { SHORTCUTS } from './shortcuts.js';

export const installContextMenu = (window: BrowserWindow): void => {
  window.webContents.on('context-menu', (_event, params) => {
    const template: MenuItemConstructorOptions[] = [
      { role: 'undo', label: '??' },
      { role: 'redo', label: '??' },
      { type: 'separator' },
      { role: 'cut', label: '??', enabled: params.isEditable },
      { role: 'copy', label: '??', enabled: Boolean(params.selectionText) || params.isEditable },
      { role: 'paste', label: '??', enabled: params.isEditable },
      { type: 'separator' },
      { role: 'selectAll', label: '??' }
    ];

    Menu.buildFromTemplate(template).popup({ window });
  });
};

export const createAppMenu = (
  getWindow: () => BrowserWindow | null,
  onAction: (action: MenuAction) => void
): void => {
  const handle = (action: MenuAction) => () => onAction(action);

  const template: MenuItemConstructorOptions[] = [
    {
      label: '??',
      submenu: [{ role: 'quit', label: '??' }]
    },
    {
      label: '??',
      submenu: [
        { role: 'undo', label: '??' },
        { role: 'redo', label: '??' },
        { type: 'separator' },
        { role: 'cut', label: '??' },
        { role: 'copy', label: '??' },
        { role: 'paste', label: '??' },
        { role: 'selectAll', label: '??' }
      ]
    },
    {
      label: '??',
      submenu: [
        { label: '????', accelerator: SHORTCUTS.convert, click: handle('convert') },
        { label: '??? SQL', accelerator: SHORTCUTS.format, click: handle('format') },
        { label: '????', accelerator: SHORTCUTS.copy, click: handle('copy') },
        { label: '?????', accelerator: SHORTCUTS.clear, click: handle('clear') }
      ]
    },
    {
      label: '??',
      submenu: [
        { role: 'reload', label: '????' },
        { role: 'forceReload', label: '??????' },
        { role: 'toggleDevTools', label: '?????' },
        { type: 'separator' },
        { role: 'resetZoom', label: '????' },
        { role: 'zoomIn', label: '??' },
        { role: 'zoomOut', label: '??' },
        { type: 'separator' },
        { role: 'togglefullscreen', label: '??' }
      ]
    },
    {
      label: '??',
      submenu: [{ role: 'minimize', label: '???' }, { role: 'close', label: '??' }]
    }
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
  getWindow()?.setMenuBarVisibility(true);
};
