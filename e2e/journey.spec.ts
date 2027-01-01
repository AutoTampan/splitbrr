import type { Page } from "@playwright/test";
import {
  behindTheScenes,
  discountField,
  expect,
  field,
  footer,
  next,
  openSample,
  rows,
  shareSample,
  shown,
  test,
} from "./app";

const theme = (page: Page) => page.evaluate(() => document.documentElement.dataset.theme);

async function addItem(page: Page, name: string, price: string, button: string) {
  await page.getByLabel("Nama item").fill(name);
  await page.getByLabel("Harga total (Rp)").fill(price);
  await page.getByRole("button", { name: button, exact: true }).click();
}

test("types in a bill, assigns the items and gets shares that add up", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Ketik sendiri" }).click();
  await expect(footer(page).getByRole("button")).toBeDisabled();

  await page.getByRole("button", { name: "Tambah item" }).click();
  await addItem(page, "Bakso", "25.001", "Simpan, tambah lagi");
  await addItem(page, "Es jeruk", "10000", "Simpan");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(rows(page)).toHaveCount(2);
  await field(page, "Pajak").fill("3500");
  await field(page, "Total di struk").fill("38500");

  // One Rupiah off can only be the restaurant's rounding.
  await expect(footer(page)).toContainText("Lebih Rp1 dari struk");
  await expect(footer(page).getByRole("button", { name: "Lanjut" })).toBeDisabled();
  await page.getByRole("button", { name: "Ini pembulatan" }).click();
  await expect(footer(page)).toContainText("Pas, sama dengan total di struk");
  await next(page).click();

  await page.waitForURL("**/teman");
  for (const name of ["Tia", "Yudi", "yudi", "Eka"]) {
    await field(page, "Nama teman").fill(name);
    await page.keyboard.press("Enter");
    if (name === "yudi") await expect(shown(page.getByText("yudi sudah ada"))).toBeVisible();
  }
  await expect(rows(page)).toHaveCount(3);
  await field(page, "Yang bayar ke kasir").selectOption("Eka");
  await next(page).click();

  await page.waitForURL("**/makan");
  await expect(footer(page)).toContainText("2 item belum ada yang makan");
  const bakso = page.getByRole("group", { name: "Yang makan Bakso" });
  for (const name of ["Tia", "Yudi", "Eka"]) await bakso.getByRole("button", { name }).click();
  await page.getByRole("group", { name: "Yang makan Es jeruk" }).getByRole("button", { name: "Eka" }).click();
  await next(page).click();

  await page.waitForURL("**/hasil");
  const amounts = (
    await rows(page)
      .getByText(/^Rp[\d.]+$/)
      .allInnerTexts()
  ).map((text) => Number(text.replace(/\D/g, "")));
  expect(amounts).toHaveLength(3);
  expect(amounts.reduce((sum, amount) => sum + amount)).toBe(38_500);
});

test("splits the sample dinner to the Rupiah and explains it", async ({ page }) => {
  await openSample(page, "hasil");
  for (const [name, amount] of [
    ["Raka (yang bayar)", "Rp63.238"],
    ["Sari", "Rp50.242"],
    ["Bimo", "Rp96.153"],
    ["Nadia", "Rp64.795"],
  ]) {
    await expect(rows(page).filter({ hasText: name })).toContainText(amount);
  }
  const sari = rows(page).filter({ hasText: "Sari" });
  await expect(sari).not.toContainText("Cah kangkung");
  await sari.getByRole("button").click();
  await expect(sari).toContainText("Cah kangkung dibagi 3");
  await expect(sari).toContainText("9.333");
});

test("goes back with the browser's button and keeps every change", async ({ page }) => {
  await openSample(page, "makan");
  await page.goBack();
  await page.waitForURL("**/teman");
  await page.getByRole("button", { name: "Hapus Nadia" }).click();
  await page.goForward();
  await page.waitForURL("**/makan");
  // Only Nadia had the es kelapa, so nobody is left to pay for it.
  await expect(footer(page)).toContainText("1 item belum ada yang makan");
  await expect(shown(page.getByRole("button", { name: "Nadia" }))).toHaveCount(0);
});

test("keeps the bill after a reload and offers it on the next visit", async ({ page }) => {
  await openSample(page, "hasil");
  await page.reload();
  await expect(rows(page).filter({ hasText: "Sari" })).toContainText("Rp50.242");

  await page.goto("/");
  await page.getByRole("button", { name: "Lanjut bill terakhir" }).click();
  await page.waitForURL("**/cek");
  await expect(rows(page)).toHaveCount(7);

  await page.goto("/");
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Mulai bill baru" }).click();
  await expect(page.getByRole("link", { name: "Foto struk" })).toBeVisible();
});

