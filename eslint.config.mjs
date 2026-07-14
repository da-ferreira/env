import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    // Plain-JS files (smoke scripts, interop consumers, this config) are
    // exercised directly by CI/tests; lint focuses on the TypeScript sources.
    ignores: ['dist/', 'node_modules/', 'coverage/', '**/*.cjs', '**/*.mjs'],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      // Security requirement: no code path may print environment values.
      'no-console': 'error',
      // Magic access (`env.ANY_VAR`) is deliberately typed as `any`.
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },
);
