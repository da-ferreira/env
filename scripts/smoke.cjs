'use strict';
// Smoke test for the built CJS output. Runs on every Node version in the CI
// matrix (including the oldest supported by `engines`), with no dev
// dependencies installed — plain `node scripts/smoke.cjs`.
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const root = path.dirname(__dirname);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'da-ferreira-env-smoke-'));
fs.writeFileSync(
  path.join(dir, '.env'),
  'SMOKE_PORT=8080\nSMOKE_FLAG=true\nSMOKE_NAME="quoted value"\nSMOKE_NULL=null\n'
);
process.chdir(dir);

const env = require(path.join(root, 'dist', 'index.cjs'));

assert.strictEqual(typeof env.get, 'function');
assert.strictEqual(env.default, undefined);
assert.strictEqual(env.SMOKE_PORT, 8080);
assert.strictEqual(env.SMOKE_FLAG, true);
assert.strictEqual(env.SMOKE_NAME, 'quoted value');
assert.strictEqual(env.SMOKE_NULL, undefined);
assert.strictEqual(env.get('SMOKE_MISSING', 'fallback'), 'fallback');
assert.strictEqual(env.has('SMOKE_PORT'), true);
assert.strictEqual(env.has('SMOKE_MISSING'), false);
assert.strictEqual(env.__proto__, undefined);

assert.throws(function () {
  env.SMOKE_WRITE = 'nope';
}, TypeError);

assert.throws(function () {
  env.required('SMOKE_MISSING');
});

console.log('smoke cjs ok (node ' + process.version + ')');
