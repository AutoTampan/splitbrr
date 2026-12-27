import "server-only";
import { parseSharedBill, type SharedBill } from "./shared-bill";

const ID = /^[\w-]{16}$/;

/** Calls one of the two database functions in supabase/migrations. */
async function call(name: "get_bill" | "save_bill", args: Record<string, unknown>): Promise<unknown> {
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

export async function readBill(id: string): Promise<SharedBill | null> {
  return ID.test(id) ? parseSharedBill(await call("get_bill", { p_id: id })) : null;
}

type Key = { id: string; secret: string };

/** Saves a new bill, or replaces the one `key` opens. Null means that key no longer opens anything. */
export async function saveBill(bill: SharedBill, key?: Key): Promise<Key | null> {
  const saved = await call("save_bill", { p_data: bill, p_id: key?.id ?? null, p_secret: key?.secret ?? null });
  return saved as Key | null;
}
