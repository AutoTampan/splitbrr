import "server-only";
import { createHmac } from "node:crypto";
import { checkBotId } from "botid/server";
import { isOwnCheck } from "./own-check";

/** Whether Vercel BotID says a request comes from a script instead of a browser. */
export async function isScript(request: Request) {
  if (!process.env.VERCEL) return false;
  try {
    const { isBot } = await checkBotId({ advancedOptions: { checkLevel: "basic" } });
    return isBot && !(await isOwnCheck(request));
  } catch (error) {
    // People shouldn't be locked out when the check itself is down. The limits in the database still hold.
    console.error(error);
    return false;
  }
}

/** Something to count by, which doesn't give the original away. */
export function fingerprint(value: string) {
  const secret = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!secret) throw new Error("SUPABASE_PUBLISHABLE_KEY is not set. See .env.example.");
  return createHmac("sha256", secret).update(value).digest("hex");
}

/** Vercel sets this header itself, so a visitor can't make one up. */
export const networkOf = ({ headers }: Request) => fingerprint(headers.get("x-real-ip") ?? "unknown");
