import { createAnnotation } from '../annotations.js';
import type { ConversionAnnotation } from '../types.js';
import type { ReplacementRule } from '../../../shared/types/rules.js';
import { findMatchingParen, findTopLevelClauseIndex } from './sqlScanner.js';

const reservedWords = new Set(
  [
    'SELECT',
    'FROM',
    'WHERE',
    'GROUP',
    'BY',
    'ORDER',
    'LIMIT',
    'INSERT',
    'INTO',
    'VALUES',
    'UPDATE',
    'SET',
    'DELETE',
    'CREATE',
    'TABLE',
    'PRIMARY',
    'KEY',
    'CONSTRAINT',
    'JOIN',
    'LEFT',
    'RIGHT',
    'INNER',
    'OUTER',
    'FULL',
    'CROSS',
    'ON',
    'AS',
    'CASE',
    'WHEN',
    'THEN',
    'ELSE',
    'END',
    'INT',
    'BIGINT',
    'VARCHAR',
    'NVARCHAR',
    'DATETIME',
    'LONGTEXT',
    'DECIMAL',
    'BLOB',
    'NOW',
    'IFNULL',
    'DATE_FORMAT',
    'STR_TO_DATE'
  ].map((item) => item.toUpperCase())
);

interface IdentifierSegment {
  wrapper: '`' | '"' | '';
  value: string;
}

