import "server-only";
import { callDatabase } from "./database";
import { parseSharedBill, type SharedBill } from "./shared-bill";

const ID = /^[\w-]{16}$/;

export async function readBill(id: string): Promise<SharedBill | null> {
  return ID.test(id) ? parseSharedBill(await callDatabase("get_bill", { p_id: id })) : null;
}

type Key = { id: string; secret: string };

/** Saves a new bill, or replaces the one `key` opens. Null means that key no longer opens anything. */
export async function saveBill(bill: SharedBill, key?: Key): Promise<Key | null> {
  const saved = await callDatabase("save_bill", { p_data: bill, p_id: key?.id ?? null, p_secret: key?.secret ?? null });
  return saved as Key | null;
}
