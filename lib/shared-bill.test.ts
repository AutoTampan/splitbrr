import { describe, expect, it } from "vitest";
import { sampleBill } from "./sample-bill";
import { parseSharedBill, type SharedBill } from "./shared-bill";

const payment = { bank: "BCA", account: "555 012 3456", ewallet: "", phone: "", holder: "Raka Pratama" };
const shared: SharedBill = { bill: sampleBill, payment };
const withBill = (over: object) => ({ ...shared, bill: { ...sampleBill, ...over } });
const withPayment = (over: object) => ({ ...shared, payment: { ...payment, ...over } });

describe("parseSharedBill", () => {
  it("accepts a finished bill and survives a trip through JSON", () => {
    expect(parseSharedBill(JSON.parse(JSON.stringify(shared)))).toEqual(shared);
  });

  it("drops anything it does not know, such as the secret for the link", () => {
    const parsed = parseSharedBill({ ...withBill({ link: { secret: "s" } }), extra: 1 });
    expect(parsed).toEqual(shared);
  });

  it("accepts an e-wallet instead of a bank", () => {
    expect(
      parseSharedBill(withPayment({ bank: "", account: "", ewallet: "GoPay", phone: "0812 5550 1234" })),
    ).not.toBeNull();
  });

  it.each<[string, unknown]>([
    ["nothing", null],
    ["text", "bill"],
    ["no payment", { bill: sampleBill }],
    ["no account to pay to", withPayment({ account: "" })],
    ["an account with letters", withPayment({ account: "555 abc" })],
    ["no account holder", withPayment({ holder: "  " })],
    ["an unclaimed item", withBill({ items: [{ ...sampleBill.items[0], eaters: [] }] })],
    ["a total that differs from the receipt", withBill({ receiptTotal: 1 })],
    ["prices as text", withBill({ items: [{ ...sampleBill.items[0], price: "96000" }] })],
    ["a very long name", withBill({ people: [{ id: "raka", name: "x".repeat(500), snack: 0 }] })],
    [
      "hundreds of items",
      withBill({ items: Array.from({ length: 500 }, (_, i) => ({ ...sampleBill.items[0], id: `${i}` })) }),
    ],
    ["two people with one id", withBill({ people: [...sampleBill.people, sampleBill.people[0]] })],
    ["a broken character", withBill({ people: [{ id: "raka", name: "Raka", snack: -1 }] })],
  ])("refuses %s", (_, value) => {
    expect(parseSharedBill(value)).toBeNull();
  });
});
