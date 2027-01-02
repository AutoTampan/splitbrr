import { mkdirSync, writeFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import type { ScanResult } from "../app/api/scan/route";
import { expect, test } from "./app";
import { otherPhotos, photograph, photographOther } from "./draw";
import { type Receipt, hardReceipts, totalOf, trickReceipts } from "./receipts";

/*
 * Reads made-up receipts with the real AI, the way a phone would. Run this by hand, after changing the
 * model or the prompt: it uses 28 of the 200 scans that everyone shares each day.
 * ONLY=menu,sideways repeats just those. Run it on GitHub (Actions > Live app > Run workflow), because the live
 * app turns automated browsers away. From your own computer it only works on a copy with LIVE_URL.
 */
const results = "live/results";
mkdirSync(results, { recursive: true });

async function scan(page: Page, name: string, buffer: Buffer): Promise<ScanResult> {
  writeFileSync(`${results}/${name}.jpg`, buffer);
  await page.goto("/foto");
  const input = page.locator("label", { hasText: "Pilih dari galeri" }).locator("input");
  await input.setInputFiles({ name: "struk.jpg", mimeType: "image/jpeg", buffer });
  const answer = page.waitForResponse("**/api/scan", { timeout: 60_000 });
  await page.getByRole("button", { name: "Baca struk" }).click();
  const result: ScanResult = await (await answer).json();
  writeFileSync(`${results}/${name}.json`, JSON.stringify(result, null, 2));
  return result;
}

const letters = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, "");
const line = (name: string, qty: number, price: number) => `${qty}x ${letters(name)} ${price}`;

/** What a perfect scan of this receipt gives. Items are written as text, so a difference is easy to read. */
function truth(receipt: Receipt) {
  const extra = (wanted: string) =>
    (receipt.extras ?? []).reduce((sum, [, kind, amount]) => sum + (kind === wanted ? amount : 0), 0);
  return {
    items: receipt.lines.map(([name, qty, price]) => line(name, qty, price)),
    discount: extra("discount"),
    service: extra("service"),
    tax: extra("tax"),
    rounding: extra("rounding"),
    receiptTotal: totalOf(receipt),
  };
}

const jobs = [
  ...[...hardReceipts, ...trickReceipts].map((receipt) => ({ name: receipt.id, receipt })),
  ...Object.keys(otherPhotos).map((name) => ({ name, receipt: null })),
].filter(({ name }) => !process.env.ONLY || process.env.ONLY.split(",").includes(name));
/** Each phone may scan 10 photos a day, so three phones share the work. */
const PHONES = 3;
/** Google allows 15 a minute. Three phones that take this long stay below it, with room for real users. */
const PAUSE = 18_000;

test.describe.configure({ mode: "parallel" });
for (let phone = 0; phone < PHONES; phone++) {
  test(`phone ${phone + 1} reads its receipts`, async ({ page, browser }) => {
    test.setTimeout(10 * 60_000);
    // "Replace the items you already have?"
    page.on("dialog", (dialog) => dialog.accept());
    for (const { name, receipt } of jobs.filter((_, i) => i % PHONES === phone)) {
      await test.step(name, async () => {
        const photo = receipt ? await photograph(browser, receipt) : await photographOther(browser, name);
        const pause = page.waitForTimeout(PAUSE);
        const result = await scan(page, name, photo);
        await pause;
        if (!receipt) return expect.soft(result, name).toEqual({ problem: "unreadable" });
        if ("problem" in result) return expect.soft(result.problem, name).toBeUndefined();
        // "Americano Hot" is as good as "Americano" with "Hot" printed below it.
        const items = result.items.map(({ name, qty, price }, i) => {
          const printed = receipt.lines[i]?.[0] ?? "";
          return line(letters(name).startsWith(letters(printed)) ? printed : name, qty, price);
        });
        expect.soft({ ...result, items }, name).toEqual(truth(receipt));
      });
    }
  });
}
