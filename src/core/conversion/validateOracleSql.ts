import nodeSqlParser from 'node-sql-parser';

import type { ConversionIssue } from './types.js';

const { Parser } = nodeSqlParser;
const parser = new Parser();

const createIssue = (
  message: string,
  sourceFragment: string,
  line = 1,
  column = 1,
  severity: ConversionIssue['severity'] = 'error'
): ConversionIssue => ({
  severity,
  message,
  startLine: line,
  startColumn: column,
  endLine: line,
  endColumn: column + Math.max(sourceFragment.length - 1, 0),
  sourceFragment
});

const findLineColumn = (input: string, index: number): { line: number; column: number } => {
  const sliced = input.slice(0, index);
  const lines = sliced.split('\n');
  return {
    line: lines.length,
    column: (lines.at(-1)?.length ?? 0) + 1
  };
};

const checkBalancedTokens = (sql: string): ConversionIssue[] => {
  const issues: ConversionIssue[] = [];
  const stack: string[] = [];
  let inSingleQuote = false;
  let inDoubleQuote = false;

  for (let index = 0; index < sql.length; index += 1) {
    const char = sql[index];

    if (char === "'" && !inDoubleQuote && sql[index - 1] !== '\\') {
      inSingleQuote = !inSingleQuote;
      continue;
    }

    if (char === '"' && !inSingleQuote) {
      inDoubleQuote = !inDoubleQuote;
      continue;
    }

    if (inSingleQuote || inDoubleQuote) {
      continue;
    }

    if (char === '(') {
      stack.push(char);
    } else if (char === ')') {
      if (stack.length === 0) {
        const { line, column } = findLineColumn(sql, index);
        issues.push(createIssue('??????????', ')', line, column));
      } else {
        stack.pop();
      }
    }
  }

  if (stack.length > 0) {
    issues.push(createIssue('?????????', '('));
  }

  if (inSingleQuote) {
    issues.push(createIssue('????????????', "'"));
  }

  if (inDoubleQuote) {
    issues.push(createIssue('?????????????', '"'));
  }

  return issues;
};

export const validateOracleSql = (sourceSql: string, mysqlCandidate: string): ConversionIssue[] => {
  const issues = checkBalancedTokens(sourceSql);

  try {
    parser.astify(mysqlCandidate, {
      database: 'MySQL',
      parseOptions: {
        includeLocations: true
      }
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'SQL ????';
    const location = (error as { location?: { start?: { line: number; column: number } } }).location;
    issues.push(
      createIssue(
        `??? SQL ????: ${message}`,
        mysqlCandidate.split('\n')[Math.max((location?.start?.line ?? 1) - 1, 0)] ?? '',
        location?.start?.line ?? 1,
        location?.start?.column ?? 1
      )
    );
  }

  return issues;
};
