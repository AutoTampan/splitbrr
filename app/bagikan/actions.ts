"use server";

import { saveBill } from "@/lib/bill-db";
import { parseSharedBill } from "@/lib/shared-bill";

type Result = { id: string; secret: string } | { error: "invalid" | "failed" };

/** Creates a link, or updates it when the browser still holds its secret. */
export async function shareBill(input: unknown, link?: { id: string; secret: string }): Promise<Result> {
  const bill = parseSharedBill(input);
  if (!bill) return { error: "invalid" };
  const key = link && typeof link.id === "string" && typeof link.secret === "string" ? link : undefined;
  try {
    // An expired link can't be updated, so the bill gets a new one.
    return (key && (await saveBill(bill, key))) || (await saveBill(bill)) || { error: "failed" };
  } catch (error) {
    console.error(error);
    return { error: "failed" };
  }
}
