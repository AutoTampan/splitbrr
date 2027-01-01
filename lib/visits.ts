/**
 * What the visitor statistics may know about an address: which screen it is, and nothing else.
 * A bill's address is all anyone needs to open that bill, so its id must never leave the phone.
 */
export function screenOnly(address: string): string {
  const { origin, pathname } = new URL(address);
  return origin + (/^\/+b(\/|$)/i.test(pathname) ? "/b/[id]" : pathname);
}
