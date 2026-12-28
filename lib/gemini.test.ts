import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GeminiBusyError, readReceipt } from "./gemini";

vi.mock("server-only", () => ({}));

const receipt = { is_receipt: true, items: [{ name: "Nasi", qty: 1, price: 7_000 }], total: 7_000 };
const good = () =>
  Response.json({
    status: "completed",
    steps: [{ type: "model_output", content: [{ type: "text", text: JSON.stringify(receipt) }] }],
  });
const failed = (status: number) => () => new Response("no", { status });
const google = vi.fn<typeof fetch>();
const answers = (...replies: (() => Response)[]) => replies.forEach((reply) => google.mockResolvedValueOnce(reply()));
const read = async () => {
  const result = readReceipt(Buffer.from("photo"), "key").catch((error: unknown) => error);
  await vi.advanceTimersByTimeAsync(2_000);
  return result;
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", google.mockReset());
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("reads a receipt with one request", async () => {
  answers(good);
  expect(await read()).toMatchObject({ receiptTotal: 7_000 });
  expect(google).toHaveBeenCalledTimes(1);
});

it("tries once more when Google is busy for a moment", async () => {
  answers(failed(503), good);
  expect(await read()).toMatchObject({ receiptTotal: 7_000 });
});

it("gives up when Google stays busy", async () => {
  answers(failed(503), failed(503));
  expect(await read()).toBeInstanceOf(GeminiBusyError);
  expect(google).toHaveBeenCalledTimes(2);
});

it.each([429, 500])("doesn't repeat a request that got %i", async (status) => {
  answers(failed(status));
  expect(await read()).toBeInstanceOf(Error);
  expect(google).toHaveBeenCalledTimes(1);
});
