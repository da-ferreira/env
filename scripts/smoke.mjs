// Smoke test for the built ESM output. Runs on every Node version in the CI
// matrix with no dev dependencies installed — plain `node scripts/smoke.mjs`.
import assert from 'assert';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'da-ferreira-env-smoke-'));
fs.writeFileSync(
  path.join(dir, '.env'),
  'SMOKE_PORT=8080\nSMOKE_FLAG=true\nSMOKE_NAME="quoted value"\n'
);
// Loading is lazy (first property access), so chdir before accessing works
// even though the import below is hoisted.
process.chdir(dir);

const { default: env } = await import(pathToFileURL(path.join(root, 'dist', 'index.mjs')).href);

assert.strictEqual(typeof env.get, 'function');
assert.strictEqual(env.SMOKE_PORT, 8080);
assert.strictEqual(env.SMOKE_FLAG, true);
assert.strictEqual(env.SMOKE_NAME, 'quoted value');
assert.strictEqual(env.get('SMOKE_MISSING', 'fallback'), 'fallback');
assert.strictEqual(env.__proto__, undefined);

assert.throws(() => {
  env.SMOKE_WRITE = 'nope';
}, TypeError);

console.log('smoke esm ok (node ' + process.version + ')');
