import type { ReplacementRule } from '../../shared/types/rules.js';

export const createRule = (priority: number): ReplacementRule => ({
  id: crypto.randomUUID(),
  name: `Rule ${priority}`,
  scope: 'table',
  mode: 'prefix',
  pattern: 'NEW_',
  replacement: '',
  enabled: true,
  priority
});

const normalizePriorities = (rules: ReplacementRule[]): ReplacementRule[] =>
  [...rules].map((rule, index) => ({
    ...rule,
    priority: index + 1
  }));

export const updateRule = (
  rules: ReplacementRule[],
  ruleId: string,
  patch: Partial<ReplacementRule>
): ReplacementRule[] =>
  normalizePriorities(
    rules.map((rule) => (rule.id === ruleId ? { ...rule, ...patch } : rule)).sort((a, b) => a.priority - b.priority)
  );

export const toggleRule = (rules: ReplacementRule[], ruleId: string): ReplacementRule[] =>
  updateRule(rules, ruleId, { enabled: !rules.find((rule) => rule.id === ruleId)?.enabled });

export const moveRule = (
  rules: ReplacementRule[],
  ruleId: string,
  direction: 'up' | 'down'
): ReplacementRule[] => {
  const sorted = [...rules].sort((a, b) => a.priority - b.priority);
  const index = sorted.findIndex((rule) => rule.id === ruleId);
  const swapIndex = direction === 'up' ? index - 1 : index + 1;

  if (index === -1 || swapIndex < 0 || swapIndex >= sorted.length) {
    return rules;
  }

  [sorted[index], sorted[swapIndex]] = [sorted[swapIndex], sorted[index]];
  return normalizePriorities(sorted);
};

export const removeRule = (rules: ReplacementRule[], ruleId: string): ReplacementRule[] =>
  normalizePriorities(rules.filter((rule) => rule.id !== ruleId).sort((a, b) => a.priority - b.priority));
