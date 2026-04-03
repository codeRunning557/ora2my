import { useEffect, useState } from 'react';

import type { AppTheme } from '../shared/types/ipc.js';
import { settingsStore } from '../store/settingsStore.js';

export const useTheme = () => {
  const [theme, setThemeState] = useState<AppTheme>('dark');

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const hydrateTheme = (nextTheme: AppTheme) => {
    setThemeState(nextTheme);
  };

  const setTheme = async (nextTheme: AppTheme) => {
    setThemeState(nextTheme);
    const settings = await settingsStore.setTheme(nextTheme);
    setThemeState(settings.theme);
  };

  return { theme, hydrateTheme, setTheme };
};
