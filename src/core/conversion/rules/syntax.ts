import { createAnnotation } from '../annotations.js';
import type { ConversionAnnotation } from '../types.js';
import { findMatchingParen, findTopLevelClauseIndex } from './sqlScanner.js';

const identifier = '(?:"[^"]+"|`[^`]+`|[A-Za-z_][\\w$#]*)';

const splitTopLevelAndConditions = (value: string): string[] => {
  const parts: string[] = [];
  let current = '';
  let depth = 0;
  let inSingleQuote = false;
  let inDoubleQuote = false;
  let inBacktick = false;

  for (let index = 0; index < value.length; index += 1) {
    const char = value[index];
    const previous = value[index - 1];

    if (char === "'" && !inDoubleQuote && !inBacktick && previous !== '\\') {
      inSingleQuote = !inSingleQuote;
      current += char;
      continue;
    }

    if (char === '"' && !inSingleQuote && !inBacktick && previous !== '\\') {
      inDoubleQuote = !inDoubleQuote;
      current += char;
      continue;
    }

    if (char === '`' && !inSingleQuote && !inDoubleQuote) {
      inBacktick = !inBacktick;
      current += char;
      continue;
    }

    if (!inSingleQuote && !inDoubleQuote && !inBacktick) {
      if (char === '(') {
        depth += 1;
      } else if (char === ')') {
        depth -= 1;
      }

      if (
        depth === 0 &&
        value.slice(index, index + 3).toUpperCase() === 'AND' &&
        !/[A-Za-z0-9_$]/.test(value[index - 1] ?? '') &&
        !/[A-Za-z0-9_$]/.test(value[index + 3] ?? '')
      ) {
        if (current.trim()) {
          parts.push(current.trim());
        }
        current = '';
        index += 2;
        continue;
      }
    }

    current += char;
  }

  if (current.trim()) {
    parts.push(current.trim());
  }

  return parts;
};

const rebuildWhereClause = (conditions: string[]): string =>
  conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

const insertLimitAtQueryEnd = (queryBlock: string, limit: number, hadSemicolon: boolean): string => {
  const trimmedEnd = queryBlock.match(/\s*$/u)?.[0] ?? '';
  const body = queryBlock.slice(0, queryBlock.length - trimmedEnd.length).trimEnd();
  return `${body} LIMIT ${limit}${hadSemicolon ? ';' : ''}`;
};

const getRownumLimit = (condition: string): number | null => {
  const matched = condition.match(/^\s*ROWNUM\s*(<=|<|=)\s*(\d+)\s*;?\s*$/i);

  if (!matched) {
    return null;
  }

  const operator = matched[1];
  const rawLimit = Number.parseInt(matched[2], 10);

  if (Number.isNaN(rawLimit)) {
    return null;
  }

  if (operator === '<') {
    return Math.max(rawLimit - 1, 0);
  }

  return rawLimit;
};

const applyRownumConversionToQueryBlock = (
  sql: string,
  annotations: ConversionAnnotation[]
): string => {
  const whereClause = findTopLevelClauseIndex(sql, ['WHERE']);

  if (!whereClause) {
    return sql;
  }

  const whereContentStart = whereClause.index + whereClause.clause.length;
  const whereEndClause = findTopLevelClauseIndex(
    sql,
    ['GROUP BY', 'HAVING', 'ORDER BY', 'LIMIT', 'UNION', 'INTERSECT', 'MINUS'],
    whereContentStart
  );
  const whereContentEnd = whereEndClause?.index ?? sql.length;
  const whereContent = sql.slice(whereContentStart, whereContentEnd);
  const conditions = splitTopLevelAndConditions(whereContent);
  const keptConditions: string[] = [];
  const limits: number[] = [];
  const removedConditions: string[] = [];

  for (const condition of conditions) {
    const limit = getRownumLimit(condition);
    if (limit === null) {
      keptConditions.push(condition);
      continue;
    }

    limits.push(limit);
    removedConditions.push(condition);
  }

  if (limits.length === 0) {
    return sql;
  }

  const limit = Math.min(...limits);
  const prefix = sql.slice(0, whereClause.index);
  const suffix = sql.slice(whereContentEnd);
  const nextSql = insertLimitAtQueryEnd(
    `${prefix}${rebuildWhereClause(keptConditions)}${suffix}`,
    limit,
    /;\s*$/u.test(sql)
  );

  annotations.push(
    createAnnotation(
      'syntax',
      removedConditions.join(' AND '),
      `LIMIT ${limit}`,
      'Convert ROWNUM predicate to same-level LIMIT'
    )
  );

  return nextSql;
};

