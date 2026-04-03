import type { ReplacementRule, RuleSetExport } from '../../shared/types/rules.js';

export const normalizeRules = (rules: ReplacementRule[]): ReplacementRule[] =>
  [...rules]
    .sort((left, right) => left.priority - right.priority)
    .map((rule, index) => ({
      ...rule,
      priority: index + 1
    }));

export const createRuleSetExport = (rules: ReplacementRule[]): RuleSetExport => ({
  version: '1.0.0',
  exportedAt: new Date().toISOString(),
  rules: normalizeRules(rules)
});
