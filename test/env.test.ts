import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import env from '../src/index';

let dir: string;
let originalCwd: string;
const setKeys: string[] = [];

/** Sets a process.env var and remembers it for cleanup. */
function setProcessEnv(key: string, value: string): void {
  process.env[key] = value;
  setKeys.push(key);
}

function writeEnvFile(name: string, content: string): void {
  writeFileSync(join(dir, name), content);
}

beforeEach(() => {
  originalCwd = process.cwd();
  dir = realpathSync(mkdtempSync(join(tmpdir(), 'da-ferreira-env-test-')));
  process.chdir(dir);
  env.reload();
});

afterEach(() => {
  process.chdir(originalCwd);
  for (const key of setKeys.splice(0)) {
    delete process.env[key];
  }
  env.reload();
  rmSync(dir, { recursive: true, force: true });
});

describe('magic access', () => {
  it('reads and casts values from the .env file', () => {
    writeEnvFile(
      '.env',
      [
        'DF_PORT=8080',
        'DF_DEBUG=true',
        'DF_OFF=(false)',
        'DF_NAME="app name"',
        'DF_NULL=null',
        'DF_EMPTY=empty',
        'DF_URL=postgres://user@host/db',
      ].join('\n'),
    );

    expect(env.DF_PORT).toBe(8080);
    expect(env.DF_DEBUG).toBe(true);
    expect(env.DF_OFF).toBe(false);
    expect(env.DF_NAME).toBe('app name');
    expect(env.DF_NULL).toBeUndefined();
    expect(env.DF_EMPTY).toBe('');
    expect(env.DF_URL).toBe('postgres://user@host/db');
  });

  it('supports bracket access identically to dot access', () => {
    writeEnvFile('.env', 'DF_BRACKET=42');
    expect(env['DF_BRACKET']).toBe(env.DF_BRACKET);
    expect(env['DF_BRACKET']).toBe(42);
  });

  it('returns undefined for missing variables without throwing', () => {
    expect(env.DF_DEFINITELY_MISSING).toBeUndefined();
  });

  it('casts values coming from process.env too', () => {
    setProcessEnv('DF_PROC_NUM', '42');
    setProcessEnv('DF_PROC_BOOL', 'true');
    expect(env.DF_PROC_NUM).toBe(42);
    expect(env.DF_PROC_BOOL).toBe(true);
  });

  it('does not throw when no .env file exists at all', () => {
    expect(env.DF_NO_FILE_AROUND).toBeUndefined();
    expect(env.get('DF_NO_FILE_AROUND', 'fallback')).toBe('fallback');
  });
});

describe('precedence and cascade', () => {
  it('process.env always wins over the .env file', () => {
    writeEnvFile('.env', 'DF_WINNER=file');
    setProcessEnv('DF_WINNER', 'process');
    expect(env.DF_WINNER).toBe('process');
  });

  it('never mutates process.env', () => {
    writeEnvFile('.env', 'DF_FILE_ONLY=value');
    expect(env.DF_FILE_ONLY).toBe('value');
    expect(process.env.DF_FILE_ONLY).toBeUndefined();
  });

  it('applies the cascade .env < .env.local < .env.[NODE_ENV]', () => {
    const previousNodeEnv = process.env.NODE_ENV;
    try {
      process.env.NODE_ENV = 'production';
      writeEnvFile('.env', 'DF_A=base\nDF_B=base\nDF_C=base');
      writeEnvFile('.env.local', 'DF_B=local\nDF_C=local');
      writeEnvFile('.env.production', 'DF_C=production');
      env.reload();

      expect(env.DF_A).toBe('base');
      expect(env.DF_B).toBe('local');
      expect(env.DF_C).toBe('production');
    } finally {
      process.env.NODE_ENV = previousNodeEnv;
      env.reload();
    }
  });
});

describe('get()', () => {
  it('returns the cast value when the key exists', () => {
    writeEnvFile('.env', 'DF_GET=123');
    expect(env.get('DF_GET')).toBe(123);
  });

  it('returns the default when the key is missing', () => {
    expect(env.get('DF_GET_MISSING', 'fallback')).toBe('fallback');
    expect(env.get('DF_GET_MISSING')).toBeUndefined();
  });

  it('returns the default when the value casts to null', () => {
    writeEnvFile('.env', 'DF_GET_NULL=null');
    expect(env.get('DF_GET_NULL', 'fallback')).toBe('fallback');
  });

  it('never throws, even for weird keys', () => {
    expect(env.get('', 'fallback')).toBe('fallback');
    expect(env.get('__proto__', 'fallback')).toBe('fallback');
  });
});

