import { type Key, isLimit, saveBill } from "@/lib/bill-db";
import { isSameOrigin } from "@/lib/same-origin";
import { parseSharedBill } from "@/lib/shared-bill";
import { isScript, networkOf } from "@/lib/visitor";

export type ShareProblem = "limit" | "robot";
export type ShareResult = Key | { problem: ShareProblem };

/** Creates a link, or updates it when the browser still holds its secret. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return new Response(null, { status: 403 });
  if (await isScript(request)) return Response.json({ problem: "robot" } satisfies ShareResult);
  const input = await request.json().catch(() => null);
  const shared = parseSharedBill(input?.shared);
  if (!shared) return new Response(null, { status: 400 });
  const link = input.link;
  const key =
    typeof link?.id === "string" && typeof link.secret === "string" ? { id: link.id, secret: link.secret } : undefined;
  try {
    const network = networkOf(request);
    // An expired link can't be updated, so the bill gets a new one.
    const saved = (key && (await saveBill(shared, network, key))) || (await saveBill(shared, network));
    if (saved) return Response.json(saved satisfies ShareResult);
  } catch (error) {
    if (isLimit(error)) return Response.json({ problem: "limit" } satisfies ShareResult);
    console.error(error);
  }
  return new Response(null, { status: 503 });
}
