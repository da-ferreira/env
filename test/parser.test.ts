import { describe, expect, it } from 'vitest';
import { parseEnv } from '../src/parser';

describe('parseEnv', () => {
  it('parses simple KEY=value pairs', () => {
    const out = parseEnv('FOO=bar\nBAZ=qux');
    expect(out.FOO).toBe('bar');
    expect(out.BAZ).toBe('qux');
  });

  it('tolerates spaces around = and around the value', () => {
    const out = parseEnv('FOO =  bar  ');
    expect(out.FOO).toBe('bar');
  });

  it('supports the optional export prefix', () => {
    const out = parseEnv('export FOO=bar');
    expect(out.FOO).toBe('bar');
  });

  it('handles CRLF line endings', () => {
    const out = parseEnv('FOO=bar\r\nBAZ=qux\r\n');
    expect(out.FOO).toBe('bar');
    expect(out.BAZ).toBe('qux');
  });

  it('skips blank lines and full-line comments', () => {
    const out = parseEnv('# comment\n\n   \nFOO=bar\n# other');
    expect(Object.keys(out)).toEqual(['FOO']);
  });

  it('strips inline comments on unquoted values (whitespace before #)', () => {
    const out = parseEnv('FOO=bar # comment\nHASH=#immediate');
    expect(out.FOO).toBe('bar');
    expect(out.HASH).toBe('');
  });

  it('keeps # that is not preceded by whitespace', () => {
    const out = parseEnv('PASSWORD=p#ss');
    expect(out.PASSWORD).toBe('p#ss');
  });

  it('keeps single-quoted values literal', () => {
    const out = parseEnv("FOO='  spaced # not comment \\n literal '");
    expect(out.FOO).toBe('  spaced # not comment \\n literal ');
  });

  it('expands escapes inside double quotes', () => {
    const out = parseEnv('FOO="line1\\nline2\\ttab \\"quoted\\" back\\\\slash"');
    expect(out.FOO).toBe('line1\nline2\ttab "quoted" back\\slash');
  });

  it('ignores trailing comments after a closing quote', () => {
    const out = parseEnv('FOO="bar" # comment\nBAZ=\'qux\' # comment');
    expect(out.FOO).toBe('bar');
    expect(out.BAZ).toBe('qux');
  });

  it('treats unterminated quotes as plain text', () => {
    const out = parseEnv('FOO="oops');
    expect(out.FOO).toBe('"oops');
  });

  it('parses empty values', () => {
    const out = parseEnv('FOO=');
    expect(out.FOO).toBe('');
  });

  it('keeps the last occurrence when a key repeats', () => {
    const out = parseEnv('FOO=first\nFOO=second');
    expect(out.FOO).toBe('second');
  });

  it('skips lines that are not valid assignments', () => {
    const out = parseEnv('no_equals_sign\n123KEY=x\n-BAD=y\nGOOD=z');
    expect(Object.keys(out)).toEqual(['GOOD']);
  });

  it('returns a null-prototype object and skips dangerous keys', () => {
    const out = parseEnv('__proto__=polluted\nconstructor=bad\nprototype=bad\nSAFE=ok');
    expect(Object.getPrototypeOf(out)).toBeNull();
    expect(Object.keys(out)).toEqual(['SAFE']);
    expect(({} as any).polluted).toBeUndefined();
  });
});
