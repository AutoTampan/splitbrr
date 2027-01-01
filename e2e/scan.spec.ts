import type { Page } from "@playwright/test";
import { expect, field, footer, openSample, pickPhoto, reading, receiptPhoto, rows, shown, test, toast } from "./app";
import type { AnswerName } from "./stand-ins/answers";

const read = (page: Page) => page.getByRole("button", { name: "Baca struk" });

test("turns a photo into a bill that matches the receipt", async ({ page, browser }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Foto struk" }).click();
  await expect(read(page)).toBeDisabled();
  await pickPhoto(page, await receiptPhoto(browser, "good"));
  await expect(toast(page)).toHaveText("Foto udah masuk! Tinggal tap Baca struk");
  await read(page).click();
  await page.waitForURL("**/cek");
  await expect(toast(page)).toHaveText("Beres! 3 item kebaca, cek dulu ya");
  await expect(rows(page)).toHaveCount(3);
  await expect(footer(page)).toContainText("Pas, sama dengan total di struk");
});

test("shows an item the AI missed as a gap, and won't continue", async ({ page, browser }) => {
  await page.goto("/foto");
  await pickPhoto(page, await receiptPhoto(browser, "missedItem"));
  await read(page).click();
  await page.waitForURL("**/cek");
  await expect(footer(page)).toContainText("Masih kurang Rp96.000 dari struk");
  await expect(footer(page).getByRole("button", { name: "Lanjut" })).toBeDisabled();
});

test("shows that it is busy while a slow answer is on its way", async ({ page, browser }) => {
  await page.goto("/foto");
  await pickPhoto(page, await receiptPhoto(browser, "slow"));
  await read(page).click();
  await expect(reading(page)).toContainText("Lagi baca struk...");
  await expect(toast(page)).toHaveCount(0);
  await page.waitForURL("**/cek");
  await expect(reading(page)).toHaveCount(0);
});

test("sends a receipt once, however often someone taps", async ({ page, browser }) => {
  let scans = 0;
  page.on("request", (request) => request.url().endsWith("/api/scan") && scans++);
  await page.goto("/foto");
  await pickPhoto(page, await receiptPhoto(browser, "slow"));
  await expect(read(page)).toBeEnabled();
  const box = (await read(page).boundingBox())!;
  for (let tap = 0; tap < 5; tap++) await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForURL("**/cek");
  expect(scans).toBe(1);
});

test("keeps talking during a long wait, and then offers a way out", async ({ page, browser }) => {
  await page.clock.install();
  await page.goto("/foto");
  await pickPhoto(page, await receiptPhoto(browser, "good"));
  const held: (() => Promise<void>)[] = [];
  await page.route("**/api/scan", (route) => void held.push(() => route.continue()));
  await read(page).click();
  for (const [seconds, text] of [
    [0, "Lagi baca struk..."],
    [3, "Nyatet item..."],
    [3, "Ngitung total..."],
    [10, "Agak lama nih, sabar ya..."],
  ] as const) {
    await page.clock.runFor(seconds * 1_000);
    await expect(reading(page)).toContainText(text);
  }
  await page.getByRole("button", { name: "Batalin" }).click();
  await expect(reading(page)).toHaveCount(0);
  await expect(page.getByAltText("Foto struk yang dipilih")).toBeVisible();

  // The answer that still comes in changes nothing.
  const answered = page.waitForResponse("**/api/scan");
  await held[0]();
  await (await answered).finished();
  await page.clock.runFor(1_000);
  await expect(page).toHaveURL(/\/foto$/);
  await expect(toast(page)).toHaveCount(0);
  await expect(read(page)).toBeEnabled();
});

test("gives up on a scan when someone goes back, without blocking the next screen", async ({ page, browser }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Foto struk" }).click();
  await pickPhoto(page, await receiptPhoto(browser, "slow"));
  const answered = page.waitForResponse("**/api/scan");
  await read(page).click();
  await expect(reading(page)).toBeVisible();
  await page.goBack();
  await (await answered).finished();
  await page.waitForTimeout(300);
  await expect(page).toHaveURL(/\/$/);
  await shown(page.getByRole("button", { name: "Ketik sendiri" })).click();
  await page.waitForURL("**/cek");
  await expect(rows(page)).toHaveCount(0);
});

for (const [answer, message] of [
  ["notAReceipt", "Struknya nggak kebaca"],
  ["noItems", "Struknya nggak kebaca"],
  ["cutOff", "Struknya gagal dibaca"],
  ["empty", "Struknya gagal dibaca"],
  ["broken", "Struknya gagal dibaca"],
  ["busy", "Lagi rame banget"],
] satisfies [AnswerName, string][]) {
  test(`explains itself when the AI's answer is: ${answer}`, async ({ page, browser }) => {
    await page.goto("/foto");
    await pickPhoto(page, await receiptPhoto(browser, answer));
    await read(page).click();
    await expect(footer(page)).toContainText(message);
    await expect(reading(page)).toHaveCount(0);
    await expect(page.getByAltText("Foto struk yang dipilih")).toBeVisible();
    await expect(read(page)).toBeEnabled();
  });
}

test("shows that a photo is on its way in, and keeps the last one picked", async ({ page, browser }) => {
  await page.goto("/foto");
  const loading = page.getByText("Masukin foto...");
  await pickPhoto(page, await receiptPhoto(browser, "notAReceipt"));
  await expect(loading).toBeVisible();
  await expect(read(page)).toBeDisabled();
  await pickPhoto(page, await receiptPhoto(browser, "good"));
  await expect(toast(page)).toHaveText("Foto udah masuk! Tinggal tap Baca struk");
  await expect(loading).toHaveCount(0);
  await read(page).click();
  await page.waitForURL("**/cek");
  await expect(rows(page)).toHaveCount(3);
});

test("refuses a file that isn't a photo", async ({ page }) => {
  await page.goto("/foto");
  await pickPhoto(page, { name: "struk.jpg", mimeType: "image/jpeg", buffer: Buffer.from("not a photo") });
  await expect(footer(page)).toContainText("Fotonya nggak bisa dibuka");
  await expect(read(page)).toBeDisabled();
});

test("stops after 10 scans a day and offers typing instead", async ({ page, browser, browserName }) => {
  test.skip(browserName === "webkit", "Safari only keeps the cookie that counts scans on https, and tests run on http");
  await page.goto("/foto");
  await pickPhoto(page, await receiptPhoto(browser, "notAReceipt"));
  for (let scan = 1; scan <= 11; scan++) {
    const answered = page.waitForResponse("**/api/scan");
    await read(page).click();
    await answered;
    await expect(footer(page)).toContainText(scan <= 10 ? "nggak kebaca" : "Jatah foto hari ini udah habis");
  }
  await page.getByRole("link", { name: "Ketik sendiri" }).click();
  await page.waitForURL("**/cek");
});

test("asks before replacing items, and keeps the friends", async ({ page, browser }) => {
  await openSample(page, "cek");
  await page.goto("/foto");
  await pickPhoto(page, await receiptPhoto(browser, "good"));

  page.once("dialog", (dialog) => dialog.dismiss());
  await read(page).click();
  await expect(page).toHaveURL(/\/foto$/);

  page.once("dialog", (dialog) => dialog.accept());
  await read(page).click();
  await page.waitForURL("**/cek");
  await expect(rows(page)).toHaveCount(3);
  await page.goto("/teman");
  await expect(rows(page)).toHaveCount(4);
  await expect(field(page, "Yang bayar ke kasir")).toHaveValue("raka");
});
