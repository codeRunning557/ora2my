import type { ReplacementRule, RuleSetExport } from '../shared/types/rules.js';

export const ruleStore = {
  list: (): Promise<ReplacementRule[]> => window.ora2my.rules.list(),
  save: (rules: ReplacementRule[]): Promise<ReplacementRule[]> => window.ora2my.rules.save(rules),
  import: (): Promise<ReplacementRule[]> => window.ora2my.rules.import(),
  export: (payload: RuleSetExport): Promise<boolean> => window.ora2my.rules.export(payload)
};
