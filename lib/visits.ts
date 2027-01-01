/**
 * What the visitor statistics may know about a path: which screen it is, and nothing else.
 * A bill's address is all anyone needs to open that bill, so its id must never end up there.
 */
export const screenOf = (pathname: string) => (/^\/+b(\/|$)/i.test(pathname) ? "/b/[id]" : pathname);

/** The same for a whole address, without anything after a ? or #. */
export function screenOnly(address: string): string {
  const { origin, pathname } = new URL(address);
  return origin + screenOf(pathname);
}
