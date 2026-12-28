import "server-only";
import { type Receipt, parseReceipt, receiptPrompt, receiptSchema } from "./receipt";

/** The browser tests point this at a stand-in. */
const URL = process.env.GEMINI_URL ?? "https://generativelanguage.googleapis.com/v1beta/interactions";
const MODEL = "gemini-3.5-flash-lite";

export class GeminiBusyError extends Error {}

type Interaction = { status?: string; steps?: { type: string; content?: { type: string; text?: string }[] }[] };

/** Reads a receipt from a JPEG. Null means the model saw no usable receipt in it. */
export async function readReceipt(jpeg: Buffer, apiKey: string): Promise<Receipt | null> {
  const signal = AbortSignal.timeout(45_000);
  const ask = () =>
    fetch(URL, {
      method: "POST",
      headers: { "x-goog-api-key": apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: MODEL,
        input: [
          { type: "image", mime_type: "image/jpeg", data: jpeg.toString("base64") },
          { type: "text", text: receiptPrompt },
        ],
        response_format: { type: "text", mime_type: "application/json", schema: receiptSchema },
        generation_config: { thinking_level: "low" },
        store: false,
      }),
      cache: "no-store",
      signal,
    });
  let response = await ask();
  // Too busy is often over in a moment, so try once more before bothering anyone with it.
  if (response.status === 503) {
    await new Promise((resolve) => setTimeout(resolve, 2_000));
    response = await ask();
  }
  if (response.status === 429 || response.status === 503) throw new GeminiBusyError(await response.text());
  if (!response.ok) throw new Error(`Gemini failed with ${response.status}: ${await response.text()}`);

  const interaction: Interaction = await response.json();
  const output = interaction.steps?.findLast((step) => step.type === "model_output");
  const text = output?.content?.map((part) => part.text ?? "").join("");
  if (interaction.status !== "completed" || !text) throw new Error(`Gemini gave no answer: ${interaction.status}`);
  return parseReceipt(JSON.parse(text));
}
