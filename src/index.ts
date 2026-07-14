import { castValue } from './cast';
import type { EnvValue } from './cast';
import { BLOCKED_KEYS } from './blocked-keys';
import { loadEnvFiles, resolveEnvPath } from './loader';

export type { EnvValue };

/**
 * The public surface of the default export: a read-only proxy over the
 * process environment plus the .env cascade, with typed helper methods.
 *
 * Magic access (`env.SOME_VAR`) is typed as `any` on purpose — the runtime
 * cast decides between string/number/boolean/undefined. Use the typed
 * getters (`getString`/`getNumber`/`getBoolean`) when you want strictness.
 */
export interface Env {
  /** Cast value of `key`, or `defaultValue` when missing/null. Never throws. */
  get(key: string, defaultValue?: unknown): unknown;
  /** Cast value of `key`; throws `EnvRequiredError` (key name only, never the value) when missing or empty. */
  required(key: string): unknown;
  /** `true` when the variable exists and is not empty. */
  has(key: string): boolean;
  /** String value; `defaultValue` when missing, otherwise throws `EnvCastError`. */
  getString(key: string, defaultValue?: string): string;
  /** Number value; `defaultValue` when missing/empty, throws `EnvCastError` when not castable. */
  getNumber(key: string, defaultValue?: number): number;
  /** Boolean value (`true/false/1/0/yes/no/on/off`); `defaultValue` when missing/empty, throws `EnvCastError` when not castable. */
  getBoolean(key: string, defaultValue?: boolean): boolean;
  /** Drops the internal cache and re-reads the cascade — or a single custom file when `path` is given. */
  reload(path?: string): void;
  readonly [key: string]: any;
}

// The error classes are intentionally NOT exported: the module must have a
// single default export so `require()` returns the proxy itself, not a
// wrapper object. Identify errors via `error.name` / `error.code`.

/** Thrown by `required()`. Carries the key name only — never the value. */
class EnvRequiredError extends Error {
  readonly code = 'ENV_VAR_REQUIRED';

  constructor(key: string) {
    super(`Environment variable "${key}" is required, but it is missing or empty.`);
    this.name = 'EnvRequiredError';
  }
}

/** Thrown by the typed getters. Carries the key name only — never the value. */
class EnvCastError extends Error {
  readonly code = 'ENV_VAR_CAST';

  constructor(key: string, expected: 'string' | 'number' | 'boolean', missing: boolean) {
    super(
      missing
        ? `Environment variable "${key}" is missing or empty and no default value was provided (expected ${expected}).`
        : `Environment variable "${key}" cannot be cast to ${expected} (its value is intentionally omitted from this message).`,
    );
    this.name = 'EnvCastError';
  }
}

let cache: Record<string, string> | null = null;
let customPath: string | undefined;

function fileStore(): Record<string, string> {
  if (cache === null) {
    cache = loadEnvFiles(customPath);
  }
  return cache;
}

/**
 * Raw string value for a key. Variables already set on `process.env` always
 * win over the .env files; `process.env` itself is never mutated.
 */
function rawValue(key: string): string | undefined {
  if (typeof key !== 'string' || BLOCKED_KEYS.has(key)) {
    return undefined;
  }
  const fromProcess = process.env[key];
  if (fromProcess !== undefined) {
    return fromProcess;
  }
  return fileStore()[key];
}

function assertKey(key: string, caller: string): void {
  if (typeof key !== 'string' || key === '') {
    throw new TypeError(`@da-ferreira/env: ${caller}() expects a non-empty string key.`);
  }
}

function get(key: string, defaultValue?: unknown): unknown {
  if (typeof key !== 'string' || key === '') {
    return defaultValue;
  }
  const value = castValue(rawValue(key));
  return value === undefined ? defaultValue : value;
}

function required(key: string): unknown {
  assertKey(key, 'required');
  const value = castValue(rawValue(key));
  if (value === undefined || value === '') {
    throw new EnvRequiredError(key);
  }
  return value;
}

