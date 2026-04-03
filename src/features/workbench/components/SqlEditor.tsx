import { useRef } from 'react';

import Editor, { type OnMount } from '@monaco-editor/react';
import loader from '@monaco-editor/loader';
import * as monaco from 'monaco-editor/esm/vs/editor/editor.api';
import 'monaco-editor/esm/vs/basic-languages/sql/sql.contribution';
import editorWorker from 'monaco-editor/esm/vs/editor/editor.worker?worker';

import { markRendererPerformance } from '../../../shared/utils/performance.js';

self.MonacoEnvironment = {
  getWorker() {
    return new editorWorker();
  }
};

let loaderConfigured = false;

if (!loaderConfigured) {
  loader.config({ monaco });
  loaderConfigured = true;
}

interface SqlEditorProps {
  title: string;
  value: string;
  onChange?: (value: string) => void;
  readOnly?: boolean;
  theme: 'light' | 'dark';
  onReady?: () => void;
}

const baseOptions = {
  minimap: { enabled: false },
  scrollBeyondLastLine: false,
  lineNumbers: 'on' as const,
  folding: true,
  fontSize: 14,
  wordWrap: 'on' as const,
  automaticLayout: true,
  quickSuggestions: false,
  suggestOnTriggerCharacters: false,
  parameterHints: { enabled: false },
  occurrencesHighlight: 'off' as const,
  selectionHighlight: false,
  wordBasedSuggestions: 'off' as const,
  snippetSuggestions: 'none' as const,
  codeLens: false,
  links: false,
  hover: { enabled: true },
  contextmenu: true,
  scrollbar: {
    alwaysConsumeMouseWheel: false,
    useShadows: false
  }
};

export const SqlEditor = ({ title, value, onChange, readOnly = false, theme, onReady }: SqlEditorProps) => {
  const readyRef = useRef(false);

  const handleMount: OnMount = async () => {
    if (readyRef.current) {
      return;
    }

    readyRef.current = true;
    onReady?.();
    await markRendererPerformance({
      name: 'renderer:editor-mounted',
      detail: title
    });
  };

  return (
    <Editor
      height="100%"
      defaultLanguage="sql"
      path={readOnly ? 'mysql-output.sql' : 'oracle-input.sql'}
      keepCurrentModel
      value={value}
      onChange={(nextValue) => onChange?.(nextValue ?? '')}
      onMount={handleMount}
      theme={theme === 'dark' ? 'vs-dark' : 'vs'}
      options={{
        ...baseOptions,
        readOnly
      }}
    />
  );
};
