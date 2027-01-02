import { randomUUID } from "node:crypto";
import { type Browser, type Locator, type Page, expect, test as base } from "@playwright/test";
import { type AnswerName, answers } from "./stand-ins/answers";

/**
 * Safari's engine reports this when a page is left or reloaded while Next.js is still preloading other screens.
 * It can't be a real access problem, because the address is the app's own. Playwright turns "http://" into "http: /".
 */
const leftWhilePreloading =
  /^Fetch API cannot load http:\s?\/+localhost:3111\/\S*[?&]_rsc=\S+ due to access control checks\.$/;

/** Fails a test when the page logs an error, unless the test expects some. */
export const test = base.extend<{ expectErrors: boolean; watchErrors: void }>({
  // Every test is on a network of its own, or together they would reach the limits for one.
  extraHTTPHeaders: async ({}, run) => run({ "x-real-ip": randomUUID() }),
  expectErrors: [false, { option: true }],
  watchErrors: [
    async ({ context, expectErrors }, run) => {
      const errors: string[] = [];
      const add = (error: string) => !leftWhilePreloading.test(error) && errors.push(error);
      context.on("console", (message) => message.type() === "error" && add(message.text()));
      context.on("weberror", (error) => add(String(error.error())));
      await run();
      if (!expectErrors) expect(errors, "errors in the browser console").toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

/** Next.js keeps earlier screens in the page, hidden. This looks only at the one on display. */
export const shown = (locator: Locator) => locator.filter({ visible: true });
export const field = (page: Page, label: string) => shown(page.getByLabel(label));
export const discountField = (page: Page) => shown(page.getByRole("textbox", { name: /^Diskon/ }));
export const footer = (page: Page) => shown(page.locator("footer"));
export const next = (page: Page) => footer(page).getByRole("link");
export const rows = (page: Page) => shown(page.locator("main li"));

/** The short message on top of the app. */
export const toast = (page: Page) => page.locator(".toast");
/** The pop-up that covers the screen while a receipt is being read. */
export const reading = (page: Page) => page.getByRole("dialog");

/** Opens the sample dinner and walks to a step. */
export async function openSample(page: Page, step: "cek" | "teman" | "makan" | "hasil" | "bagikan" = "cek") {
  await page.goto("/");
  await page.getByRole("button", { name: "Coba pakai bill contoh" }).click();
  for (const at of ["cek", "teman", "makan", "hasil", "bagikan"]) {
    await page.waitForURL(`**/${at}`);
    if (at === step) break;
    await next(page).click();
  }
  await expect(shown(page.getByRole("heading", { level: 1 }))).toBeVisible();
}

export async function fillPayment(page: Page) {
  await field(page, "Bank").fill("BCA");
  await field(page, "Nomor rekening").fill("555 012 3456");
  await field(page, "E-wallet").fill("GoPay");
  await field(page, "Nomor HP").fill("0812 5550 1234");
  await field(page, "Atas nama").fill("Raka Pratama");
}

/** The link in the WhatsApp message, once there is one. */
export async function sharedLink(page: Page) {
  const href = await footer(page).getByRole("link", { name: "Kirim ke WhatsApp" }).getAttribute("href");
  const message = new URL(href!).searchParams.get("text")!;
  return message.match(/http\S+/)![0];
}

export async function shareSample(page: Page) {
  await openSample(page, "bagikan");
  await fillPayment(page);
  await page.getByRole("button", { name: "Buat link" }).click();
  return sharedLink(page);
}

export const billId = (link: string) => link.split("/").at(-1)!;

/** Asks the stand-in database to do something to a saved bill. */
export const behindTheScenes = (action: "break" | "repair" | "expire", link: string) =>
  fetch(`http://localhost:3112/${action}/${billId(link)}`, { method: "POST" });

/** A photo of a made-up receipt. The stand-in for Gemini answers by its width. */
export async function receiptPhoto(browser: Browser, answer: AnswerName) {
  const page = await browser.newPage({ viewport: { width: answers[answer].width, height: 560 }, deviceScaleFactor: 1 });
  const line = (width: number) => `<p style="height:10px;width:${width}%;background:#444;margin:0 0 22px"></p>`;
  await page.setContent(`<body style="margin:0;padding:40px;background:#8a7a66">
    <div style="background:#fdfdf8;padding:30px">${[50, 90, 80, 95, 70, 85, 90, 60, 95].map(line).join("")}</div>`);
  const jpeg = await page.screenshot({ type: "jpeg" });
  await page.close();
  // Phones write where a photo was taken into a block like this one.
  const details = Buffer.from("Exif\0\0GPS -6.2,106.8");
  const marker = Buffer.from([0xff, 0xe1, 0, details.length + 2]);
  return {
    name: "struk.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.concat([jpeg.subarray(0, 2), marker, details, jpeg.subarray(2)]),
  };
}

export async function pickPhoto(page: Page, photo: Awaited<ReturnType<typeof receiptPhoto>>) {
  await shown(page.locator("label", { hasText: "Pilih dari galeri" }))
    .locator("input")
    .setInputFiles(photo);
}

/** Every main screen, and how to get there. */
export const screens: Record<string, (page: Page, browser: Browser) => Promise<unknown>> = {
  mulai: (page) => page.goto("/"),
  foto: async (page, browser) => {
    await page.goto("/foto");
    await pickPhoto(page, await receiptPhoto(browser, "good"));
    await expect(page.getByAltText("Foto struk yang dipilih")).toBeVisible();
  },
  membaca: async (page, browser) => {
    await page.goto("/foto");
    await pickPhoto(page, await receiptPhoto(browser, "slow"));
    await page.route("**/api/scan", () => {});
    await page.getByRole("button", { name: "Baca struk" }).click();
    await expect(reading(page)).toBeVisible();
  },
  "gagal-baca": async (page, browser) => {
    await page.goto("/foto");
    await pickPhoto(page, await receiptPhoto(browser, "notAReceipt"));
    await page.getByRole("button", { name: "Baca struk" }).click();
    await expect(footer(page)).toContainText("Struknya nggak kebaca");
  },
  cek: (page) => openSample(page, "cek"),
  "cek-selisih": async (page) => {
    await openSample(page, "cek");
    await field(page, "Total di struk").fill("275000");
    await expect(footer(page)).toContainText("Masih kurang Rp572");
  },
  "cek-persen": async (page) => {
    await openSample(page, "cek");
    await shown(page.getByRole("button", { name: "%", exact: true })).click();
    await expect(discountField(page)).toHaveValue("10");
  },
  "ubah-item": async (page) => {
    await openSample(page, "cek");
    await rows(page).first().getByRole("button").click();
    await expect(page.getByRole("dialog")).toBeVisible();
  },
  teman: (page) => openSample(page, "teman"),
  makan: (page) => openSample(page, "makan"),
  hasil: (page) => openSample(page, "hasil"),
  bagikan: (page) => shareSample(page),
  "halaman-teman": async (page) => {
    await page.goto(await shareSample(page));
    await page.getByRole("button", { name: "Bimo" }).click();
    await expect(page.getByText("Rp96.153")).toBeVisible();
  },
  "link-mati": (page) => page.goto("/b/tidakadabillnya1"),
};
