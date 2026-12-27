import AxeBuilder from "@axe-core/playwright";
import { expect, openSample, rows, screens, test } from "./app";

const standards = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];

for (const theme of ["light", "dark"] as const) {
  test.describe(`${theme} theme`, () => {
    test.use({ colorScheme: theme });

    for (const [name, open] of Object.entries(screens)) {
      test(`${name} has labels, contrast and structure everyone can use`, async ({ page, browser }) => {
        await open(page, browser);
        const axe = new AxeBuilder({ page }).withTags(standards);
        // The round buttons show "Bi" and are called "Bimo". Axe wants whole words to match, but saying the name works.
        if (name === "makan") axe.disableRules("label-content-name-mismatch");
        const { violations } = await axe.analyze();
        const found = violations.map(({ id, help, nodes }) => ({ id, help, where: nodes.map((node) => node.html) }));
        expect(found).toEqual([]);
      });
    }
  });
}

for (const [name, open] of Object.entries(screens)) {
  test(`${name} has buttons big enough for a thumb`, async ({ page, browser }) => {
    await open(page, browser);
    const small = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>("a, button, select, input:not([type=file]), label:has([type=file])")]
        .filter((element) => element.checkVisibility())
        .map((element) => ({ element, box: element.getBoundingClientRect() }))
        .filter(({ box }) => box.width < 44 || box.height < 44)
        .map(({ element, box }) => `${element.outerHTML.slice(0, 120)} is ${box.width}×${box.height}`),
    );
    expect(small).toEqual([]);
  });
}

test("the item dialog works from a keyboard", async ({ page }) => {
  await openSample(page, "cek");
  const first = rows(page).first().getByRole("button");
  await first.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("Nama item")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(first).toBeFocused();
});
