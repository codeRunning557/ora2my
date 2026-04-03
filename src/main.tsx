import React from 'react';
import ReactDOM from 'react-dom/client';

import { App } from './app/App';
import { markRendererPerformance } from './shared/utils/performance.js';
import './styles/base.css';

void markRendererPerformance({ name: 'renderer:entry-created' });

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
