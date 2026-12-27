/**
 * Posts to the app's own server, and rejects when no answer comes in time: a weak signal can leave
 * a request waiting forever. These aren't Server Actions, because Next.js sends those one at a time
 * and can't cancel them, so one that hangs would block every new try.
 */
export async function ask<T>(path: string, body: FormData | string, seconds: number): Promise<T> {
  const response = await fetch(path, { method: "POST", body, signal: AbortSignal.timeout(seconds * 1_000) });
  if (!response.ok) throw new Error(`${path} answered ${response.status}`);
  return response.json();
}
