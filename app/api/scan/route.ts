import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { callDatabase } from "@/lib/database";
import { GeminiBusyError, readReceipt } from "@/lib/gemini";
import type { Receipt } from "@/lib/receipt";
import { isSameOrigin } from "@/lib/same-origin";
import { fingerprint, isScript, networkOf } from "@/lib/visitor";

export type ScanProblem = "limit" | "busy" | "unreadable" | "robot" | "failed";
export type ScanResult = Receipt | { problem: ScanProblem };

const BROWSER = "splitbrr-browser";
/** The browser shrinks photos to fit. */
const MAX_BYTES = 950_000;

/** Counts this scan against today's limits. False when one of them is used up. */
async function takeScan(request: Request) {
  const jar = await cookies();
  const browser = jar.get(BROWSER)?.value ?? randomUUID();
  jar.set(BROWSER, browser, { httpOnly: true, secure: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 365 });
  return (await callDatabase("take_scan", { p_browser: fingerprint(browser), p_network: networkOf(request) })) === true;
}

async function scan(request: Request): Promise<ScanResult> {
  const photo = (await request.formData().catch(() => null))?.get("photo");
  if (!(photo instanceof File) || photo.type !== "image/jpeg" || photo.size === 0 || photo.size > MAX_BYTES) {
    return { problem: "failed" };
  }
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error("GEMINI_API_KEY is not set. See .env.example.");
    if (!(await takeScan(request))) return { problem: "limit" };
    return (await readReceipt(Buffer.from(await photo.arrayBuffer()), apiKey)) ?? { problem: "unreadable" };
  } catch (error) {
    console.error(error);
    return { problem: error instanceof GeminiBusyError ? "busy" : "failed" };
  }
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return new Response(null, { status: 403 });
  if (await isScript(request)) return Response.json({ problem: "robot" } satisfies ScanResult);
  return Response.json(await scan(request));
}
