import { defineConfig } from 'tsup';

export default defineConfig({
  entry: { index: 'src/index.ts' },
  format: ['esm', 'cjs'],
  dts: true,
  clean: true,
  sourcemap: false,
  minify: false,
  // Published output must not require a recent Node (see `engines`).
  target: 'node14',
  // cjsInterop (with splitting) collapses the single default export into
  // `module.exports = env`, so `require('@da-ferreira/env')` returns the
  // proxy directly instead of `{ default: proxy }`. Verified by
  // test/interop.test.ts.
  cjsInterop: true,
  splitting: true,
  // Declarations come out as index.d.ts (CJS, matches "type": "commonjs")
  // and index.d.mts (ESM); package.json points each condition at the right one.
  outExtension({ format }) {
    return format === 'cjs' ? { js: '.cjs' } : { js: '.mjs' };
  },
});
