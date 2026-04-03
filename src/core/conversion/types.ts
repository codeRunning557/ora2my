import type { ReplacementRule } from '../../shared/types/rules.js';

export type IssueSeverity = 'error' | 'warning';
export type AnnotationKind = 'dataType' | 'function' | 'syntax' | 'identifier';

export interface ConversionIssue {
  severity: IssueSeverity;
  message: string;
  startLine: number;
  startColumn: number;
  endLine: number;
  endColumn: number;
  sourceFragment: string;
}

export interface ConversionAnnotation {
  kind: AnnotationKind;
  source: string;
  target: string;
  detail: string;
}

export interface ConversionStats {
  inputLineCount: number;
  outputLineCount: number;
  annotationCount: number;
  activeRuleCount: number;
}

export interface ConversionOptions {
  annotate?: boolean;
  preserveFormatting?: boolean;
  applyCustomRules?: boolean;
  identifierRules?: ReplacementRule[];
}

export interface ConversionResult {
  outputSql: string;
  issues: ConversionIssue[];
  annotations: ConversionAnnotation[];
  stats: ConversionStats;
  identifierPreserved: boolean;
}
