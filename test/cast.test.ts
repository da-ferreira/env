import { describe, expect, it } from 'vitest';
import { castValue } from '../src/cast';

describe('castValue', () => {
  it('casts true/(true) to boolean true, case-insensitively', () => {
    expect(castValue('true')).toBe(true);
    expect(castValue('(true)')).toBe(true);
    expect(castValue('TRUE')).toBe(true);
    expect(castValue('True')).toBe(true);
  });

  it('casts false/(false) to boolean false', () => {
    expect(castValue('false')).toBe(false);
    expect(castValue('(false)')).toBe(false);
    expect(castValue('FALSE')).toBe(false);
  });

  it('casts null/(null) to undefined', () => {
    expect(castValue('null')).toBeUndefined();
    expect(castValue('(null)')).toBeUndefined();
    expect(castValue('NULL')).toBeUndefined();
  });

  it('casts empty/(empty) to the empty string', () => {
    expect(castValue('empty')).toBe('');
    expect(castValue('(empty)')).toBe('');
    expect(castValue('EMPTY')).toBe('');
  });

  it('casts pure numeric values to number', () => {
    expect(castValue('8080')).toBe(8080);
    expect(castValue('0')).toBe(0);
    expect(castValue('-42')).toBe(-42);
    expect(castValue('3.14')).toBe(3.14);
    expect(castValue('-0.5')).toBe(-0.5);
  });

  it('keeps numeric-looking values that do not round-trip as strings', () => {
    expect(castValue('007')).toBe('007'); // leading zeros (e.g. phone prefixes)
    expect(castValue('1e3')).toBe('1e3'); // exponent notation
    expect(castValue('1.50')).toBe('1.50'); // trailing zero
    expect(castValue('12345678901234567890123')).toBe('12345678901234567890123'); // precision loss
    expect(castValue('-0')).toBe('-0');
  });

  it('strips surrounding single or double quotes', () => {
    expect(castValue('"hello world"')).toBe('hello world');
    expect(castValue("'hello world'")).toBe('hello world');
    expect(castValue('"8080"')).toBe('8080'); // quoted numbers stay strings
  });

  it('does not strip mismatched or lone quotes', () => {
    expect(castValue('"unterminated')).toBe('"unterminated');
    expect(castValue('"')).toBe('"');
    expect(castValue('\'mixed"')).toBe('\'mixed"');
  });

  it('returns any other value untouched', () => {
    expect(castValue('postgres://user@host/db')).toBe('postgres://user@host/db');
    expect(castValue('some plain text')).toBe('some plain text');
    expect(castValue('')).toBe('');
  });

  it('returns undefined for undefined input', () => {
    expect(castValue(undefined)).toBeUndefined();
  });
});
