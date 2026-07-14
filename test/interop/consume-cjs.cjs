'use strict';
// Real CommonJS consumer, resolved through the package.json exports map via
// package self-reference. Executed by test/interop.test.ts.
const assert = require('assert');
const env = require('@da-ferreira/env');

// The proxy itself, not { default: proxy }.
assert.strictEqual(typeof env, 'object');
assert.strictEqual(typeof env.get, 'function');
assert.strictEqual(typeof env.required, 'function');
assert.strictEqual(typeof env.reload, 'function');
assert.strictEqual(env.default, undefined);

// Magic access with automatic casting.
process.env.DF_INTEROP_CJS = '123';
assert.strictEqual(env.DF_INTEROP_CJS, 123);
assert.strictEqual(env.get('DF_INTEROP_MISSING', 'fallback'), 'fallback');

// Read-only proxy.
assert.throws(() => {
  env.DF_INTEROP_WRITE = 'nope';
}, TypeError);

// Prototype pollution guard.
assert.strictEqual(env.__proto__, undefined);

console.log('cjs-ok');
