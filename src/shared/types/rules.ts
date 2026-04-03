export type RuleScope = 'table' | 'column' | 'alias' | 'sql';
export type RuleMode = 'prefix' | 'suffix' | 'remove' | 'regexReplace';

export interface ReplacementRule {
  id: string;
  name: string;
  scope: RuleScope;
  mode: RuleMode;
  pattern: string;
  replacement: string;
  enabled: boolean;
  priority: number;
}

export interface RuleSetExport {
  version: string;
  exportedAt: string;
  rules: ReplacementRule[];
}
