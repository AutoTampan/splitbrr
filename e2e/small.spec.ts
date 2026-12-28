import type { Page } from "@playwright/test";
import { discountField, expect, field, fillPayment, next, openSample, rows, screens, sharedLink, test } from "./app";

/** Enlarges all text, like the text size setting on a phone does. */
const enlargeText = (page: Page, percent: number) =>
  page.addInitScript((percent) => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(
      `html { -webkit-text-size-adjust: ${percent}% !important; text-size-adjust: ${percent}% !important; }`,
    );
    document.adoptedStyleSheets = [sheet];
  }, percent);

/** Text or controls that stick out of the screen, or out of a box that hides the rest. */
const cutOff = (page: Page) =>
  page.evaluate(() => {
    const found = new Set<string>();
    const screen = document.documentElement.clientWidth;
    if (document.documentElement.scrollWidth > screen) found.add("the page scrolls sideways");
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const look = (what: string, from: Element, { left, right, width }: DOMRect) => {
      if (!width || !from.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return;
      if (from.closest(".sr-only, [aria-hidden=true]")) return;
      if (left < -1 || right > screen + 1) found.add(`${what} sticks out of the screen`);
      for (let box = from as Element | null; box; box = box.parentElement) {
        const { overflowX, textOverflow } = getComputedStyle(box);
        if (overflowX === "auto" || overflowX === "scroll") return;
        const edge = box.getBoundingClientRect();
        if (overflowX !== "visible" && textOverflow !== "ellipsis" && (left < edge.left - 1 || right > edge.right + 1))
          found.add(`${what} is cut off`);
      }
    };
    while (walker.nextNode()) {
      const text = walker.currentNode as Text;
      if (!text.data.trim() || !text.parentElement) continue;
      const range = document.createRange();
      range.selectNodeContents(text);
      look(`"${text.data.trim().slice(0, 40)}"`, text.parentElement, range.getBoundingClientRect());
    }
    for (const control of document.querySelectorAll("a, button, input, select"))
      look(
        control.getAttribute("aria-label") ?? control.id ?? control.tagName,
        control,
        control.getBoundingClientRect(),
      );
    for (const input of document.querySelectorAll<HTMLInputElement>("input:not([type=file])"))
      if (input.checkVisibility() && input.scrollWidth > input.clientWidth + 1)
        found.add(`the value of ${input.id || input.name} doesn't fit`);
    return [...found];
  });

for (const [size, viewport, percent] of [
  ["a very small phone", { width: 320, height: 568 }, 100],
  ["large text", { width: 360, height: 740 }, 150],
  ["the largest text", { width: 390, height: 780 }, 200],
] as const) {
  test.describe(`with ${size}`, () => {
    test.use({ viewport });
    for (const [name, open] of Object.entries(screens)) {
      test(`${name} fits`, async ({ page, browser }) => {
        if (percent !== 100) await enlargeText(page, percent);
        await open(page, browser);
        expect(await cutOff(page)).toEqual([]);
      });
    }
  });
}

test.describe("a wedding-sized bill on a very small phone", () => {
  test.use({ viewport: { width: 320, height: 568 } });
  test("fits on every screen", async ({ page }) => {
    await openSample(page, "cek");
    await rows(page).nth(3).getByRole("button").click();
    await page.getByLabel("Harga total (Rp)").fill("987654321");
    expect(await cutOff(page)).toEqual([]);
    await page.getByRole("button", { name: "Simpan" }).click();
    await discountField(page).fill("123456789");
    await field(page, "Servis").fill("98765432");
    await field(page, "Pajak").fill("98765432");
    await field(page, "Total di struk").fill("1061944396");
    expect(await cutOff(page)).toEqual([]);
    for (const step of ["teman", "makan", "hasil", "bagikan"]) {
      await next(page).click();
      await page.waitForURL(`**/${step}`);
      expect(await cutOff(page)).toEqual([]);
    }
    await fillPayment(page);
    await field(page, "Bank").fill("Bank Syariah Indonesia");
    await page.getByRole("button", { name: "Buat link" }).click();
    await page.goto(await sharedLink(page));
    await page.getByRole("button", { name: "Bimo" }).click();
    expect(await cutOff(page)).toEqual([]);
  });
});
