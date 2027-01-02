import "server-only";

/** `code` is the one Postgres gave, such as 53400 for a limit that was reached. */
export class DatabaseError extends Error {
  constructor(
    message: string,
    readonly code: unknown,
  ) {
    super(message);
  }
}

/** Calls one of the database functions in supabase/migrations. */
export async function callDatabase(
  name: "get_bill" | "save_bill" | "take_scan",
  args: Record<string, unknown>,
): Promise<unknown> {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY are not set. See .env.example.");
  const response = await fetch(`${url}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: { apikey: key, "Content-Type": "application/json" },
    body: JSON.stringify(args),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    const answer = await response.text();
    let code: unknown;
    try {
      code = JSON.parse(answer)?.code;
    } catch {
      // Not from Postgres, such as a page from a server in between.
    }
    throw new DatabaseError(`${name} failed with ${response.status}: ${answer}`, code);
  }
  return response.json();
}
