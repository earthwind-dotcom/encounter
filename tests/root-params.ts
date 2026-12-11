/**
 * `next/root-params` is replaced by the Next compiler; under vitest there is no route, so it
 * behaves as it does in a server action: the getter throws, and getLang() falls back to the
 * language header and cookie (src/lib/lang.ts). Aliased in vitest.config.ts.
 */
export function lang(): Promise<string | undefined> {
  throw new Error('next/root-params: no route in tests');
}
