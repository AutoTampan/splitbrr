import "server-only";

/** Whether a request comes from the app itself. Keeps other websites from using up a visitor's scans. */
export function isSameOrigin({ headers }: Request) {
  const origin = headers.get("origin");
  const host = headers.get("x-forwarded-host") ?? headers.get("host");
  return origin !== null && URL.canParse(origin) && new URL(origin).host === host;
}
