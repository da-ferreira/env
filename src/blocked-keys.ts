/**
 * Property names that must never resolve to anything through the env proxy
 * (and are skipped by the parser), to rule out prototype-pollution vectors.
 */
export const BLOCKED_KEYS: ReadonlySet<string> = new Set([
  '__proto__',
  'constructor',
  'prototype',
]);
