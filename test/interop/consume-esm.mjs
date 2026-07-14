// Real ESM consumer, resolved through the package.json exports map via
// package self-reference. Executed by test/interop.test.ts.
import assert from 'assert';
import env from '@da-ferreira/env';

assert.strictEqual(typeof env, 'object');
assert.strictEqual(typeof env.get, 'function');
assert.strictEqual(typeof env.required, 'function');

process.env.DF_INTEROP_ESM = 'true';
assert.strictEqual(env.DF_INTEROP_ESM, true);
assert.strictEqual(env.get('DF_INTEROP_MISSING', 'fallback'), 'fallback');

assert.throws(() => {
  env.DF_INTEROP_WRITE = 'nope';
}, TypeError);

assert.strictEqual(env.__proto__, undefined);

console.log('esm-ok');
