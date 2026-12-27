import "server-only";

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
  if (!response.ok) throw new Error(`${name} failed with ${response.status}: ${await response.text()}`);
  return response.json();
}
