import {
  discountField,
  expect,
  field,
  fillPayment,
  footer,
  next,
  openSample,
  rows,
  sharedLink,
  shown,
  test,
} from "./app";

const names = [
  "👨‍👩‍👧‍👦 Keluarga",
  "R🔥",
  "Ñandú",
  "李小龙",
  "محمد",
  "O'Brien & Co",
  "Raden Mas Adipati Joyo 3",
  "Bu Tini",
  "bu tuti",
  "Z",
  "123",
  "Ayu",
  "Dewi",
  "Eko",
  "Fajar",
];

test("splits between 15 friends with names of every kind", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Ketik sendiri" }).click();
  await page.getByRole("button", { name: "Tambah item" }).click();
  await page.getByLabel("Nama item").fill("Nasi 🍚 tumpeng");
  await page.getByLabel("Harga total (Rp)").fill("1000001");
  await page.getByRole("button", { name: "Simpan", exact: true }).click();
  await field(page, "Pajak").fill("100000");
  await next(page).click();
  await page.waitForURL("**/teman");
  for (const name of names) {
    await field(page, "Nama teman").fill(name);
    await page.keyboard.press("Enter");
  }
  await expect(rows(page)).toHaveCount(15);
  await next(page).click();

  await page.waitForURL("**/makan");
  const buttons = shown(page.getByRole("group", { name: "Yang makan Nasi" }).getByRole("button"));
  await expect(buttons.nth(0)).toHaveText("👨‍👩‍👧‍👦");
  await expect(buttons.nth(1)).toHaveText("R🔥");
  for (const button of await buttons.all()) await button.click();
  await next(page).click();

  await page.waitForURL("**/hasil");
  const amounts = (
    await rows(page)
      .getByText(/^Rp[\d.]+$/)
      .allInnerTexts()
  ).map((text) => Number(text.replace(/\D/g, "")));
  expect(amounts.reduce((sum, amount) => sum + amount)).toBe(1_100_001);
  // 1.100.001 / 15 = 73.333,4
  expect(amounts.slice(1)).toEqual(Array(14).fill(73_333));

  await next(page).click();
  await page.waitForURL("**/bagikan");
  await fillPayment(page);
  await page.getByRole("button", { name: "Buat link" }).click();
  await page.goto(await sharedLink(page));
  for (const name of names.slice(1)) {
    await page.getByRole("button", { name, exact: true }).click();
    await expect(page.locator("header")).toContainText("Rp73.333");
  }
});

test("handles a discount that covers everything, and refuses one that is bigger", async ({ page }) => {
  await openSample(page, "cek");
  await field(page, "Total di struk").fill("");
  await field(page, "Servis").fill("");
  await field(page, "Pajak").fill("");
  await discountField(page).fill("264001");
  await expect(footer(page)).toContainText("Diskonnya lebih besar dari subtotal");
  await expect(footer(page).getByRole("button", { name: "Lanjut" })).toBeDisabled();

  await discountField(page).fill("264000");
  for (const step of ["teman", "makan", "hasil"]) {
    await next(page).click();
    await page.waitForURL(`**/${step}`);
  }
  for (const row of await rows(page).all()) await expect(row).toContainText("Rp0");
});

test("gives the same result after going back halfway to change something", async ({ page }) => {
  await openSample(page, "hasil");
  for (const step of ["makan", "teman", "cek"]) {
    await shown(page.getByRole("link", { name: "Kembali" })).click();
    await page.waitForURL(`**/${step}`);
  }
  await rows(page).filter({ hasText: "Es kelapa muda" }).getByRole("button").click();
  await page.getByLabel("Harga total (Rp)").fill("23000");
  await page.getByRole("button", { name: "Simpan", exact: true }).click();
  await field(page, "Total di struk").fill("275428");
  for (const step of ["teman", "makan", "hasil"]) {
    await next(page).click();
    await page.waitForURL(`**/${step}`);
  }
  await expect(shown(page.locator("main"))).toContainText("Total semuanya, pas dengan strukRp275.428");
});

test("doesn't make an iPhone zoom in when a field is tapped", async ({ page }) => {
  // Safari on iPhone zooms in on any field with letters smaller than 16px, and stays zoomed in.
  const small = () =>
    page.evaluate(() =>
      [...document.querySelectorAll("input:not([type=file]), select, textarea")]
        .filter((element) => element.checkVisibility() && parseFloat(getComputedStyle(element).fontSize) < 16)
        .map((element) => element.id),
    );
  await openSample(page, "cek");
  expect(await small()).toEqual([]);
  await rows(page).first().getByRole("button").click();
  expect(await small()).toEqual([]);
  await page.keyboard.press("Escape");
  await page.goto("/teman");
  await expect(field(page, "Yang bayar ke kasir")).toBeVisible();
  expect(await small()).toEqual([]);
  await page.goto("/bagikan");
  await expect(field(page, "Bank")).toBeVisible();
  expect(await small()).toEqual([]);
});
