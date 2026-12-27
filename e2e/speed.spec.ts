import { chromium } from "@playwright/test";
import lighthouse, { type RunnerResult } from "lighthouse";
import { expect, shareSample, test } from "./app";

const PORT = 9333;
const RUNS = 3;

/** Lighthouse's phone test: a mid-range phone on slow 4G. Takes the middle of a few runs, as single runs vary. */
async function measure(url: string) {
  const browser = await chromium.launch({ args: [`--remote-debugging-port=${PORT}`] });
  try {
    const results: RunnerResult[] = [];
    for (let run = 0; run < RUNS; run++) {
      const result = await lighthouse(url, {
        port: PORT,
        output: "html",
        onlyCategories: ["performance", "accessibility", "best-practices"],
      });
      results.push(result!);
    }
    const score = (result: RunnerResult) => result.lhr.categories.performance.score ?? 0;
    return results.sort((a, b) => score(a) - score(b))[Math.floor(RUNS / 2)];
  } finally {
    await browser.close();
  }
}

for (const [name, path] of [
  ["start screen", "/"],
  ["friend's page", "/b/"],
]) {
  test(`the ${name} loads fast on a phone`, async ({ page, baseURL }, testInfo) => {
    test.setTimeout(180_000);
    const url = path === "/b/" ? await shareSample(page) : baseURL + path;
    const { lhr, report } = await measure(url);
    await testInfo.attach("lighthouse.html", { body: String(report), contentType: "text/html" });

    const scores = Object.fromEntries(
      Object.values(lhr.categories).map(({ id, score }) => [id, Math.round((score ?? 0) * 100)]),
    );
    const largestPaint = Math.round(lhr.audits["largest-contentful-paint"].numericValue ?? 0);
    console.log(name, scores, `largest paint ${largestPaint} ms`);
    expect.soft(scores.performance).toBeGreaterThanOrEqual(85);
    expect.soft(scores.accessibility).toBe(100);
    expect.soft(scores["best-practices"]).toBeGreaterThanOrEqual(95);
  });
}
