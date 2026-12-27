import { expect, shareSample, test } from "./app";

test("opens for 200 friends who tap the link at the same moment", async ({ page, request }) => {
  const link = await shareSample(page);
  const visits = await Promise.all(
    Array.from({ length: 200 }, async () => {
      const start = Date.now();
      const response = await request.get(link);
      return { ok: response.ok() && (await response.text()).includes("Bimo"), took: Date.now() - start };
    }),
  );
  expect(visits.filter((visit) => visit.ok)).toHaveLength(200);
  const slowest = Math.max(...visits.map((visit) => visit.took));
  console.log(`200 friends at once, slowest page ${slowest} ms`);
  expect(slowest).toBeLessThan(10_000);
});