test("starts over when the saved bill is damaged", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("splitbrr-bill-v1", '{"items":'));
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Foto struk" })).toBeVisible();
});

test("points to what is missing when someone skips ahead", async ({ page }) => {
  await page.goto("/hasil");
  await expect(page.getByText("Belum ada yang makan.")).toBeVisible();
  await page.getByRole("link", { name: "Benerin dulu" }).click();
  await page.waitForURL("**/teman");
});

test("edits and removes an item", async ({ page }) => {
  await openSample(page, "cek");
  await rows(page).filter({ hasText: "Nasi putih" }).getByRole("button").click();
  await expect(page.getByLabel("Nama item")).toHaveValue("Nasi putih");
  await page.getByLabel("Harga total (Rp)").fill("20000");
  await page.getByRole("button", { name: "Simpan", exact: true }).click();
  await expect(footer(page)).toContainText("Masih kurang Rp1.000 dari struk");

  await rows(page).filter({ hasText: "Es kelapa muda" }).getByRole("button").click();
  await page.getByRole("button", { name: "Hapus item" }).click();
  await expect(rows(page)).toHaveCount(6);
});

test("takes a discount as a percentage, which follows the items", async ({ page }) => {
  await openSample(page, "cek");
  const discount = discountField(page);
  const percent = shown(page.getByRole("button", { name: "%", exact: true }));
  await expect(discount).toHaveValue("26.400");
  await percent.click();
  await expect(discount).toHaveValue("10");
  await expect(footer(page)).toContainText("Pas, sama dengan total di struk");

  // 12,5% of 264.000 is 33.000, so the total drops by 6.600.
  await discount.fill("12,5");
  await expect(footer(page)).toContainText("Masih kurang Rp6.600 dari struk");
  await discount.fill("150");
  await expect(discount).toHaveValue("12,5");

  await rows(page).filter({ hasText: "Es kelapa muda" }).getByRole("button").click();
  await page.getByRole("button", { name: "Hapus item" }).click();
  await page.reload();
  await expect(discount).toHaveValue("12,5");
  await shown(page.getByRole("button", { name: "Rp", exact: true })).click();
  await expect(discount).toHaveValue("30.250");

  // Someone who typed 1 and meant 1% only has to tap the switch.
  await discount.fill("1");
  await percent.click();
  await expect(discount).toHaveValue("1");
  await expect(shown(page.locator("main"))).toContainText("Diskon 2.420");
});

test("splits evenly when the bill can be divided evenly", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Ketik sendiri" }).click();
  await page.getByRole("button", { name: "Tambah item" }).click();
  await addItem(page, "tuki", "20001", "Simpan");
  await discountField(page).fill("1");
  await next(page).click();
  for (const name of ["yuk", "hj"]) {
    await field(page, "Nama teman").fill(name);
    await page.keyboard.press("Enter");
  }
  await next(page).click();
  for (const name of ["yuk", "hj"]) await shown(page.getByRole("button", { name, exact: true })).click();
  await next(page).click();
  await page.waitForURL("**/hasil");
  for (const name of ["yuk", "hj"]) await expect(rows(page).filter({ hasText: name })).toContainText("Rp10.000");
  await expect(shown(page.locator("main"))).not.toContainText("Sisa pembulatan");
});

test("keeps the thousands dots and the cursor in place while typing an amount", async ({ page }) => {
  await openSample(page, "cek");
  const tax = field(page, "Pajak");
  await tax.fill("");
  await tax.pressSequentially("3500");
  await expect(tax).toHaveValue("3.500");
  await tax.press("Home");
  await tax.press("1");
  await expect(tax).toHaveValue("13.500");
  await expect.poll(() => tax.evaluate((input: HTMLInputElement) => input.selectionStart)).toBe(1);
  await tax.press("Backspace");
  await expect(tax).toHaveValue("3.500");
});

for (const device of ["light", "dark"] as const) {
  test(`follows a ${device} phone until the theme is switched, then remembers`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: device });
    await openSample(page, "cek");
    expect(await theme(page)).toBe(device);
    await shown(page.getByRole("button", { name: "Ganti tema" })).click();
    await page.reload();
    expect(await theme(page)).toBe(device === "light" ? "dark" : "light");
  });
}

