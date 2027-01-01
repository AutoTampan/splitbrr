import { expect, screens, test, toast } from "./app";

for (const theme of ["light", "dark"] as const) {
  test.describe(`${theme} theme`, () => {
    // Tall enough for every screen, so the footer that sticks to the bottom hides nothing.
    test.use({ colorScheme: theme, viewport: { width: 390, height: 1000 } });

    for (const [name, open] of Object.entries(screens)) {
      test(`${name} still looks the same`, async ({ page, browser }) => {
        // Its words change while it waits, so here the clock stands still.
        if (name === "membaca") await page.clock.install();
        await open(page, browser);
        if (name !== "membaca") await expect(toast(page)).toHaveCount(0);
        await expect(page).toHaveScreenshot(`${name}-${theme}.png`, {
          maxDiffPixels: 200,
          // The link is different every time.
          mask: [page.locator("p", { hasText: /^http\S+\/b\// })],
        });
      });
    }
  });
}
