import { expect, screens, test } from "./app";

for (const theme of ["light", "dark"] as const) {
  test.describe(`${theme} theme`, () => {
    // Tall enough for every screen, so the footer that sticks to the bottom hides nothing.
    test.use({ colorScheme: theme, viewport: { width: 390, height: 1000 } });

    for (const [name, open] of Object.entries(screens)) {
      test(`${name} still looks the same`, async ({ page, browser }) => {
        await open(page, browser);
        await expect(page).toHaveScreenshot(`${name}-${theme}.png`, {
          maxDiffPixelRatio: 0.005,
          // The link is different every time.
          mask: [page.locator("p", { hasText: /^http\S+\/b\// })],
        });
      });
    }
  });
}