describe('required()', () => {
  it('returns the cast value when present (including falsy casts)', () => {
    writeEnvFile('.env', 'DF_REQ=false\nDF_REQ_ZERO=0');
    expect(env.required('DF_REQ')).toBe(false);
    expect(env.required('DF_REQ_ZERO')).toBe(0);
  });

  it('throws a descriptive error for missing variables', () => {
    expect(() => env.required('DF_REQ_MISSING')).toThrowError(/DF_REQ_MISSING/);
  });

  it('throws for empty and null values', () => {
    writeEnvFile('.env', 'DF_REQ_EMPTY=\nDF_REQ_NULL=null');
    expect(() => env.required('DF_REQ_EMPTY')).toThrowError(/DF_REQ_EMPTY/);
    expect(() => env.required('DF_REQ_NULL')).toThrowError(/DF_REQ_NULL/);
  });

  it('exposes name and code for programmatic handling', () => {
    let caught: any;
    try {
      env.required('DF_REQ_MISSING');
    } catch (error) {
      caught = error;
    }
    expect(caught.name).toBe('EnvRequiredError');
    expect(caught.code).toBe('ENV_VAR_REQUIRED');
  });
});

describe('has()', () => {
  it('returns true for a present, non-empty variable', () => {
    writeEnvFile('.env', 'DF_HAS=value\nDF_HAS_FALSE=false\nDF_HAS_ZERO=0');
    expect(env.has('DF_HAS')).toBe(true);
    expect(env.has('DF_HAS_FALSE')).toBe(true); // false is not "empty"
    expect(env.has('DF_HAS_ZERO')).toBe(true); // 0 is not "empty"
  });

  it('returns false for missing, empty, (empty) and null variables', () => {
    writeEnvFile('.env', 'DF_HAS_EMPTY=\nDF_HAS_KEYWORD=(empty)\nDF_HAS_NULL=null');
    expect(env.has('DF_HAS_MISSING')).toBe(false);
    expect(env.has('DF_HAS_EMPTY')).toBe(false);
    expect(env.has('DF_HAS_KEYWORD')).toBe(false);
    expect(env.has('DF_HAS_NULL')).toBe(false);
  });
});

describe('typed getters', () => {
  it('getString returns strings and stringifies cast values', () => {
    writeEnvFile('.env', 'DF_STR="quoted"\nDF_STR_NUM=8080');
    expect(env.getString('DF_STR')).toBe('quoted');
    expect(env.getString('DF_STR_NUM')).toBe('8080');
    expect(env.getString('DF_STR_MISSING', 'default')).toBe('default');
    expect(() => env.getString('DF_STR_MISSING')).toThrowError(/DF_STR_MISSING/);
  });

  it('getNumber parses numbers and applies defaults', () => {
    writeEnvFile('.env', 'DF_NUM=8080\nDF_NUM_QUOTED="42"\nDF_NUM_EXP=1e3');
    expect(env.getNumber('DF_NUM')).toBe(8080);
    expect(env.getNumber('DF_NUM_QUOTED')).toBe(42);
    expect(env.getNumber('DF_NUM_EXP')).toBe(1000);
    expect(env.getNumber('DF_NUM_MISSING', 3000)).toBe(3000);
    expect(() => env.getNumber('DF_NUM_MISSING')).toThrowError(/DF_NUM_MISSING/);
  });

  it('getBoolean accepts common boolean spellings', () => {
    writeEnvFile(
      '.env',
      ['DF_B1=true', 'DF_B2=1', 'DF_B3=yes', 'DF_B4=ON', 'DF_B5=false', 'DF_B6=0', 'DF_B7=off'].join('\n'),
    );
    expect(env.getBoolean('DF_B1')).toBe(true);
    expect(env.getBoolean('DF_B2')).toBe(true);
    expect(env.getBoolean('DF_B3')).toBe(true);
    expect(env.getBoolean('DF_B4')).toBe(true);
    expect(env.getBoolean('DF_B5')).toBe(false);
    expect(env.getBoolean('DF_B6')).toBe(false);
    expect(env.getBoolean('DF_B7')).toBe(false);
    expect(env.getBoolean('DF_B_MISSING', true)).toBe(true);
    expect(() => env.getBoolean('DF_B_MISSING')).toThrowError(/DF_B_MISSING/);
  });

  it('throws EnvCastError with name and code for uncastable values', () => {
    writeEnvFile('.env', 'DF_NOT_NUM=abc\nDF_NOT_BOOL=maybe');
    let caught: any;
    try {
      env.getNumber('DF_NOT_NUM');
    } catch (error) {
      caught = error;
    }
    expect(caught.name).toBe('EnvCastError');
    expect(caught.code).toBe('ENV_VAR_CAST');
    expect(() => env.getBoolean('DF_NOT_BOOL')).toThrowError(/DF_NOT_BOOL/);
  });
});

