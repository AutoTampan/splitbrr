import { createServer } from "node:http";
import { setTimeout as wait } from "node:timers/promises";
import { answerFor } from "./answers.ts";
import { type FunctionName, callAs, createDatabase } from "./database.ts";

/*
 * Plays Supabase and Gemini for the browser tests, so a test run never touches real bills
 * and never uses up the app's scans.
 */
const db = await createDatabase();
const unreachable = new Set<string>();

type Reply = { status?: number; body?: unknown };

/** Width of a JPEG, from its start-of-frame marker. */
function jpegWidth(jpeg: Buffer) {
  for (let at = 2; at < jpeg.length; at += 2 + jpeg.readUInt16BE(at + 2)) {
    if (jpeg[at + 1] >= 0xc0 && jpeg[at + 1] <= 0xc2) return jpeg.readUInt16BE(at + 7);
  }
  return 0;
}

async function database(name: FunctionName, args: Record<string, unknown>): Promise<Reply> {
  // A bill paid to this bank can't be saved, which lets a test see what happens when saving fails.
  if (JSON.stringify(args).includes("Bank Mogok") || unreachable.has(String(args.p_id))) return { status: 503 };
  try {
    return { body: await callAs(db, "anon", name, args) };
  } catch (error) {
    // Supabase passes on the code Postgres gave, which is how the app knows a limit was reached.
    return { status: 500, body: { code: (error as { code?: string }).code } };
  }
}

type GeminiRequest = { store: boolean; input: { type: string; data?: string }[] };

async function gemini(request: GeminiRequest, key: unknown): Promise<Reply> {
  const photo = Buffer.from(request.input.find((part) => part.type === "image")?.data ?? "", "base64");
  // Two promises from the privacy notes: Google is told not to store the photo, and it carries no location.
  if (key !== "test-key" || request.store !== false || photo.includes("Exif")) return { status: 400 };
  const answer = answerFor(jpegWidth(photo));
  await wait(answer?.delay ?? 150);
  if (!answer || answer.status) return { status: answer?.status ?? 404 };
  const output = { type: "model_output", content: answer.text ? [{ type: "text", text: answer.text }] : [] };
  return { body: { status: "completed", steps: [{ type: "thought" }, output] } };
}

/** Things a test does to a saved bill from behind the scenes. */
async function control(action: string, id: string): Promise<Reply> {
  if (action === "break") unreachable.add(id);
  if (action === "repair") unreachable.delete(id);
  if (action === "expire") await db.query("update private.shared_bills set expires_at = now() where id = $1", [id]);
  return {};
}

createServer(async (request, response) => {
  let reply: Reply;
  try {
    const chunks: Buffer[] = [];
    for await (const chunk of request) chunks.push(chunk);
    const body = JSON.parse(Buffer.concat(chunks).toString() || "{}");
    const [area, ...rest] = (request.url ?? "").slice(1).split("/");
    if (area === "rest") reply = await database(rest.at(-1) as FunctionName, body);
    else if (area === "gemini") reply = await gemini(body, request.headers["x-goog-api-key"]);
    else reply = await control(area, rest[0]);
  } catch (error) {
    console.error(error);
    reply = { status: 500 };
  }
  response.writeHead(reply.status ?? 200, { "Content-Type": "application/json" });
  response.end(JSON.stringify(reply.body ?? null));
}).listen(3112);
