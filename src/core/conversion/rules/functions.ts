import { createAnnotation } from '../annotations.js';
import type { ConversionAnnotation } from '../types.js';
import { findMatchingParen, splitTopLevel } from './sqlScanner.js';

const mapOracleDateFormat = (value: string): string => {
  const formatBody = value.slice(1, -1);
  const mapped = formatBody
    .replace(/HH24/gi, '%H')
    .replace(/YYYY/gi, '%Y')
    .replace(/MM/gi, '%m')
    .replace(/DD/gi, '%d')
    .replace(/MI/gi, '%i')
    .replace(/SS/gi, '%s');

  return `'${mapped}'`;
};

const convertFormatArgument = (value: string): string => {
  const trimmed = value.trim();
  return /^'[^']*'$/u.test(trimmed) ? mapOracleDateFormat(trimmed) : trimmed;
};

const looksLikeDateExpression = (value: string): boolean =>
  /\b(NOW\s*\(|CURRENT_TIMESTAMP|CURDATE\s*\(|DATE_ADD\s*\(|DATE_SUB\s*\(|STR_TO_DATE\s*\(|DATE_FORMAT\s*\()/i.test(value) ||
  /(?:^|\.)[A-Za-z_][\w$#]*(?:DATE|TIME|TIMESTAMP)\b/i.test(value.trim());

const transformFunctionCalls = (
  sql: string,
  functionName: string,
  transformer: (args: string[]) => string,
  annotations: ConversionAnnotation[],
  detail: string
): string => {
  const pattern = new RegExp(`\\b${functionName}\\b\\s*\\(`, 'gi');
  let cursor = 0;
  let result = '';
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(sql)) !== null) {
    const startIndex = match.index;
    const openIndex = startIndex + match[0].lastIndexOf('(');
    const closeIndex = findMatchingParen(sql, openIndex);

    if (closeIndex === -1) {
      continue;
    }

    const rawArguments = sql.slice(openIndex + 1, closeIndex);
    const args = splitTopLevel(rawArguments, ',').map((item) => item.trim());
    const replacement = transformer(args);
    const source = sql.slice(startIndex, closeIndex + 1);

    result += sql.slice(cursor, startIndex);
    result += replacement;

    if (replacement !== source) {
      annotations.push(createAnnotation('function', source, replacement, detail));
    }

    cursor = closeIndex + 1;
    pattern.lastIndex = cursor;
  }

  result += sql.slice(cursor);
  return result;
};

const replaceDecode = (sql: string, annotations: ConversionAnnotation[]): string =>
  transformFunctionCalls(
    sql,
    'DECODE',
    (args) => {
      if (args.length < 3) {
        return `DECODE(${args.join(', ')})`;
      }

      const [expression, ...rest] = args;
      const hasElse = rest.length % 2 === 1;
      const elseBranch = hasElse ? rest.at(-1) : undefined;
      const pairs = hasElse ? rest.slice(0, -1) : rest;
      const branches: string[] = [];

      for (let index = 0; index < pairs.length; index += 2) {
        branches.push(`WHEN ${pairs[index]} THEN ${pairs[index + 1]}`);
      }

      return `CASE ${expression} ${branches.join(' ')}${elseBranch ? ` ELSE ${elseBranch}` : ''} END`;
    },
    annotations,
    'Convert DECODE to CASE'
  );

const replaceNvl = (sql: string, annotations: ConversionAnnotation[]): string =>
  transformFunctionCalls(
    sql,
    'NVL',
    (args) => (args.length >= 2 ? `IFNULL(${args[0]}, ${args[1]})` : `NVL(${args.join(', ')})`),
    annotations,
    'Convert NVL to IFNULL'
  );

const replaceNvl2 = (sql: string, annotations: ConversionAnnotation[]): string =>
  transformFunctionCalls(
    sql,
    'NVL2',
    (args) =>
      args.length >= 3
        ? `IF(${args[0]} IS NOT NULL, ${args[1]}, ${args[2]})`
        : `NVL2(${args.join(', ')})`,
    annotations,
    'Convert NVL2 to IF'
  );

const replaceToDate = (sql: string, annotations: ConversionAnnotation[]): string =>
  transformFunctionCalls(
    sql,
    'TO_DATE',
    (args) => {
      if (args.length >= 2) {
        return `STR_TO_DATE(${args[0]}, ${convertFormatArgument(args[1])})`;
      }

      if (args.length === 1) {
        return `CAST(${args[0]} AS DATETIME)`;
      }

      return 'TO_DATE()';
    },
    annotations,
    'Convert TO_DATE to STR_TO_DATE'
  );

const replaceToChar = (sql: string, annotations: ConversionAnnotation[]): string =>
  transformFunctionCalls(
    sql,
    'TO_CHAR',
    (args) => {
      if (args.length >= 2) {
        return `DATE_FORMAT(${args[0]}, ${convertFormatArgument(args[1])})`;
      }

      if (args.length === 1) {
        return `CAST(${args[0]} AS CHAR)`;
      }

      return 'TO_CHAR()';
    },
    annotations,
    'Convert TO_CHAR to DATE_FORMAT'
  );

const replaceToNumber = (sql: string, annotations: ConversionAnnotation[]): string =>
  transformFunctionCalls(
    sql,
    'TO_NUMBER',
    (args) => (args.length >= 1 ? `CAST(${args[0]} AS SIGNED)` : 'TO_NUMBER()'),
    annotations,
    'Convert TO_NUMBER to CAST AS SIGNED'
  );

const replaceTrunc = (sql: string, annotations: ConversionAnnotation[]): string =>
  transformFunctionCalls(
    sql,
    'TRUNC',
    (args) => {
      if (args.length !== 1) {
        return `TRUNC(${args.join(', ')})`;
      }

      return looksLikeDateExpression(args[0]) ? `DATE(${args[0]})` : `TRUNCATE(${args[0]}, 0)`;
    },
    annotations,
    'Convert TRUNC to DATE or TRUNCATE'
  );

const replaceAddMonths = (sql: string, annotations: ConversionAnnotation[]): string =>
  transformFunctionCalls(
    sql,
    'ADD_MONTHS',
    (args) =>
      args.length >= 2 ? `DATE_ADD(${args[0]}, INTERVAL ${args[1]} MONTH)` : `ADD_MONTHS(${args.join(', ')})`,
    annotations,
    'Convert ADD_MONTHS to DATE_ADD'
  );

const replaceSubstr = (sql: string, annotations: ConversionAnnotation[]): string =>
  transformFunctionCalls(
    sql,
    'SUBSTR',
    (args) => `SUBSTRING(${args.join(', ')})`,
    annotations,
    'Convert SUBSTR to SUBSTRING'
  );

const replaceLength = (sql: string, annotations: ConversionAnnotation[]): string =>
  transformFunctionCalls(
    sql,
    'LENGTH',
    (args) => `CHAR_LENGTH(${args.join(', ')})`,
    annotations,
    'Convert LENGTH to CHAR_LENGTH'
  );

const replaceConcatOperator = (sql: string, annotations: ConversionAnnotation[]): string => {
  const concatPattern = /(?:'(?:''|[^'])*'|`[^`]+`|"[^"]+"|\([^()]*\)|[A-Za-z_][\w$#.]*\([^()]*\)|[A-Za-z_][\w$#.]*)(?:\s*\|\|\s*(?:'(?:''|[^'])*'|`[^`]+`|"[^"]+"|\([^()]*\)|[A-Za-z_][\w$#.]*\([^()]*\)|[A-Za-z_][\w$#.]*))+/g;

  return sql.replace(concatPattern, (match) => {
    const parts = splitTopLevel(match, '||').map((item) => item.trim()).filter(Boolean);
    if (parts.length < 2) {
      return match;
    }

    const replacement = `CONCAT(${parts.join(', ')})`;
    annotations.push(createAnnotation('function', match, replacement, 'Convert Oracle concatenation to CONCAT'));
    return replacement;
  });
};

export const applyFunctionMappings = (
  sql: string,
  annotations: ConversionAnnotation[]
): string => {
  let nextSql = sql;

  nextSql = nextSql.replace(/\bSYSDATE\b/gi, (match) => {
    annotations.push(createAnnotation('function', match, 'NOW()', 'Convert SYSDATE to NOW()'));
    return 'NOW()';
  });

  nextSql = nextSql.replace(/\bSYSTIMESTAMP\b/gi, (match) => {
    annotations.push(
      createAnnotation('function', match, 'CURRENT_TIMESTAMP', 'Convert SYSTIMESTAMP to CURRENT_TIMESTAMP')
    );
    return 'CURRENT_TIMESTAMP';
  });

  nextSql = replaceToDate(nextSql, annotations);
  nextSql = replaceToChar(nextSql, annotations);
  nextSql = replaceToNumber(nextSql, annotations);
  nextSql = replaceAddMonths(nextSql, annotations);
  nextSql = replaceNvl2(nextSql, annotations);
  nextSql = replaceNvl(nextSql, annotations);
  nextSql = replaceDecode(nextSql, annotations);
  nextSql = replaceTrunc(nextSql, annotations);
  nextSql = replaceSubstr(nextSql, annotations);
  nextSql = replaceLength(nextSql, annotations);
  nextSql = replaceConcatOperator(nextSql, annotations);

  return nextSql;
};
