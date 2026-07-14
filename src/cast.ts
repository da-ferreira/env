/**
 * Automatic casting rules, in the same spirit as Laravel's `Env::get()`:
 *
 * | raw value            | result        |
 * |----------------------|---------------|
 * | `true` / `(true)`    | boolean true  |
 * | `false` / `(false)`  | boolean false |
 * | `null` / `(null)`    | undefined     |
 * | `empty` / `(empty)`  | ''            |
 * | pure numeric value   | number        |
 * | 'quoted' / "quoted"  | unquoted str  |
 * | anything else        | string as-is  |
 */
export type EnvValue = string | number | boolean | undefined;

const NUMERIC = /^-?(?:0|[1-9]\d*)(?:\.\d+)?$/;

export function castValue(raw: string | undefined): EnvValue {
  if (raw === undefined) {
    return undefined;
  }

  switch (raw.toLowerCase()) {
    case 'true':
    case '(true)':
      return true;
    case 'false':
    case '(false)':
      return false;
    case 'null':
    case '(null)':
      return undefined;
    case 'empty':
    case '(empty)':
      return '';
  }

  // Only cast to number when the text round-trips exactly, so values such as
  // "007", "1e3" or 20-digit numeric IDs keep their original string form.
  if (NUMERIC.test(raw) && String(Number(raw)) === raw) {
    return Number(raw);
  }

  if (raw.length >= 2) {
    const first = raw.charAt(0);
    if ((first === '"' || first === "'") && raw.charAt(raw.length - 1) === first) {
      return raw.slice(1, -1);
    }
  }

  return raw;
}
