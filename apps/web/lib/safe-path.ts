const BASE = 'http://base.invalid';

/** A path on this site, or null. Stops a crafted link from sending users to another site. */
export function safePath(value: unknown): string | null {
  if (typeof value !== 'string' || !value.startsWith('/') || !URL.canParse(value, BASE)) {
    return null;
  }
  const url = new URL(value, BASE);
  return url.origin === BASE ? url.pathname + url.search : null;
}
