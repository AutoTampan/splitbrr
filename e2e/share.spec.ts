import type { BrowserContext, Page } from "@playwright/test";
import {
  behindTheScenes,
  billId,
  expect,
  field,
  fillPayment,
  footer,
  openSample,
  pickPhoto,
  receiptPhoto,
  shareSample,
  sharedLink,
  test,
} from "./app";

/** Notes what the phone really accepted to copy. Safari doesn't let a test read the clipboard. */
const noteCopies = async (context: BrowserContext) => {
  // Chrome without a window has nobody to allow copying. Safari has no such permission.
  if (context.browser()?.browserType().name() === "chromium") await context.grantPermissions(["clipboard-write"]);
  await context.addInitScript(() => {
    const write = navigator.clipboard.writeText.bind(navigator.clipboard);
    navigator.clipboard.writeText = async (text) => {
      await write(text);
      document.documentElement.dataset.copied = text;
    };
  });
};
const copied = (page: Page) => page.evaluate(() => document.documentElement.dataset.copied);

test("shares a bill that a friend can open, check and pay", async ({ page, browser, context }) => {
  await noteCopies(context);
  const link = await shareSample(page);
  await page.getByRole("button", { name: "Salin link" }).click();
  await expect.poll(() => copied(page)).toBe(link);

  // A friend has another phone, with nothing saved on it.
  const friend = await (await browser.newContext()).newPage();
  await noteCopies(friend.context());
  await friend.goto(link);
  await expect(friend).toHaveTitle("Patungan sama Raka");
  await expect(friend.getByRole("button", { name: "Raka" })).toHaveCount(0);
  for (const [name, amount] of [
    ["Sari", "Rp50.242"],
    ["Bimo", "Rp96.153"],
    ["Nadia", "Rp64.795"],
  ]) {
    await friend.getByRole("button", { name }).click();
    await expect(friend.locator("header")).toContainText(`${name} bayar ke Raka${amount}`);
  }
  for (const [button, text] of [
    ["Salin jumlah", "64795"],
    ["Salin nomor BCA", "5550123456"],
    ["Salin nomor GoPay", "081255501234"],
  ]) {
    await friend.getByRole("button", { name: button }).click();
    await expect.poll(() => copied(friend)).toBe(text);
  }

  await context.pages()[0].bringToFront();
  await field(page, "Bank").fill("BNI");
  await expect(footer(page)).toContainText("Ada yang berubah sejak link dibuat");
  await page.getByRole("button", { name: "Perbarui link" }).click();
  expect(await sharedLink(page)).toBe(link);
  await friend.reload();
  await friend.getByRole("button", { name: "Sari" }).click();
  await expect(friend.getByRole("button", { name: "Salin nomor BNI" })).toBeVisible();
  await friend.context().close();
});

test("refuses requests that come from another website", async ({ request, baseURL }) => {
  for (const path of ["/api/bill", "/api/scan"]) {
    for (const origin of ["https://example.com", "null"]) {
      expect((await request.post(baseURL + path, { headers: { origin }, data: {} })).status()).toBe(403);
    }
    expect((await request.post(baseURL + path, { data: {} })).status()).toBe(403);
  }
  // From the app itself, but not a bill.
  const own = { headers: { origin: baseURL! }, data: { shared: { bill: "forged" } } };
  expect((await request.post(`${baseURL}/api/bill`, own)).status()).toBe(400);
});

test("asks for complete payment details first", async ({ page }) => {
  await openSample(page, "bagikan");
  const create = page.getByRole("button", { name: "Buat link" });
  await expect(create).toBeDisabled();
  await fillPayment(page);
  await expect(create).toBeEnabled();
  await field(page, "E-wallet").fill("");
  await expect(create).toBeDisabled();
  await field(page, "Nomor HP").fill("");
  await expect(create).toBeEnabled();
});

test("remembers the link after a reload", async ({ page }) => {
  const link = await shareSample(page);
  await page.reload();
  expect(await sharedLink(page)).toBe(link);
});

