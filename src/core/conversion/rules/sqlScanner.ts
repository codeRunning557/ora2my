const isWordBoundary = (value: string | undefined): boolean =>
  value === undefined || !/[A-Za-z0-9_$]/.test(value);

export const findMatchingParen = (input: string, openIndex: number): number => {
  let depth = 0;
  let inSingleQuote = false;
  let inDoubleQuote = false;
  let inBacktick = false;

  for (let index = openIndex; index < input.length; index += 1) {
    const char = input[index];
    const previous = input[index - 1];

    if (char === "'" && !inDoubleQuote && !inBacktick && previous !== '\\') {
      inSingleQuote = !inSingleQuote;
      continue;
    }

    if (char === '"' && !inSingleQuote && !inBacktick && previous !== '\\') {
      inDoubleQuote = !inDoubleQuote;
      continue;
    }

    if (char === '`' && !inSingleQuote && !inDoubleQuote) {
      inBacktick = !inBacktick;
      continue;
    }

    if (inSingleQuote || inDoubleQuote || inBacktick) {
      continue;
    }

    if (char === '(') {
      depth += 1;
    } else if (char === ')') {
      depth -= 1;
      if (depth === 0) {
        return index;
      }
    }
  }

  return -1;
};

export const processNestedQueryBlocks = (
  input: string,
  transformQuery: (queryBlock: string) => string
): string => {
  let result = '';

  for (let index = 0; index < input.length; index += 1) {
    const char = input[index];

    if (char !== '(') {
      result += char;
      continue;
    }

    const endIndex = findMatchingParen(input, index);
    if (endIndex === -1) {
      result += char;
      continue;
    }

    const inner = input.slice(index + 1, endIndex);
    const nested = processNestedQueryBlocks(inner, transformQuery);
    const shouldTransform = /^\s*(SELECT|WITH)\b/i.test(inner.trim());
    result += `(${shouldTransform ? transformQuery(nested) : nested})`;
    index = endIndex;
  }

  return result;
};

export const splitTopLevel = (input: string, separator: string): string[] => {
  const parts: string[] = [];
  let current = '';
  let depth = 0;
  let inSingleQuote = false;
  let inDoubleQuote = false;
  let inBacktick = false;

  for (let index = 0; index < input.length; index += 1) {
    const char = input[index];
    const previous = input[index - 1];
    const nextSlice = input.slice(index, index + separator.length);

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
      } else if (depth === 0 && nextSlice === separator) {
        parts.push(current);
        current = '';
        index += separator.length - 1;
        continue;
      }
    }

    current += char;
  }

  parts.push(current);
  return parts;
};

export const findTopLevelClauseIndex = (
  input: string,
  clauses: string[],
  startIndex = 0
): { index: number; clause: string } | null => {
  let depth = 0;
  let inSingleQuote = false;
  let inDoubleQuote = false;
  let inBacktick = false;
  const normalizedClauses = clauses.map((clause) => clause.toUpperCase());

  for (let index = startIndex; index < input.length; index += 1) {
    const char = input[index];
    const previous = input[index - 1];

    if (char === "'" && !inDoubleQuote && !inBacktick && previous !== '\\') {
      inSingleQuote = !inSingleQuote;
      continue;
    }

    if (char === '"' && !inSingleQuote && !inBacktick && previous !== '\\') {
      inDoubleQuote = !inDoubleQuote;
      continue;
    }

    if (char === '`' && !inSingleQuote && !inDoubleQuote) {
      inBacktick = !inBacktick;
      continue;
    }

    if (inSingleQuote || inDoubleQuote || inBacktick) {
      continue;
    }

    if (char === '(') {
      depth += 1;
      continue;
    }

    if (char === ')') {
      depth -= 1;
      continue;
    }

    if (depth !== 0) {
      continue;
    }

    for (const clause of normalizedClauses) {
      if (input.slice(index, index + clause.length).toUpperCase() !== clause) {
        continue;
      }

      if (!isWordBoundary(input[index - 1]) || !isWordBoundary(input[index + clause.length])) {
        continue;
      }

      return {
        index,
        clause
      };
    }
  }

  return null;
};
