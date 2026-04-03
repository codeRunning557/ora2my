import { relayWheelToPage } from '../../../shared/utils/scroll.js';
import { RuleList } from './RuleList.js';
import type { RulePanelProps } from '../types.js';

export const RulePanel = ({
  customRulesEnabled,
  onCustomRulesEnabledChange,
  rules,
  onAddRule,
  onUpdateRule,
  onToggleRule,
  onMoveRule,
  onRemoveRule,
  onImportRules,
  onExportRules
}: RulePanelProps) => (
  <section className="extension-card extension-card--fixed extension-card--rules">
    <header className="panel-heading">
      <span>?????</span>
      <label className="toggle-line">
        <input
          checked={customRulesEnabled}
          onChange={(event) => void onCustomRulesEnabledChange(event.target.checked)}
          type="checkbox"
        />
        ??????
      </label>
    </header>

    <div className="extension-scrollable" onWheelCapture={(event) => relayWheelToPage(event)}>
      <p className="panel-description">
        ?????????????? SQL ??????? SQL ?????? Oracle ? MySQL ???????????
      </p>

      <div className="panel-actions panel-actions--compact">
        <button className="subtle-button button--small" onClick={() => void onAddRule()} type="button">
          ????
        </button>
        <button className="subtle-button button--small" onClick={() => void onImportRules()} type="button">
          ??
        </button>
        <button className="subtle-button button--small" onClick={() => void onExportRules()} type="button">
          ??
        </button>
      </div>

      <RuleList
        rules={rules}
        onUpdateRule={onUpdateRule}
        onToggleRule={onToggleRule}
        onMoveRule={onMoveRule}
        onRemoveRule={onRemoveRule}
      />
    </div>
  </section>
);
