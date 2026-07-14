import { readFileSync } from 'fs';
import { isAbsolute, normalize, resolve } from 'path';
import { parseEnv } from './parser';

/** NODE_ENV must look like a plain name before it is used to build a filename. */
const SAFE_NODE_ENV = /^[A-Za-z0-9_.-]+$/;

/**
 * Validates and normalizes a custom .env path. Relative paths resolve against
 * `process.cwd()`; null bytes and empty strings are rejected.
 */
export function resolveEnvPath(custom: string): string {
  if (typeof custom !== 'string' || custom.trim() === '') {
    throw new TypeError('@da-ferreira/env: the .env path must be a non-empty string.');
  }
  if (custom.indexOf('\0') !== -1) {
    throw new TypeError('@da-ferreira/env: the .env path contains an invalid null byte.');
  }
  return isAbsolute(custom) ? normalize(custom) : resolve(process.cwd(), custom);
}

/**
 * Loads the .env cascade into a null-prototype store. With no custom path the
 * cascade is `.env` → `.env.local` → `.env.[NODE_ENV]`, later files overriding
 * earlier ones. Missing files are silently skipped.
 */
export function loadEnvFiles(customPath?: string): Record<string, string> {
  const store: Record<string, string> = Object.create(null);
  const files = customPath === undefined ? defaultCascade() : [resolveEnvPath(customPath)];

  for (const file of files) {
    const parsed = readEnvFile(file);
    if (parsed !== undefined) {
      Object.assign(store, parsed);
    }
  }

  return store;
}

function defaultCascade(): string[] {
  const cwd = process.cwd();
  const files = [resolve(cwd, '.env'), resolve(cwd, '.env.local')];

  const nodeEnv = process.env.NODE_ENV;
  if (typeof nodeEnv === 'string' && SAFE_NODE_ENV.test(nodeEnv)) {
    files.push(resolve(cwd, `.env.${nodeEnv}`));
  }

  return files;
}

function readEnvFile(file: string): Record<string, string> | undefined {
  let source: string;
  try {
    source = readFileSync(file, 'utf8');
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === 'ENOENT' || code === 'EISDIR' || code === 'ENOTDIR') {
      return undefined;
    }
    throw error;
  }
  return parseEnv(source);
}
