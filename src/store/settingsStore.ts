import type { AppSettings, AppTheme } from '../shared/types/ipc.js';

export const settingsStore = {
  get: (): Promise<AppSettings> => window.ora2my.settings.get(),
  setTheme: (theme: AppTheme): Promise<AppSettings> => window.ora2my.settings.setTheme(theme),
  setCustomRulesEnabled: (value: boolean): Promise<AppSettings> =>
    window.ora2my.settings.setCustomRulesEnabled(value)
};