function has(key: string): boolean {
  if (typeof key !== 'string' || key === '') {
    return false;
  }
  const value = castValue(rawValue(key));
  return value !== undefined && value !== '';
}

function getString(key: string, defaultValue?: string): string {
  assertKey(key, 'getString');
  const value = castValue(rawValue(key));
  if (value === undefined) {
    if (defaultValue !== undefined) {
      return defaultValue;
    }
    throw new EnvCastError(key, 'string', true);
  }
  return typeof value === 'string' ? value : String(value);
}

function getNumber(key: string, defaultValue?: number): number {
  assertKey(key, 'getNumber');
  const value = castValue(rawValue(key));
  if (value === undefined || value === '') {
    if (defaultValue !== undefined) {
      return defaultValue;
    }
    throw new EnvCastError(key, 'number', true);
  }
  if (typeof value === 'number') {
    return value;
  }
  if (typeof value === 'string') {
    const parsed = Number(value);
    if (value.trim() !== '' && Number.isFinite(parsed)) {
      return parsed;
    }
  }
  throw new EnvCastError(key, 'number', false);
}

const TRUE_STRINGS: ReadonlySet<string> = new Set(['true', '1', 'yes', 'on']);
const FALSE_STRINGS: ReadonlySet<string> = new Set(['false', '0', 'no', 'off']);

function getBoolean(key: string, defaultValue?: boolean): boolean {
  assertKey(key, 'getBoolean');
  const value = castValue(rawValue(key));
  if (value === undefined || value === '') {
    if (defaultValue !== undefined) {
      return defaultValue;
    }
    throw new EnvCastError(key, 'boolean', true);
  }
  if (typeof value === 'boolean') {
    return value;
  }
  if (value === 1) {
    return true;
  }
  if (value === 0) {
    return false;
  }
  if (typeof value === 'string') {
    const lowered = value.toLowerCase();
    if (TRUE_STRINGS.has(lowered)) {
      return true;
    }
    if (FALSE_STRINGS.has(lowered)) {
      return false;
    }
  }
  throw new EnvCastError(key, 'boolean', false);
}

function reload(path?: string): void {
  // Validate eagerly so a bad path fails at reload() time, not on next access.
  customPath = path === undefined ? undefined : resolveEnvPath(path);
  cache = null;
}

const helpers: Record<PropertyKey, unknown> = Object.create(null);
helpers.get = get;
helpers.required = required;
helpers.has = has;
helpers.getString = getString;
helpers.getNumber = getNumber;
helpers.getBoolean = getBoolean;
helpers.reload = reload;
Object.freeze(helpers);

const READ_ONLY = 'is read-only; assign to process.env directly if you really need to mutate the environment';

/**
 * Read-only proxy. The target is a frozen, null-prototype object holding only
 * the helper functions, so enumerating or console.log-ing `env` reveals the
 * helpers — never the variable values.
 */
const env = new Proxy(helpers, {
  get(target, prop, receiver) {
    if (typeof prop !== 'string') {
      return Reflect.get(target, prop, receiver);
    }
    if (BLOCKED_KEYS.has(prop)) {
      return undefined;
    }
    if (prop in target) {
      return target[prop];
    }
    return castValue(rawValue(prop));
  },
  set(_target, prop) {
    throw new TypeError(`@da-ferreira/env: cannot set "${String(prop)}" — env ${READ_ONLY}.`);
  },
  deleteProperty(_target, prop) {
    throw new TypeError(`@da-ferreira/env: cannot delete "${String(prop)}" — env ${READ_ONLY}.`);
  },
  defineProperty(_target, prop) {
    throw new TypeError(`@da-ferreira/env: cannot define "${String(prop)}" — env ${READ_ONLY}.`);
  },
  has(target, prop) {
    if (typeof prop !== 'string') {
      return Reflect.has(target, prop);
    }
    if (BLOCKED_KEYS.has(prop)) {
      return false;
    }
    return prop in target || has(prop);
  },
  getPrototypeOf() {
    return null;
  },
  setPrototypeOf(_target, proto) {
    return proto === null;
  },
}) as unknown as Env;

export default env;
