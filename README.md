# @da-ferreira/env

Magical, **read-only**, **zero-dependency** access to environment variables in Node.js — inspired by Laravel's `env()` helper.

```ts
import env from '@da-ferreira/env';

env.DATABASE_URL; // string
env.PORT;         // number  (automatic cast)
env.APP_DEBUG;    // boolean (automatic cast)
```

No more `process.env.PORT` + manual parsing: `.env` files are loaded automatically (never overriding real environment variables) and values are cast to sensible types.

- ✅ Works everywhere: ESM, CommonJS, TypeScript, plain JS, `"type": "module"`
- ✅ Zero runtime dependencies — the `.env` parser is built in
- ✅ Read-only `Proxy` hardened against prototype pollution
- ✅ Error messages never contain variable values (safe for Sentry & friends)
- ✅ Node ≥ 14.18

## Installation

```sh
npm install @da-ferreira/env
```

## Usage in every module system

```js
// 1. ESM
import env from '@da-ferreira/env';

// 2. CommonJS — the proxy is returned directly, no `.default` needed
const env = require('@da-ferreira/env');

// 3. TypeScript (strict mode) — full typings and autocomplete for helpers
import env from '@da-ferreira/env';
const port: number = env.PORT;

// 4. Projects with "type": "module" in package.json
import env from '@da-ferreira/env';
```

The package ships a dual build (`dist/index.mjs` + `dist/index.cjs`) with per-format type declarations and a complete `exports` map, plus `main`/`module`/`types` fallbacks for older bundlers. Only a **default export** exists — this is what guarantees `require()` returns the proxy itself.

> Magic access (`env.ANY_VAR`) is typed as `any` so strict-mode assignments like `const port: number = env.PORT` compile. When you want the compiler to enforce types, use the typed getters (`getString` / `getNumber` / `getBoolean`).

## Automatic casting

| Raw value in `.env` / environment | Result |
|---|---|
| `true` / `(true)` | boolean `true` |
| `false` / `(false)` | boolean `false` |
| `null` / `(null)` | `undefined` |
| `empty` / `(empty)` | `''` |
| pure numeric value (`8080`, `-3.14`) | `number` |
| single/double quoted | quotes removed, `string` |
| anything else | `string`, untouched |

Keyword casts are case-insensitive (`TRUE` → `true`). Numbers are only cast when the text **round-trips exactly** — `007`, `1e3`, `1.50` and 20-digit IDs stay strings, so no data is ever silently corrupted. Quote a number (`PORT="8080"`) to keep it a string.

## Loading behavior & precedence

On first access, the following files are loaded from `process.cwd()` (all optional — nothing throws if they don't exist):

```
.env  <  .env.local  <  .env.[NODE_ENV]
```

Later files override earlier ones. On top of that:

- **Variables already set on `process.env` always win** over any `.env` file — the same convention as Laravel, dotenv and Node's native `--env-file`.
- `process.env` is **never mutated**. Values from files live in an internal, null-prototype cache.
- The parse result is cached; files are not re-read on every property access. Call `env.reload()` to invalidate.

### Supported `.env` syntax

```sh
# full-line comment
export GREETING=hello            # optional export prefix, inline comment
DATABASE_URL=postgres://u@h/db
SINGLE='literal $ {} \n text'
DOUBLE="expands \n \t \" \\ escapes"
PASSWORD=p#ss                    # '#' without preceding space is kept
```

## API

### `env.<KEY>` / `env['<KEY>']`

Cast value of the variable, or `undefined` when missing. Never throws.

### `env.get(key, defaultValue?)`

```ts
env.get('APP_NAME', 'my-app'); // cast value, or the default when missing/null
```

Never throws — invalid keys or missing variables return the default.

### `env.required(key)`

```ts
const dbUrl = env.required('DATABASE_URL');
// EnvRequiredError: Environment variable "DATABASE_URL" is required, but it is missing or empty.
```

Throws when the variable is missing or empty. The error carries `name: 'EnvRequiredError'` and `code: 'ENV_VAR_REQUIRED'`, and contains **only the key name — never the value**.

### `env.has(key)`

```ts
env.has('REDIS_URL'); // true only when present AND non-empty
```

### `env.getString(key, default?)` / `env.getNumber(key, default?)` / `env.getBoolean(key, default?)`

Typed getters for when the automatic cast isn't enough:

```ts
const port: number = env.getNumber('PORT', 3000);
const debug: boolean = env.getBoolean('APP_DEBUG', false);
const name: string = env.getString('APP_NAME', 'my-app');
```

- Missing/empty variable → returns the default, or throws `EnvCastError` (`code: 'ENV_VAR_CAST'`) when no default was given.
- Present but uncastable value (e.g. `getNumber` on `abc`) → always throws `EnvCastError`. The message names the key and deliberately omits the value.
- `getBoolean` accepts `true/false`, `1/0`, `yes/no`, `on/off` (case-insensitive).

### `env.reload(path?)`

```ts
env.reload();                    // re-read the default cascade (great for tests)
env.reload('./config/test.env'); // load ONLY this file instead of the cascade
```

Custom paths are validated (non-empty, no null bytes) and normalized; relative paths resolve against `process.cwd()`. Call `env.reload()` with no arguments to return to the default cascade.

## Security

This library is built to carry secrets, so security is a feature, not an afterthought:

- **Zero runtime dependencies.** The `.env` parser is implemented internally — no supply-chain exposure through transitive deps. `npm audit` runs in CI for the dev toolchain.
- **No `eval` / `new Function()`** anywhere.
- **Prototype-pollution hardened.** Internal storage uses `Object.create(null)`; the parser drops `__proto__`/`constructor`/`prototype` keys; the proxy blocks them on read (`env.__proto__` → `undefined`) and reports a `null` prototype.
- **Read-only proxy.** `env.X = 'y'`, `delete env.X` and `Object.defineProperty(env, ...)` all throw `TypeError`. Mutate `process.env` directly if you truly need to.
- **Errors never leak values.** `required()` and the typed getters mention only the key name — safe for logs, stack traces and error trackers like Sentry.
- **No debug output.** There is no `console.*` in any library code path (enforced by lint).
- **Safe enumeration.** `console.log(env)` / `Object.keys(env)` reveal only the helper functions, never your variables — dumping `env` in a log cannot leak secrets.
- **Path validation.** `reload(path)` rejects empty strings and null bytes and normalizes the path; `NODE_ENV` is sanitized before being interpolated into a filename.
- **Locked-down package.** `files` restricts the published tarball to `dist/` (+ README/LICENSE) — no sources, tests or stray `.env` files are ever published.

### Publishing (maintainers)

Releases are published by CI (`.github/workflows/publish.yml`) with supply-chain provenance:

```sh
npm publish --provenance --access public
```

`--provenance` generates a SLSA attestation on npm linking the tarball to the exact GitHub Actions run and commit that built it (`publishConfig.provenance` also enforces it). Keep **2FA enabled** on the npm account for publish and use an automation token (`NPM_TOKEN` secret) restricted to this package.

## Requirements

- **Runtime:** Node.js ≥ 14.18 (the CI matrix smoke-tests the built package from 14.18 through the latest LTS).
- **Development:** Node.js ≥ 20 (tsup/vitest toolchain).

## License

[MIT](./LICENSE) © David Ferreira
