import type { Page } from "@playwright/test";
import { expect, field, footer, openSample, pickPhoto, receiptPhoto, rows, test } from "./app";
import type { AnswerName } from "./stand-ins/answers";

const read = (page: Page) => page.getByRole("button", { name: "Baca struk" });

test("turns a photo into a bill that matches the receipt", async ({ page, browser }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Foto struk" }).click();
  await expect(read(page)).toBeDisabled();
  await pickPhoto(page, await receiptPhoto(browser, "good"));
  await read(page).click();
  await page.waitForURL("**/cek");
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
  await expect(page.getByRole("button", { name: "Membaca struk..." })).toBeDisabled();
  await expect(footer(page)).toContainText("Lagi dibaca, tunggu sebentar");
  await page.waitForURL("**/cek");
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
    await expect(read(page)).toBeEnabled();
  });
}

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
