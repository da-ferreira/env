import { execFileSync } from 'child_process';
import { existsSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { describe, expect, it } from 'vitest';

// These tests exercise the *built* package (dist/) through Node's real module
// resolution, using package self-reference ('@da-ferreira/env' resolves via
// the exports map from inside the package). `npm test` builds first (pretest).

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');

function runNode(script: string): string {
  return execFileSync(process.execPath, [script], { cwd: root, encoding: 'utf8' });
}

describe('module interop (dist build)', () => {
  it('dist exists (run via `npm test` so pretest builds it)', () => {
    expect(existsSync(join(root, 'dist', 'index.cjs'))).toBe(true);
    expect(existsSync(join(root, 'dist', 'index.mjs'))).toBe(true);
  });

  it('require() returns the proxy directly, not { default: proxy }', () => {
    expect(runNode(join(here, 'interop', 'consume-cjs.cjs'))).toContain('cjs-ok');
  });

  it('ESM default import returns the proxy', () => {
    expect(runNode(join(here, 'interop', 'consume-esm.mjs'))).toContain('esm-ok');
  });
});