const isIdentifierBoundary = (value: string | undefined): boolean =>
  value === undefined || !/[A-Za-z0-9_$#]/.test(value);

const startsIdentifier = (value: string | undefined): boolean =>
  value !== undefined && /[A-Za-z_`"]/.test(value);

const unwrapIdentifier = (token: string): { wrapper: '`' | '"' | ''; value: string } => {
  if ((token.startsWith('`') && token.endsWith('`')) || (token.startsWith('"') && token.endsWith('"'))) {
    return {
      wrapper: token[0] as '`' | '"',
      value: token.slice(1, -1)
    };
  }

  return {
    wrapper: '',
    value: token
  };
};

const wrapIdentifier = (wrapper: '`' | '"' | '', value: string): string =>
  wrapper ? `${wrapper}${value}${wrapper}` : value;

const parseQualifiedIdentifier = (token: string): IdentifierSegment[] => {
  const segments: IdentifierSegment[] = [];

  for (let index = 0; index < token.length; ) {
    const char = token[index];

    if (char === '.') {
      index += 1;
      continue;
    }

    if (char === '`' || char === '"') {
      const closeIndex = token.indexOf(char, index + 1);
      if (closeIndex === -1) {
        segments.push({ wrapper: '', value: token.slice(index) });
        break;
      }

      segments.push({
        wrapper: char as '`' | '"',
        value: token.slice(index + 1, closeIndex)
      });
      index = closeIndex + 1;
      continue;
    }

    const matched = token.slice(index).match(/^[A-Za-z_][\w$#]*/);
    if (!matched) {
      break;
    }

    segments.push({ wrapper: '', value: matched[0] });
    index += matched[0].length;
  }

  return segments;
};

const readQualifiedIdentifierToken = (
  input: string,
  startIndex: number
): { token: string; endIndex: number } | null => {
  let index = startIndex;

  while (index < input.length && /\s/.test(input[index])) {
    index += 1;
  }

  if (!startsIdentifier(input[index])) {
    return null;
  }

  const tokenStart = index;

  while (index < input.length) {
    const char = input[index];

    if (char === '`' || char === '"') {
      const closeIndex = input.indexOf(char, index + 1);
      if (closeIndex === -1) {
        break;
      }
      index = closeIndex + 1;
      continue;
    }

    if (/[A-Za-z0-9_$#.]/.test(char)) {
      index += 1;
      continue;
    }

    break;
  }

  return {
    token: input.slice(tokenStart, index),
    endIndex: index
  };
};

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

const rewrapQualifiedIdentifier = (value: string, segments: IdentifierSegment[]): string => {
  const transformedSegments = value.split('.');

  return transformedSegments
    .map((segment, index) => {
      const offset = Math.max(segments.length - transformedSegments.length, 0);
      const sourceWrapper = segments[Math.min(index + offset, segments.length - 1)]?.wrapper ?? '';
      return wrapIdentifier(sourceWrapper, segment);
    })
    .join('.');
};

const transformTableToken = (token: string, rules: ReplacementRule[]): string => {
  const segments = parseQualifiedIdentifier(token);
  const plainValue = segments.length > 0 ? segments.map((segment) => segment.value).join('.') : token;
  const transformed = rules.reduce((current, rule) => applyRule(current, rule), plainValue);
  return rewrapQualifiedIdentifier(transformed, segments);
};

const transformToken = (token: string, rules: ReplacementRule[]): string => {
  const { wrapper, value } = unwrapIdentifier(token);
  const transformed = rules.reduce((current, rule) => applyRule(current, rule), value);
  return wrapIdentifier(wrapper, transformed);
};

const transformFromClause = (
  clause: string,
  tableRules: ReplacementRule[],
  annotations: ConversionAnnotation[]
): string => {
  let result = '';
  let depth = 0;
  let inSingleQuote = false;
  let inDoubleQuote = false;
  let inBacktick = false;
  let expectTable = true;

  for (let index = 0; index < clause.length; index += 1) {
    const char = clause[index];
    const previous = clause[index - 1];

    if (char === "'" && !inDoubleQuote && !inBacktick && previous !== '\\') {
      inSingleQuote = !inSingleQuote;
      result += char;
      continue;
    }

    if (char === '"' && !inSingleQuote && !inBacktick && previous !== '\\') {
      inDoubleQuote = !inDoubleQuote;
      result += char;
      continue;
    }

    if (char === '`' && !inSingleQuote && !inDoubleQuote) {
      inBacktick = !inBacktick;
      result += char;
      continue;
    }

    if (inSingleQuote || inDoubleQuote || inBacktick) {
      result += char;
      continue;
    }

    if (char === '(') {
      depth += 1;
      if (expectTable) {
        const closeIndex = findMatchingParen(clause, index);
        if (closeIndex !== -1) {
          result += clause.slice(index, closeIndex + 1);
          index = closeIndex;
          expectTable = false;
          depth -= 1;
          continue;
        }
      }
      result += char;
      continue;
    }

    if (char === ')') {
      depth -= 1;
      result += char;
      continue;
    }

    if (depth === 0 && char === ',') {
      expectTable = true;
      result += char;
      continue;
    }

    if (depth === 0 && clause.slice(index, index + 4).toUpperCase() === 'JOIN' && isIdentifierBoundary(clause[index - 1]) && isIdentifierBoundary(clause[index + 4])) {
      result += clause.slice(index, index + 4);
      index += 3;
      expectTable = true;
      continue;
    }

    if (expectTable && startsIdentifier(char)) {
      const tokenInfo = readQualifiedIdentifierToken(clause, index);
      if (tokenInfo) {
        const transformed = transformTableToken(tokenInfo.token, tableRules);
        if (transformed !== tokenInfo.token) {
          annotations.push(createAnnotation('identifier', tokenInfo.token, transformed, 'Apply table rules'));
        }
        result += transformed;
        index = tokenInfo.endIndex - 1;
        expectTable = false;
        continue;
      }
    }

    if (!/\s/.test(char)) {
      expectTable = false;
    }

    result += char;
  }

  return result;
};

const transformFromClauses = (
  sql: string,
  tableRules: ReplacementRule[],
  annotations: ConversionAnnotation[]
): string => {
  let nextSql = '';
  let cursor = 0;

  while (cursor < sql.length) {
    const fromClause = findTopLevelClauseIndex(sql, ['FROM'], cursor);
    if (!fromClause) {
      nextSql += sql.slice(cursor);
      break;
    }

    const clauseStart = fromClause.index + fromClause.clause.length;
    const clauseEnd = findTopLevelClauseIndex(
      sql,
      ['WHERE', 'GROUP BY', 'HAVING', 'ORDER BY', 'LIMIT', 'UNION', 'INTERSECT', 'MINUS'],
      clauseStart
    )?.index ?? sql.length;

    nextSql += sql.slice(cursor, clauseStart);
    nextSql += transformFromClause(sql.slice(clauseStart, clauseEnd), tableRules, annotations);
    cursor = clauseEnd;
  }

  return nextSql;
};

const transformKeywordFollowers = (
  sql: string,
  tableRules: ReplacementRule[],
  annotations: ConversionAnnotation[]
): string =>
  sql.replace(
    /\b(UPDATE|INTO|TABLE|REFERENCES)\s+((?:`[^`]+`|"[^"]+"|[A-Za-z_][\w$#]*)(?:\.(?:`[^`]+`|"[^"]+"|[A-Za-z_][\w$#]*))*)/gi,
    (match, keyword: string, token: string) => {
      const transformed = transformTableToken(token, tableRules);
      if (transformed === token) {
        return match;
      }

      annotations.push(createAnnotation('identifier', token, transformed, 'Apply table rules'));
      return `${keyword} ${transformed}`;
    }
  );

const applyQualifiedReferenceTableRules = (
  sql: string,
  tableRules: ReplacementRule[],
  annotations: ConversionAnnotation[]
): string =>
  sql.replace(
    /((?:`[^`]+`|"[^"]+"|[A-Za-z_][\w$#]*)\.(?:`[^`]+`|"[^"]+"|[A-Za-z_][\w$#]*))\.((?:`[^`]+`|"[^"]+"|[A-Za-z_][\w$#]*))/g,
    (match, tableToken: string, columnToken: string) => {
      const transformedTable = transformTableToken(tableToken, tableRules);
      if (transformedTable === tableToken) {
        return match;
      }

      const transformed = `${transformedTable}.${columnToken}`;
      annotations.push(
        createAnnotation('identifier', `${tableToken}.${columnToken}`, transformed, 'Apply table rules to qualified column reference')
      );
      return transformed;
    }
  );

const applyAliasRules = (
  sql: string,
  aliasRules: ReplacementRule[],
  annotations: ConversionAnnotation[]
): string =>
  sql.replace(/\b(AS\s+)((?:`[^`]+`|"[^"]+"|[A-Za-z_][\w$#]*))/gi, (match, leading: string, token: string) => {
    const transformed = transformToken(token, aliasRules);
    if (transformed === token) {
      return match;
    }

    annotations.push(createAnnotation('identifier', token, transformed, 'Apply alias rules'));
    return `${leading}${transformed}`;
  });

const applyColumnRules = (
  sql: string,
  columnRules: ReplacementRule[],
  annotations: ConversionAnnotation[]
): string => {
  let nextSql = sql;

  nextSql = nextSql.replace(
    /((?:`[^`]+`|"[^"]+"|[A-Za-z_][\w$#]*)\.)((?:`[^`]+`|"[^"]+"|[A-Za-z_][\w$#]*))/g,
    (match, leading: string, token: string) => {
      const { value } = unwrapIdentifier(token);
      if (reservedWords.has(value.toUpperCase())) {
        return match;
      }

      const transformed = transformToken(token, columnRules);
      if (transformed === token) {
        return match;
      }

      annotations.push(createAnnotation('identifier', token, transformed, 'Apply column rules'));
      return `${leading}${transformed}`;
    }
  );

  nextSql = nextSql.replace(
    /(^|,|\()\s*((?:`[^`]+`|"[^"]+"|[A-Za-z_][\w$#]*))(?=\s+(?:INT|BIGINT|VARCHAR|NVARCHAR|DATETIME|LONGTEXT|DECIMAL|BLOB))/gim,
    (match, leading: string, token: string) => {
      const transformed = transformToken(token, columnRules);
      if (transformed === token) {
        return match;
      }

      annotations.push(createAnnotation('identifier', token, transformed, 'Apply column definition rules'));
      return `${leading} ${transformed}`;
    }
  );

  return nextSql;
};

const applyIdentifierRulesToQueryBlock = (
  sql: string,
  tableRules: ReplacementRule[],
  aliasRules: ReplacementRule[],
  columnRules: ReplacementRule[],
  annotations: ConversionAnnotation[]
): string => {
  let nextSql = sql;

  if (tableRules.length > 0) {
    nextSql = transformFromClauses(nextSql, tableRules, annotations);
    nextSql = transformKeywordFollowers(nextSql, tableRules, annotations);
    nextSql = applyQualifiedReferenceTableRules(nextSql, tableRules, annotations);
  }

  if (aliasRules.length > 0) {
    nextSql = applyAliasRules(nextSql, aliasRules, annotations);
  }

  if (columnRules.length > 0) {
    nextSql = applyColumnRules(nextSql, columnRules, annotations);
  }

  return nextSql;
};

export const applyIdentifierRules = (
  sql: string,
  rules: ReplacementRule[],
  annotations: ConversionAnnotation[]
): string => {
  const activeRules = [...rules].filter((rule) => rule.enabled).sort((left, right) => left.priority - right.priority);

  if (activeRules.length === 0) {
    return sql;
  }

  const tableRules = activeRules.filter((rule) => rule.scope === 'table');
  const aliasRules = activeRules.filter((rule) => rule.scope === 'alias');
  const columnRules = activeRules.filter((rule) => rule.scope === 'column');

  let result = '';

  for (let index = 0; index < sql.length; index += 1) {
    const char = sql[index];

    if (char !== '(') {
      result += char;
      continue;
    }

    const closeIndex = findMatchingParen(sql, index);
    if (closeIndex === -1) {
      result += char;
      continue;
    }

    const inner = sql.slice(index + 1, closeIndex);
    const transformedInner = /^\s*(SELECT|WITH)\b/i.test(inner.trim())
      ? applyIdentifierRules(inner, activeRules, annotations)
      : inner;

    result += `(${transformedInner})`;
    index = closeIndex;
  }

  return applyIdentifierRulesToQueryBlock(result, tableRules, aliasRules, columnRules, annotations);
};
