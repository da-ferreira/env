import { BLOCKED_KEYS } from './blocked-keys';

/**
 * Minimal, dependency-free .env parser.
 *
 * Supported syntax:
 * - `KEY=value` (spaces around `=` are tolerated)
 * - optional `export ` prefix
 * - full-line comments (`# ...`) and inline comments (` # ...`) on unquoted values
 * - single-quoted values (literal) and double-quoted values
 *   (with `\n`, `\r`, `\t`, `\\` and `\"` escapes)
 *
 * No eval / new Function anywhere; the result is a null-prototype object.
 */
export function parseEnv(source: string): Record<string, string> {
  const out: Record<string, string> = Object.create(null);

  for (const rawLine of source.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line === '' || line.startsWith('#')) {
      continue;
    }

    const match = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=(.*)$/.exec(line);
    if (match === null) {
      continue;
    }

    const key = match[1];
    if (key === undefined || BLOCKED_KEYS.has(key)) {
      continue;
    }

    out[key] = parseValue(match[2] ?? '');
  }

  return out;
}

function parseValue(input: string): string {
  const value = input.trim();
  if (value === '') {
    return '';
  }

  const quote = value.charAt(0);
  if (quote === '"' || quote === "'") {
    const closing = findClosingQuote(value, quote);
    if (closing !== -1) {
      const inner = value.slice(1, closing);
      return quote === '"' ? unescapeDoubleQuoted(inner) : inner;
    }
    // Unterminated quote: fall through and treat the value as plain text.
  }

  const comment = findInlineComment(value);
  return (comment === -1 ? value : value.slice(0, comment)).trimEnd();
}

function findClosingQuote(value: string, quote: string): number {
  for (let i = 1; i < value.length; i++) {
    const char = value.charAt(i);
    if (char === '\\' && quote === '"') {
      i++; // skip the escaped character inside double quotes
      continue;
    }
    if (char === quote) {
      return i;
    }
  }
  return -1;
}

function unescapeDoubleQuoted(inner: string): string {
  return inner.replace(/\\([\\"nrt])/g, (_full, code: string) => {
    switch (code) {
      case 'n':
        return '\n';
      case 'r':
        return '\r';
      case 't':
        return '\t';
      default:
        return code; // \\ and \"
    }
  });
}

/** A `#` starts an inline comment only at the start of the value or after whitespace. */
function findInlineComment(value: string): number {
  for (let i = 0; i < value.length; i++) {
    if (value.charAt(i) === '#' && (i === 0 || /\s/.test(value.charAt(i - 1)))) {
      return i;
    }
  }
  return -1;
}
