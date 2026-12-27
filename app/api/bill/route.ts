import { saveBill } from "@/lib/bill-db";
import { isSameOrigin } from "@/lib/same-origin";
import { parseSharedBill } from "@/lib/shared-bill";

export type ShareResult = { id: string; secret: string };

/** Creates a link, or updates it when the browser still holds its secret. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return new Response(null, { status: 403 });
  const input = await request.json().catch(() => null);
  const shared = parseSharedBill(input?.shared);
  if (!shared) return new Response(null, { status: 400 });
  const link = input.link;
  const key =
    typeof link?.id === "string" && typeof link.secret === "string" ? { id: link.id, secret: link.secret } : undefined;
  try {
    // An expired link can't be updated, so the bill gets a new one.
    const saved = (key && (await saveBill(shared, key))) || (await saveBill(shared));
    if (saved) return Response.json(saved satisfies ShareResult);
  } catch (error) {
    console.error(error);
  }
  return new Response(null, { status: 503 });
}
