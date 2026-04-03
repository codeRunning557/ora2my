import { createAnnotation } from '../annotations.js';
import type { ConversionAnnotation } from '../types.js';

const columnIdentifier = '(?:"[^"]+"|`[^`]+`|[A-Za-z_][\\w$#]*)';

const mapNumberType = (args: string | undefined): string => {
  if (!args) {
    return 'DECIMAL(38, 10)';
  }

  const parts = args
    .replace(/[()]/g, '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

  const precision = Number.parseInt(parts[0] ?? '38', 10);
  const scale = Number.parseInt(parts[1] ?? '0', 10);

  if (Number.isNaN(precision) || Number.isNaN(scale)) {
    return 'DECIMAL(38, 10)';
  }

  if (scale === 0) {
    if (precision <= 10) {
      return 'INT';
    }

    if (precision <= 19) {
      return 'BIGINT';
    }

    return `DECIMAL(${precision}, 0)`;
  }

  return `DECIMAL(${precision}, ${scale})`;
};

const replaceColumnType = (
  sql: string,
  type: string,
  mapper: (args: string | undefined) => string,
  annotations: ConversionAnnotation[]
): string => {
  const expression = new RegExp(
    `((?:^|,|\\()\\s*${columnIdentifier}\\s+)${type}(\\s*\\([^\\)]*\\))?`,
    'gim'
  );

  return sql.replace(expression, (_match, prefix: string, args: string | undefined) => {
    const replacement = mapper(args);
    annotations.push(createAnnotation('dataType', `${type}${args ?? ''}`, replacement, 'Map Oracle data type'));
    return `${prefix}${replacement}`;
  });
};

export const applyDataTypeMappings = (
  sql: string,
  annotations: ConversionAnnotation[]
): string => {
  let nextSql = sql;

  nextSql = replaceColumnType(nextSql, 'VARCHAR2', (args) => `VARCHAR${args ?? ''}`, annotations);
  nextSql = replaceColumnType(nextSql, 'NVARCHAR2', (args) => `NVARCHAR${args ?? ''}`, annotations);
  nextSql = replaceColumnType(nextSql, 'NUMBER', mapNumberType, annotations);
  nextSql = replaceColumnType(nextSql, 'DATE', () => 'DATETIME', annotations);
  nextSql = replaceColumnType(nextSql, 'TIMESTAMP', () => 'DATETIME', annotations);
  nextSql = replaceColumnType(nextSql, 'CLOB', () => 'LONGTEXT', annotations);
  nextSql = replaceColumnType(nextSql, 'BLOB', () => 'BLOB', annotations);

  return nextSql;
};
