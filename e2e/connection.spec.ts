import type { Page } from "@playwright/test";
import {
  expect,
  field,
  fillPayment,
  footer,
  next,
  openSample,
  pickPhoto,
  receiptPhoto,
  rows,
  shareSample,
  sharedLink,
  shown,
  test,
} from "./app";

// A lost connection shows up in the console as failed requests.
test.use({ expectErrors: true });

const read = (page: Page) => page.getByRole("button", { name: "Baca struk" });

test("splits a bill without internet, once the app is open", async ({ page, context }) => {
  await page.clock.install();
  await openSample(page, "cek");
  await page.waitForLoadState("networkidle");
  // The signal goes an hour into dinner.
  await page.clock.fastForward("01:00:00");
  await context.setOffline(true);
  for (const step of ["teman", "makan", "hasil"]) {
    await next(page).click();
    await page.waitForURL(`**/${step}`);
    await expect(rows(page).first()).toBeVisible();
  }
  await expect(rows(page).filter({ hasText: "Sari" })).toContainText("Rp50.242");
  await page.goBack();
  await expect(rows(page)).toHaveCount(7);
});

test("keeps the photo when the internet drops before a scan", async ({ page, context, browser }) => {
  await page.goto("/foto");
  await pickPhoto(page, await receiptPhoto(browser, "good"));
  await context.setOffline(true);
  await read(page).click();
  await expect(footer(page)).toContainText("Struknya gagal dibaca. Cek internet");
  await expect(page.getByAltText("Foto struk yang dipilih")).toBeVisible();

  await context.setOffline(false);
  await read(page).click();
  await page.waitForURL("**/cek");
  await expect(rows(page)).toHaveCount(3);
});

test("keeps the bill as it was when the internet drops halfway through a scan", async ({ page, context, browser }) => {
  await openSample(page, "cek");
  await page.goto("/foto");
  await pickPhoto(page, await receiptPhoto(browser, "slow"));
  page.once("dialog", (dialog) => dialog.accept());
  await read(page).click();
  await expect(footer(page)).toContainText("Lagi dibaca");
  // The phone loses its signal and the app gets closed before the answer is in.
  await context.setOffline(true);
  await page.close();

  await context.setOffline(false);
  const later = await context.newPage();
  await later.goto("/cek");
  await expect(rows(later)).toHaveCount(7);
});

for (const [name, open, button, message, wait, after] of [
  [
    "scan",
    async (page, browser) => {
      await page.goto("/foto");
      await pickPhoto(page, await receiptPhoto(browser, "good"));
    },
    "Baca struk",
    "Struknya gagal dibaca. Cek internet",
    61_000,
    "Pas, sama dengan total di struk",
  ],
  [
    "link",
    async (page) => {
      await openSample(page, "bagikan");
      await fillPayment(page);
    },
    "Buat link",
    "Link-nya gagal dibuat. Cek internet",
    31_000,
    "Kirim ke WhatsApp",
  ],
] satisfies [
  string,
  (page: Page, browser: import("@playwright/test").Browser) => Promise<void>,
  string,
  string,
  number,
  string,
][]) {
  test(`gives up on a ${name} when no answer ever comes`, async ({ page, browser }) => {
    await page.clock.install();
    await open(page, browser);
    // A connection that hangs: the request leaves, and nothing comes back.
    let hangs = true;
    await page.route("**/*", (route) => (hangs && route.request().method() === "POST" ? undefined : route.continue()));
    await page.getByRole("button", { name: button }).click();
    await expect(page.getByText(/^(Membaca struk|Sebentar)\.\.\.$/)).toBeVisible();
    await page.clock.runFor(wait);
    await expect(footer(page)).toContainText(message);

    hangs = false;
    await page.getByRole("button", { name: button }).click();
    await expect(shown(page.getByText(after))).toBeVisible();
  });
}

test("keeps the bill and payment details when the internet drops while sharing", async ({ page, context }) => {
  await openSample(page, "bagikan");
  await fillPayment(page);
  await context.setOffline(true);
  await page.getByRole("button", { name: "Buat link" }).click();
  await expect(footer(page)).toContainText("Link-nya gagal dibuat. Cek internet");

  await context.setOffline(false);
  await page.reload();
  await expect(field(page, "Nomor rekening")).toHaveValue("555 012 3456");
  await page.getByRole("button", { name: "Buat link" }).click();
  await page.goto(await sharedLink(page));
  await expect(page.getByRole("button", { name: "Sari" })).toBeVisible();
});

test("keeps the same link when the answer to a change gets lost", async ({ page }) => {
  const link = await shareSample(page);
  await field(page, "Bank").fill("BNI");
  // The server saves the change, but its answer never arrives.
  await page.route("**/api/bill", async (route) => {
    await route.fetch();
    await route.abort();
  });
  await page.getByRole("button", { name: "Perbarui link" }).click();
  await expect(footer(page)).toContainText("Link-nya gagal dibuat");
  await page.unroute("**/api/bill");
  await page.getByRole("button", { name: "Perbarui link" }).click();
  expect(await sharedLink(page)).toBe(link);
});
