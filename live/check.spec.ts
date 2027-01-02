import { expect, test } from "./app";
import { photograph } from "./draw";
import { type Receipt, totalOf } from "./receipts";

/*
 * A short dinner on the live app, every day. It leaves one bill behind, which deletes itself after 30 days,
 * and uses one of the day's scans.
 */
const shown = { visible: true };

test("someone can split a bill and share it", async ({ page, browser, baseURL }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Coba pakai bill contoh" }).click();
  for (const step of ["cek", "teman", "makan", "hasil"]) {
    await page.waitForURL(`**/${step}`);
    await page.locator("footer").filter(shown).getByRole("link").click();
  }
  await page.waitForURL("**/bagikan");
  for (const [label, text] of [
    ["Bank", "Bank Contoh"],
    ["Nomor rekening", "000 000 0000"],
    ["Atas nama", "Cek Harian"],
  ]) {
    await page.getByLabel(label).filter(shown).fill(text);
  }
  await page.getByRole("button", { name: "Buat link" }).click();
  const message = await page.getByRole("link", { name: "Kirim ke WhatsApp" }).getAttribute("href");
  const link = new URL(message!).searchParams.get("text")!.match(/http\S+/)![0];
  expect(link).toContain(`${baseURL}/b/`);

  const friend = await (await browser.newContext()).newPage();
  await friend.goto(link);
  await friend.getByRole("button", { name: "Bimo" }).click();
  await expect(friend.getByText("Rp96.153")).toBeVisible();
  await friend.context().close();
});

test("a script is turned away", async ({ request, baseURL }) => {
  for (const path of ["/api/bill", "/api/scan"]) {
    const answer = await request.post(baseURL + path, { headers: { origin: baseURL! }, data: {} });
    expect(await answer.json()).toEqual({ problem: "robot" });
  }
});

test("the AI can read a receipt", async ({ page, browser }) => {
  const receipt: Receipt = {
    id: "daily",
    shop: "WARUNG CEK HARIAN",
    lines: [
      ["Nasi Goreng", 2, 50_000],
      ["Es Teh", 2, 12_000],
    ],
    extras: [["PB1 10%", "tax", 6_200]],
  };
  await page.goto("/foto");
  const buffer = await photograph(browser, receipt);
  const input = page.locator("label", { hasText: "Pilih dari galeri" }).locator("input");
  await input.setInputFiles({ name: "struk.jpg", mimeType: "image/jpeg", buffer });
  await page.getByRole("button", { name: "Baca struk" }).click();
  const busy = page.getByText("Lagi rame banget");
  const total = page.getByLabel("Total di struk").filter(shown);
  await expect(busy.or(total)).toBeVisible({ timeout: 65_000 });
  // Google being busy, or everyone's scans for today being used, says nothing about the app.
  test.skip(await busy.isVisible(), "Google is busy right now");
  await expect(total).toHaveValue(totalOf(receipt).toLocaleString("id-ID"));
  await expect(page.getByText("Pas, sama dengan total di struk").filter(shown)).toBeVisible();
});
