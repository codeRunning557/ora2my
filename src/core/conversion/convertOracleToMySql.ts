import { format } from 'sql-formatter';

import { applyDataTypeMappings } from './rules/dataTypes.js';
import { applyFunctionMappings } from './rules/functions.js';
import { applyIdentifierRules } from './rules/identifiers.js';
import { applySqlTextRules } from './rules/sqlText.js';
import { applySyntaxMappings } from './rules/syntax.js';
import type { ConversionAnnotation, ConversionOptions, ConversionResult } from './types.js';
import { validateOracleSql } from './validateOracleSql.js';

export const convertOracleToMySql = (
  inputSql: string,
  options: ConversionOptions = {}
): ConversionResult => {
  const normalizedInput = inputSql.replace(/\r\n/g, '\n').trim();
  const annotations: ConversionAnnotation[] = [];

  if (!normalizedInput) {
    return {
      outputSql: '',
      issues: [
        {
          severity: 'error',
          message: 'Please enter Oracle SQL to convert.',
          startLine: 1,
          startColumn: 1,
          endLine: 1,
          endColumn: 1,
          sourceFragment: ''
        }
      ],
      annotations,
      stats: {
        inputLineCount: 0,
        outputLineCount: 0,
        annotationCount: 0,
        activeRuleCount: 0
      },
      identifierPreserved: true
    };
  }

  const activeRules = options.applyCustomRules
    ? [...(options.identifierRules ?? [])].filter((rule) => rule.enabled).sort((left, right) => left.priority - right.priority)
    : [];

  const sqlTextRules = activeRules.filter((rule) => rule.scope === 'sql');
  const identifierRules = activeRules.filter((rule) => rule.scope !== 'sql');

  let outputSql = normalizedInput;

  if (sqlTextRules.length > 0) {
    outputSql = applySqlTextRules(outputSql, sqlTextRules, annotations);
  }

  outputSql = applySyntaxMappings(outputSql, annotations);
  outputSql = applyDataTypeMappings(outputSql, annotations);
  outputSql = applyFunctionMappings(outputSql, annotations);

  if (identifierRules.length > 0) {
    outputSql = applyIdentifierRules(outputSql, identifierRules, annotations);
  }

  if (options.preserveFormatting) {
    outputSql = format(outputSql, {
      language: 'mysql',
      keywordCase: 'upper',
      linesBetweenQueries: 1
    });
  }

  const issues = validateOracleSql(normalizedInput, outputSql);

  return {
    outputSql,
    issues,
    annotations: options.annotate === false ? [] : annotations,
    stats: {
      inputLineCount: normalizedInput.split('\n').length,
      outputLineCount: outputSql.split('\n').length,
      annotationCount: annotations.length,
      activeRuleCount: activeRules.length
    },
    identifierPreserved: activeRules.length === 0
  };
};