const applyRownumConversion = (sql: string, annotations: ConversionAnnotation[]): string => {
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
      ? applyRownumConversion(inner, annotations)
      : inner;

    result += `(${transformedInner})`;
    index = closeIndex;
  }

  return applyRownumConversionToQueryBlock(result, annotations);
};

const applySequenceConversion = (sql: string, annotations: ConversionAnnotation[]): string => {
  let nextSql = sql.replace(/\bDEFAULT\s+[A-Za-z_][\w$#]*\.NEXTVAL\b/gi, (match) => {
    annotations.push(
      createAnnotation('syntax', match, 'AUTO_INCREMENT', 'Convert sequence default to AUTO_INCREMENT')
    );
    return 'AUTO_INCREMENT';
  });

  nextSql = nextSql.replace(/CREATE\s+SEQUENCE[\s\S]*?;/gi, (match) => {
    annotations.push(
      createAnnotation(
        'syntax',
        'CREATE SEQUENCE',
        '-- sequence removed',
        'Standalone sequences must be migrated to AUTO_INCREMENT'
      )
    );
    return `-- ${match.trim()} removed; use AUTO_INCREMENT on target column;`;
  });

  return nextSql;
};

const applyQuoteConversion = (sql: string, annotations: ConversionAnnotation[]): string =>
  sql.replace(/"([^"]+)"/g, (_match, value: string) => {
    annotations.push(
      createAnnotation('syntax', `"${value}"`, `\`${value}\``, 'Convert double-quoted identifier to backticks')
    );
    return `\`${value}\``;
  });

const applyMergeIntoConversion = (sql: string, annotations: ConversionAnnotation[]): string => {
  const mergePattern = new RegExp(
    `MERGE\\s+INTO\\s+(${identifier})\\s+(${identifier})\\s+USING\\s+([\\s\\S]+?)\\s+(${identifier})\\s+ON\\s*\\(([\\s\\S]+?)\\)\\s+WHEN\\s+MATCHED\\s+THEN\\s+UPDATE\\s+SET\\s+([\\s\\S]+?)\\s+WHEN\\s+NOT\\s+MATCHED\\s+THEN\\s+INSERT\\s*\\(([^\\)]+)\\)\\s+VALUES\\s*\\(([^\\)]+)\\)\\s*;?`,
    'i'
  );

  const matched = sql.match(mergePattern);

  if (!matched) {
    return sql;
  }

  const [, targetTable, , usingSource, sourceAlias, , updateSet, insertColumns, insertValues] = matched;
  const cleanedUpdateSet = updateSet
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
    .map((item) => {
      const [leftSide] = item.split('=');
      const normalizedLeft = leftSide.trim().replace(/^\w+\./, '');
      return `${normalizedLeft} = VALUES(${normalizedLeft})`;
    })
    .join(', ');

  annotations.push(
    createAnnotation('syntax', 'MERGE INTO', 'ON DUPLICATE KEY UPDATE', 'Convert MERGE INTO to MySQL upsert')
  );

  return `INSERT INTO ${targetTable} (${insertColumns
    .split(',')
    .map((item) => item.trim())
    .join(', ')}) SELECT ${insertValues
    .split(',')
    .map((item) => item.trim())
    .join(', ')} FROM ${usingSource.trim()} ${sourceAlias} ON DUPLICATE KEY UPDATE ${cleanedUpdateSet};`;
};

export const applySyntaxMappings = (
  sql: string,
  annotations: ConversionAnnotation[]
): string => {
  let nextSql = sql;

  nextSql = applyQuoteConversion(nextSql, annotations);
  nextSql = applyMergeIntoConversion(nextSql, annotations);
  nextSql = applySequenceConversion(nextSql, annotations);
  nextSql = applyRownumConversion(nextSql, annotations);

  return nextSql;
};
