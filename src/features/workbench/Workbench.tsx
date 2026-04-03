import { EditorPane } from './components/EditorPane.js';
import { StatusBar } from './components/StatusBar.js';
import { Toolbar } from './components/Toolbar.js';
import { useWorkbench } from './hooks/useWorkbench.js';
import { relayWheelToPage } from '../../shared/utils/scroll.js';
import type { HistoryRecord } from '../../shared/types/history.js';
import type { ReplacementRule } from '../../shared/types/rules.js';

interface WorkbenchProps {
  theme: 'light' | 'dark';
  rules: ReplacementRule[];
  customRulesEnabled: boolean;
  externalInput: string | null;
  onExternalInputConsumed: () => void;
  onPersistHistory: (record: HistoryRecord) => void | Promise<void>;
  onPrimaryEditorReady?: () => void;
}

export const Workbench = ({
  theme,
  rules,
  customRulesEnabled,
  externalInput,
  onExternalInputConsumed,
  onPersistHistory,
  onPrimaryEditorReady
}: WorkbenchProps) => {
  const workbench = useWorkbench({
    customRulesEnabled,
    rules,
    externalInput,
    onExternalInputConsumed,
    onPersistHistory
  });

  return (
    <section className="workbench-panel">
      <Toolbar
        onConvert={() => void workbench.runConversion()}
        onCopy={() => void workbench.copyOutput()}
        onClear={workbench.clearAll}
        onFormatInput={() => void workbench.formatInput()}
        onFormatOutput={() => void workbench.formatOutput()}
        hasCopied={workbench.hasCopied}
      />

      <div className="editor-grid">
        <EditorPane
          title="Oracle SQL ??"
          value={workbench.inputSql}
          onChange={workbench.setInputSql}
          theme={theme}
          onReady={onPrimaryEditorReady}
        />
        <EditorPane title="MySQL SQL ??" value={workbench.outputSql} readOnly theme={theme} />
      </div>

      <div className="diagnostic-grid">
        <section className="diagnostic-panel diagnostic-panel--fixed">
          <header className="panel-heading">
            <span>????</span>
            <span>{workbench.issues.length}</span>
          </header>
          <div
            className="diagnostic-list diagnostic-list--scrollable"
            onWheelCapture={(event) => relayWheelToPage(event)}
          >
            {workbench.issues.length === 0 ? (
              <p className="empty-state">????????????</p>
            ) : (
              workbench.issues.map((issue, index) => (
                <article className="message-card danger-card" key={`${issue.message}-${index}`}>
                  <strong>{issue.message}</strong>
                  <span>
                    L{issue.startLine}:C{issue.startColumn}
                  </span>
                  <code>{issue.sourceFragment || 'n/a'}</code>
                </article>
              ))
            )}
          </div>
        </section>

        <section className="diagnostic-panel diagnostic-panel--fixed">
          <header className="panel-heading">
            <span>????</span>
            <span>{workbench.annotations.length}</span>
          </header>
          <div
            className="diagnostic-list diagnostic-list--scrollable"
            onWheelCapture={(event) => relayWheelToPage(event)}
          >
            {workbench.annotations.length === 0 ? (
              <p className="empty-state">????????????????</p>
            ) : (
              workbench.annotations.map((annotation, index) => (
                <article className="message-card" key={`${annotation.source}-${index}`}>
                  <strong>{annotation.detail}</strong>
                  <span>
                    {annotation.source} {'->'} {annotation.target}
                  </span>
                </article>
              ))
            )}
          </div>
        </section>
      </div>

      <StatusBar
        issues={workbench.issues}
        annotations={workbench.annotations}
        stats={workbench.stats}
        identifierPreserved={workbench.identifierPreserved}
      />
    </section>
  );
};
