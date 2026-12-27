import { createHmac, randomUUID } from "node:crypto";
import { cookies, headers } from "next/headers";
import { callDatabase } from "@/lib/database";
import { GeminiBusyError, readReceipt } from "@/lib/gemini";
import type { Receipt } from "@/lib/receipt";
import { isSameOrigin } from "@/lib/same-origin";

export type ScanProblem = "limit" | "busy" | "unreadable" | "failed";
export type ScanResult = Receipt | { problem: ScanProblem };

const BROWSER = "splitbrr-browser";
/** The browser shrinks photos to fit. */
const MAX_BYTES = 950_000;

/** Counts this scan against today's limits. False when one of them is used up. */
async function takeScan(secret: string) {
  const jar = await cookies();
  const browser = jar.get(BROWSER)?.value ?? randomUUID();
  jar.set(BROWSER, browser, { httpOnly: true, secure: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 365 });
  const network = (await headers()).get("x-real-ip") ?? "unknown";
  const hash = (value: string) => createHmac("sha256", secret).update(value).digest("hex");
  return (await callDatabase("take_scan", { p_browser: hash(browser), p_network: hash(network) })) === true;
}

async function scan(photo: FormDataEntryValue | null | undefined): Promise<ScanResult> {
  if (!(photo instanceof File) || photo.type !== "image/jpeg" || photo.size === 0 || photo.size > MAX_BYTES) {
    return { problem: "failed" };
  }
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error("GEMINI_API_KEY is not set. See .env.example.");
    if (!(await takeScan(apiKey))) return { problem: "limit" };
    return (await readReceipt(Buffer.from(await photo.arrayBuffer()), apiKey)) ?? { problem: "unreadable" };
  } catch (error) {
    console.error(error);
    return { problem: error instanceof GeminiBusyError ? "busy" : "failed" };
  }
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return new Response(null, { status: 403 });
  const form = await request.formData().catch(() => null);
  return Response.json(await scan(form?.get("photo")));
}
