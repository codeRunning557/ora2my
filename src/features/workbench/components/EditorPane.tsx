import { Suspense, lazy, useEffect, useState } from 'react';

import { APP_CONFIG } from '../../../shared/constants/app.js';
import { relayWheelToPage } from '../../../shared/utils/scroll.js';

const LazySqlEditor = lazy(async () => {
  const module = await import('./SqlEditor.js');
  return { default: module.SqlEditor };
});

interface EditorPaneProps {
  title: string;
  value: string;
  onChange?: (value: string) => void;
  readOnly?: boolean;
  theme: 'light' | 'dark';
  onReady?: () => void;
}

const EditorPlaceholder = ({ title }: { title: string }) => (
  <div className="editor-placeholder" aria-label={`${title} loading`}>
    <div className="editor-placeholder__line editor-placeholder__line--short"></div>
    <div className="editor-placeholder__line"></div>
    <div className="editor-placeholder__line editor-placeholder__line--medium"></div>
    <div className="editor-placeholder__line editor-placeholder__line--short"></div>
  </div>
);

export const EditorPane = ({ title, value, onChange, readOnly = false, theme, onReady }: EditorPaneProps) => {
  const [shouldMountEditor, setShouldMountEditor] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setShouldMountEditor(true);
    }, APP_CONFIG.editorInitDelayMs);

    return () => {
      window.clearTimeout(timer);
    };
  }, []);

  return (
    <section className="editor-pane">
      <header className="panel-heading">
        <span>{title}</span>
        <span>{value.split('\n').length} lines</span>
      </header>
      <div
        className="editor-surface"
        onWheelCapture={(event) =>
          relayWheelToPage(event, {
            scrollTargetSelector: '.monaco-scrollable-element'
          })
        }
      >
        {shouldMountEditor ? (
          <Suspense fallback={<EditorPlaceholder title={title} />}>
            <LazySqlEditor
              title={title}
              value={value}
              onChange={onChange}
              readOnly={readOnly}
              theme={theme}
              onReady={onReady}
            />
          </Suspense>
        ) : (
          <EditorPlaceholder title={title} />
        )}
      </div>
    </section>
  );
};