test("keeps the key to a bill away from friends and search engines", async ({ page, request }) => {
  const link = await shareSample(page);
  const { secret } = await page.evaluate(() => JSON.parse(localStorage.getItem("splitbrr-bill-v1")!).link);
  expect(secret).toMatch(/^[0-9a-f]{48}$/);
  const html = await (await request.get(link)).text();
  expect(html).toContain("Bimo");
  expect(html).not.toContain(secret);
  expect(html).toMatch(/<meta name="robots" content="noindex/);
  expect(html).toMatch(/<meta name="referrer" content="no-referrer/);
});

test("can't be used to change someone else's bill", async ({ page, browser }) => {
  const link = await shareSample(page);

  // A stranger who knows the link pretends to own the bill, with a made-up key.
  const context = await browser.newContext();
  const stranger = await context.newPage();
  await openSample(stranger, "bagikan");
  await stranger.evaluate((id) => {
    const bill = JSON.parse(localStorage.getItem("splitbrr-bill-v1")!);
    bill.link = { id, secret: "0".repeat(48), sent: "" };
    localStorage.setItem("splitbrr-bill-v1", JSON.stringify(bill));
  }, billId(link));
  await stranger.reload();
  await fillPayment(stranger);
  await field(stranger, "Atas nama").fill("Penipu");
  await stranger.getByRole("button", { name: "Perbarui link" }).click();
  expect(await sharedLink(stranger)).not.toBe(link);

  await stranger.goto(link);
  await stranger.getByRole("button", { name: "Sari" }).click();
  await expect(stranger.getByText("Transfer ke Raka Pratama")).toBeVisible();
  await context.close();
});

test("shows names as plain text, even when they look like code", async ({ page }) => {
  await openSample(page, "teman");
  await field(page, "Nama teman").fill("<img src=x>");
  await page.keyboard.press("Enter");
  await page.goto("/bagikan");
  await fillPayment(page);
  await page.getByRole("button", { name: "Buat link" }).click();
  await page.goto(await sharedLink(page));
  await expect(page.getByRole("button", { name: "<img src=x>" })).toBeVisible();
  await expect(page.locator("img")).toHaveCount(0);
});

test.describe("when something goes wrong", () => {
  test.use({ expectErrors: true });

  test("says so when the link can't be made, and recovers", async ({ page }) => {
    await openSample(page, "bagikan");
    await fillPayment(page);
    await field(page, "Bank").fill("Bank Mogok");
    await page.getByRole("button", { name: "Buat link" }).click();
    await expect(footer(page)).toContainText("Link-nya gagal dibuat");
    await field(page, "Bank").fill("BCA");
    await page.getByRole("button", { name: "Buat link" }).click();
    expect(await sharedLink(page)).toContain("/b/");
  });

  test("lets a friend try again when the bill won't load", async ({ page }) => {
    const link = await shareSample(page);
    await behindTheScenes("break", link);
    await page.goto(link);
    await expect(page.getByRole("heading", { name: "Bill-nya belum kebuka" })).toBeVisible();
    await behindTheScenes("repair", link);
    await page.getByRole("button", { name: "Coba lagi" }).click();
    await expect(page.getByRole("button", { name: "Sari" })).toBeVisible();
  });

  test("explains an expired link, and gives the payer a new one", async ({ page, browser }) => {
    const link = await shareSample(page);
    await behindTheScenes("expire", link);
    const friend = await browser.newPage();
    await friend.goto(link);
    await expect(friend.getByRole("heading", { name: "Bill-nya nggak ketemu" })).toBeVisible();
    await friend.close();

    await field(page, "Bank").fill("BRI");
    await page.getByRole("button", { name: "Perbarui link" }).click();
    expect(await sharedLink(page)).not.toBe(link);
  });

  for (const id of ["abc", "tidakadabillnya1", "..%2F..%2Fapi"]) {
    test(`explains a link that never existed: ${id}`, async ({ page }) => {
      await page.goto(`/b/${id}`);
      await expect(page.getByRole("heading", { name: "Bill-nya nggak ketemu" })).toBeVisible();
    });
  }
});

test("explains when a network has made too many links, and keeps the bill", async ({ page, request, baseURL }) => {
  await openSample(page, "bagikan");
  await fillPayment(page);
  const sent = page.waitForRequest("**/api/bill");
  await page.getByRole("button", { name: "Buat link" }).click();
  const data = (await sent).postDataJSON();
  await sharedLink(page);

  const create = () => request.post(`${baseURL}/api/bill`, { headers: { origin: baseURL! }, data });
  const answers = await Promise.all(Array.from({ length: 60 }, async () => (await create()).json()));
  expect(answers.filter((answer) => answer.problem === "limit")).toHaveLength(1);

  await page.evaluate(() => {
    const bill = JSON.parse(localStorage.getItem("splitbrr-bill-v1")!);
    delete bill.link;
    localStorage.setItem("splitbrr-bill-v1", JSON.stringify(bill));
  });
  await page.reload();
  await page.getByRole("button", { name: "Buat link" }).click();
  await expect(footer(page)).toContainText("Lagi banyak banget yang bikin link");
  await expect(field(page, "Nomor rekening")).toHaveValue("555 012 3456");
});

test("says what to do when someone is taken for a robot", async ({ page, browser }) => {
  await page.route(/\/api\/(bill|scan)$/, (route) => route.fulfill({ json: { problem: "robot" } }));
  await page.goto("/foto");
  await pickPhoto(page, await receiptPhoto(browser, "good"));
  await page.getByRole("button", { name: "Baca struk" }).click();
  await expect(footer(page)).toContainText("Kamu kebaca sebagai robot");

  await openSample(page, "bagikan");
  await fillPayment(page);
  await page.getByRole("button", { name: "Buat link" }).click();
  await expect(footer(page)).toContainText("Kamu kebaca sebagai robot");
});