for (const [name, open] of [
  ["a link that doesn't exist", async () => "/b/tidakadabillnya1"],
  [
    "a bill that won't load",
    async (page) => {
      const link = await shareSample(page);
      await behindTheScenes("break", link);
      return link;
    },
  ],
] satisfies [string, (page: Page) => Promise<string>][]) {
  test.describe(name, () => {
    test.use({ colorScheme: "dark", expectErrors: true });

    test("is dark on a dark phone too", async ({ page }) => {
      await page.goto(await open(page));
      await expect(page.getByRole("heading", { name: /^Bill-nya/ })).toBeVisible();
      expect(await theme(page)).toBe("dark");
    });
  });
}

test.describe("with motion", () => {
  test.use({ contextOptions: { reducedMotion: "no-preference" } });

  test("skips the intro on a tap, and replays it only from the cookie", async ({ page }) => {
    const playing = page.locator(".intro-play");
    const start = page.getByRole("button", { name: "Ketik sendiri" });
    const cookie = page.locator(".intro-cookie");
    await page.goto("/");
    await expect(playing).toBeVisible();
    await page.touchscreen.tap(20, 200);
    await expect(playing).toHaveCount(0);
    await expect(start).toBeInViewport({ ratio: 1 });

    // Everywhere around the cookie, long enough after skipping.
    await page.waitForTimeout(700);
    const box = (await cookie.boundingBox())!;
    const middle = box.y + box.height / 2;
    for (const [x, y] of [
      [20, 60],
      [8, middle],
      [382, middle],
      [box.x + 4, box.y + 4],
    ]) {
      await page.touchscreen.tap(x, y);
      await page.waitForTimeout(50);
      await expect(playing, `after a tap at ${x}, ${y}`).toHaveCount(0);
    }

    const tapCookie = () => page.touchscreen.tap(box.x + box.width * 0.35, middle);
    await tapCookie();
    await expect(playing).toBeVisible();
    await tapCookie();
    await expect(playing).toHaveCount(0);
    // An eager double tap skips, and doesn't start it again.
    await tapCookie();
    await page.waitForTimeout(50);
    await expect(playing).toHaveCount(0);
  });

  test("plays the intro once, and slides screens the right way", async ({ page }) => {
    const running = () => page.evaluate(() => document.getAnimations().length);
    const slide = () => page.evaluate(() => document.documentElement.dataset.slide);
    await page.goto("/");
    expect(await running()).toBeGreaterThan(5);
    await expect(page.locator(".intro-play")).toHaveCount(0, { timeout: 8_000 });

    await page.getByRole("button", { name: "Coba pakai bill contoh" }).click();
    await page.waitForURL("**/cek");
    await expect.poll(slide).toBe("forward");
    await page.goBack();
    await page.waitForURL(/\/$/);
    await expect.poll(slide).toBe("back");
    await expect(page.locator(".intro-play")).toHaveCount(0);
  });
});

test.describe("on a very small phone", () => {
  test.use({ viewport: { width: 320, height: 568 } });

  test("fits long names and big amounts without scrolling sideways", async ({ page }) => {
    await openSample(page, "cek");
    await rows(page).first().getByRole("button").click();
    await addItem(page, "Guramebakarbumburujakpedasmanisspesialkeluargabesar", "9999999", "Simpan");
    await field(page, "Total di struk").fill("");
    for (const step of ["cek", "teman", "makan", "hasil", "bagikan"]) {
      await page.waitForURL(`**/${step}`);
      expect(await page.evaluate(() => document.documentElement.scrollWidth), step).toBeLessThanOrEqual(320);
      if (step !== "bagikan") await next(page).click();
    }
  });
});

test("keeps who paid on screen, however many friends there are", async ({ page }) => {
  await openSample(page, "teman");
  for (const name of ["Tika", "Yoga", "Dewi", "Putri", "Eka"]) {
    await field(page, "Nama teman").fill(name);
    await page.keyboard.press("Enter");
  }
  await expect(rows(page)).toHaveCount(9);
  const payer = field(page, "Yang bayar ke kasir");
  await page.evaluate(() => scrollTo(0, 0));
  await expect(payer).toBeInViewport({ ratio: 1 });
  await payer.selectOption("Dewi");
  await expect(rows(page).filter({ hasText: "Yang bayar" })).toHaveText(/Dewi/);

  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await expect(payer).toBeInViewport({ ratio: 1 });
  const last = (await rows(page).last().boundingBox())!;
  const bar = (await footer(page).boundingBox())!;
  expect(last.y + last.height).toBeLessThanOrEqual(bar.y);

  await page.getByRole("button", { name: "Hapus Dewi" }).click();
  await expect(rows(page).filter({ hasText: "Yang bayar" })).toHaveText(/Raka/);
});
