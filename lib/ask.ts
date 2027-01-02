/**
 * Posts to the app's own server, and rejects when no answer comes in time: a weak signal can leave
 * a request waiting forever. These aren't Server Actions, because Next.js sends those one at a time
 * and can't cancel them, so one that hangs would block every new try.
 */
export async function ask<T>(path: string, body: FormData | string, seconds: number): Promise<T> {
  const signal = AbortSignal.timeout(seconds * 1_000);
  const response = await Promise.race([
    fetch(path, { method: "POST", body, signal }),
    // The check for scripts runs before the request is sent, and doesn't listen to the signal.
    new Promise<never>((_, reject) => signal.addEventListener("abort", () => reject(signal.reason))),
  ]);
  if (!response.ok) throw new Error(`${path} answered ${response.status}`);
  return response.json();
}