describe('errors never leak values', () => {
  it('required() error contains the key but no value', () => {
    // The only throwing paths for required() are missing/empty values, so
    // there is nothing to leak; assert the message shape stays key-only.
    let caught: any;
    try {
      env.required('DF_LEAK_MISSING');
    } catch (error) {
      caught = error;
    }
    expect(caught.message).toContain('DF_LEAK_MISSING');
    expect(caught.message).toMatch(/missing or empty/);
  });

  it('cast errors do not contain the (potentially secret) value', () => {
    const secret = 'super-secret-token-12345';
    writeEnvFile('.env', `DF_LEAKY=${secret}`);
    let caught: any;
    try {
      env.getNumber('DF_LEAKY');
    } catch (error) {
      caught = error;
    }
    expect(caught.message).toContain('DF_LEAKY');
    expect(caught.message).not.toContain(secret);
    expect(String(caught.stack)).not.toContain(secret);
  });
});

describe('security hardening', () => {
  it('blocks __proto__, constructor and prototype through the proxy', () => {
    expect(env.__proto__).toBeUndefined();
    expect(env.constructor).toBeUndefined();
    expect(env.prototype).toBeUndefined();
    expect('__proto__' in env).toBe(false);
    expect('constructor' in env).toBe(false);
  });

  it('a malicious .env file cannot pollute Object.prototype', () => {
    writeEnvFile('.env', '__proto__=polluted\nconstructor=bad\nprototype=bad\nDF_SAFE=ok');
    expect(env.DF_SAFE).toBe('ok');
    expect(({} as any).polluted).toBeUndefined();
    expect(Object.prototype).not.toHaveProperty('polluted');
  });

  it('the set trap blocks writes', () => {
    expect(() => {
      (env as any).DF_WRITE = 'nope';
    }).toThrow(TypeError);
    expect(process.env.DF_WRITE).toBeUndefined();
    expect(env.DF_WRITE).toBeUndefined();
  });

  it('delete and defineProperty are blocked too', () => {
    expect(() => {
      delete (env as any).DF_ANYTHING;
    }).toThrow(TypeError);
    expect(() => {
      Object.defineProperty(env, 'DF_DEFINED', { value: 1 });
    }).toThrow(TypeError);
  });

  it('has a null prototype and only exposes helpers when enumerated', () => {
    expect(Object.getPrototypeOf(env)).toBeNull();
    expect(Object.keys(env).sort()).toEqual([
      'get',
      'getBoolean',
      'getNumber',
      'getString',
      'has',
      'reload',
      'required',
    ]);
  });

  it('the in operator mirrors has()', () => {
    writeEnvFile('.env', 'DF_IN=1\nDF_IN_EMPTY=');
    expect('DF_IN' in env).toBe(true);
    expect('DF_IN_EMPTY' in env).toBe(false);
    expect('DF_IN_MISSING' in env).toBe(false);
    expect('get' in env).toBe(true); // helpers are visible
  });
});

describe('reload()', () => {
  it('caches the file until reload() is called', () => {
    writeEnvFile('.env', 'DF_RELOAD=one');
    expect(env.DF_RELOAD).toBe('one');

    writeEnvFile('.env', 'DF_RELOAD=two');
    expect(env.DF_RELOAD).toBe('one'); // still cached

    env.reload();
    expect(env.DF_RELOAD).toBe('two');
  });

  it('loads a single custom file when a path is given, replacing the cascade', () => {
    writeEnvFile('.env', 'DF_CUSTOM=no\nDF_ONLY_DOTENV=here');
    writeEnvFile('custom.env', 'DF_CUSTOM=yes');

    env.reload(join(dir, 'custom.env'));
    expect(env.DF_CUSTOM).toBe('yes');
    expect(env.DF_ONLY_DOTENV).toBeUndefined();

    // Relative paths resolve against process.cwd().
    env.reload('custom.env');
    expect(env.DF_CUSTOM).toBe('yes');

    // reload() with no argument restores the default cascade.
    env.reload();
    expect(env.DF_CUSTOM).toBe('no');
    expect(env.DF_ONLY_DOTENV).toBe('here');
  });

  it('rejects invalid custom paths', () => {
    expect(() => env.reload('')).toThrow(TypeError);
    expect(() => env.reload('   ')).toThrow(TypeError);
    expect(() => env.reload('bad\0path.env')).toThrow(TypeError);
  });
});
