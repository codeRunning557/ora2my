import { createAnnotation } from '../annotations.js';
import type { ConversionAnnotation } from '../types.js';
import type { ReplacementRule } from '../../../shared/types/rules.js';

const applyRule = (value: string, rule: ReplacementRule): string => {
  if (rule.mode === 'prefix') {
    return `${rule.pattern}${value}`;
  }

  if (rule.mode === 'suffix') {
    return `${value}${rule.pattern}`;
  }

  if (rule.mode === 'remove') {
    return value.split(rule.pattern).join('');
  }

  try {
    return value.replace(new RegExp(rule.pattern, 'g'), rule.replacement);
  } catch {
    return value;
  }
};

export const applySqlTextRules = (
  sql: string,
  rules: ReplacementRule[],
  annotations: ConversionAnnotation[]
): string => {
  let nextSql = sql;

  for (const rule of rules) {
    const transformed = applyRule(nextSql, rule);

    if (transformed === nextSql) {
      continue;
    }

    annotations.push(
      createAnnotation(
        'syntax',
        rule.pattern,
        rule.mode === 'remove' ? '[deleted]' : rule.replacement || '[empty]',
        `Apply SQL text rule: ${rule.name}`
      )
    );

    nextSql = transformed;
  }

  return nextSql;
};
