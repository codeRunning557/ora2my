import type { ReplacementRule } from '../../shared/types/rules.js';

export interface RulePanelProps {
  customRulesEnabled: boolean;
  onCustomRulesEnabledChange: (value: boolean) => void | Promise<void>;
  rules: ReplacementRule[];
  onAddRule: () => void | Promise<void>;
  onUpdateRule: (ruleId: string, patch: Partial<ReplacementRule>) => void | Promise<void>;
  onToggleRule: (ruleId: string) => void | Promise<void>;
  onMoveRule: (ruleId: string, direction: 'up' | 'down') => void | Promise<void>;
  onRemoveRule: (ruleId: string) => void | Promise<void>;
  onImportRules: () => void | Promise<void>;
  onExportRules: () => void | Promise<void>;
}
