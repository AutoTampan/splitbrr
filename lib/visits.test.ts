import { expect, test } from "vitest";
import { screenOnly } from "./visits";

const app = "https://splitbrr.vercel.app";

test.each([
  ["/b/Zk3vQ9xT2mLp", "/b/[id]"],
  ["/b/Zk3vQ9xT2mLp/", "/b/[id]"],
  ["/b/Zk3vQ9xT2mLp/lagi?dari=wa#raka", "/b/[id]"],
  ["/B/Zk3vQ9xT2mLp", "/b/[id]"],
  ["//b/Zk3vQ9xT2mLp", "/b/[id]"],
  ["/", "/"],
  ["/bagikan", "/bagikan"],
  ["/foto?x=1#y", "/foto"],
])("reports %s as %s", (from, to) => {
  expect(screenOnly(app + from)).toBe(app + to);
});
