import path from 'node:path';
import { fileURLToPath } from 'node:url';

import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const rootDir = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
  base: './',
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(rootDir, 'src')
    }
  },
  build: {
    target: 'chrome134',
    outDir: 'dist',
    emptyOutDir: true,
    modulePreload: {
      polyfill: false
    },
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('react-dom') || id.includes(`${path.sep}react${path.sep}`)) {
            return 'react-vendor';
          }

          if (
            id.includes('monaco-editor') ||
            id.includes('@monaco-editor/react') ||
            id.includes('@monaco-editor/loader')
          ) {
            return 'monaco-editor';
          }

          if (id.includes('sql-formatter')) {
            return 'sql-formatter';
          }

          if (id.includes('node-sql-parser') || id.includes(`${path.sep}src${path.sep}core${path.sep}conversion${path.sep}`)) {
            return 'conversion-engine';
          }
        }
      }
    }
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true
  }
});
