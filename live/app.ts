import { test as base } from "@playwright/test";
import { PASS_AUDIENCE, PASS_HEADER } from "../lib/own-check";

/** GitHub's signed proof that this runs in the project's own workflow. It lasts a few minutes. */
async function getPass() {
  const { ACTIONS_ID_TOKEN_REQUEST_URL: url, ACTIONS_ID_TOKEN_REQUEST_TOKEN: token } = process.env;
  if (!url || !token) return null;
  const response = await fetch(`${url}&audience=${PASS_AUDIENCE}`, { headers: { Authorization: `Bearer ${token}` } });
  if (!response.ok) throw new Error(`GitHub gave no pass: ${response.status}`);
  return ((await response.json()) as { value: string }).value;
}

/** The live app turns automated browsers away, so these tests show a pass. Only the app itself gets to see it. */
export const test = base.extend<{ showPass: void }>({
  showPass: [
    async ({ context, baseURL }, run) => {
      await context.route(`${baseURL}/api/*`, async (route) => {
        const pass = await getPass();
        await route.continue({ headers: { ...route.request().headers(), ...(pass && { [PASS_HEADER]: pass }) } });
      });
      await run();
    },
    { auto: true },
  ],
});
export { expect } from "@playwright/test";
