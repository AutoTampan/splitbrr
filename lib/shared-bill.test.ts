import { describe, expect, it } from "vitest";
import { sampleBill } from "./sample-bill";
import { isPayable, parseSharedBill, type SharedBill } from "./shared-bill";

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

  it("accepts everything up to the limits", () => {
    const people = Array.from({ length: 30 }, (_, i) => ({ id: `${i}`, name: "x".repeat(60), snack: i }));
    const eaters = people.map((person) => person.id);
    const items = Array.from({ length: 100 }, (_, i) => ({ id: `${i}`, name: "y", qty: 0, price: 1_000, eaters }));
    const bill = { ...sampleBill, people, payerId: "0", items, discount: 0, service: 0, tax: 0, receiptTotal: null };
    const parsed = { bill, payment: { ...payment, holder: "z".repeat(60) } };
    expect(parseSharedBill(parsed)).toEqual(parsed);
  });

  const [item] = sampleBill.items;
  const [person] = sampleBill.people;
  // One wrong field at a time, in a bill that is fine otherwise.
  it.each<[string, object]>([
    ...(["id", "name"] as const).flatMap((key) =>
      [undefined, 7, "", " ", "x".repeat(61)].map((bad): [string, object] => [
        `an item with ${key} ${JSON.stringify(bad)}`,
        withBill({ items: [...sampleBill.items.slice(1), { ...item, [key]: bad }] }),
      ]),
    ),
    ...(["id", "name", "snack"] as const).flatMap((key) =>
      [undefined, key === "snack" ? 0.5 : 7, "", " ", "x".repeat(61)].map((bad): [string, object] => [
        `a friend with ${key} ${JSON.stringify(bad)}`,
        withBill({ people: [...sampleBill.people, { ...person, id: "extra", [key]: bad }] }),
      ]),
    ),
    ...[undefined, "1", -1, 0.5].map((qty): [string, object] => [
      `a quantity of ${JSON.stringify(qty)}`,
      withBill({ items: [{ ...item, qty }, ...sampleBill.items.slice(1)] }),
    ]),
    ...[undefined, "raka", { length: 1 }, [...item.eaters, 7], [...item.eaters, "x".repeat(61)]].map(
      (eaters): [string, object] => [
        `eaters ${JSON.stringify(eaters)?.slice(0, 30)}`,
        withBill({ items: [{ ...item, eaters }, ...sampleBill.items.slice(1)] }),
      ],
    ),
    ["31 eaters", withBill({ items: [{ ...item, eaters: Array(31).fill("raka") }, ...sampleBill.items.slice(1)] })],
    ...(["discount", "service", "tax", "rounding"] as const).flatMap((key) =>
      [undefined, "0", null, 0.5].map((bad): [string, object] => [
        `${key} ${JSON.stringify(bad)}`,
        withBill({ [key]: bad, receiptTotal: null }),
      ]),
    ),
    ...(["discount", "service", "tax"] as const).map((key): [string, object] => [
      `${key} below zero`,
      withBill({ [key]: -1, receiptTotal: null }),
    ]),
    ...[undefined, "274428", -1].map((receiptTotal): [string, object] => [
      `a receipt total of ${JSON.stringify(receiptTotal)}`,
      withBill({ receiptTotal }),
    ]),
    ["items that are not a list", withBill({ items: { length: 1 } })],
    ["an item that is not an object", withBill({ items: [...sampleBill.items, "nasi"] })],
    ["no payer", withBill({ payerId: null })],
    ...(["bank", "account", "ewallet", "phone", "holder"] as const).flatMap((key) =>
      [undefined, 7, (key === "account" || key === "phone" ? "1" : "x").repeat(61)].map((bad): [string, object] => [
        `payment with ${key} ${JSON.stringify(bad)?.slice(0, 10)}`,
        withPayment({ ewallet: "GoPay", phone: "0812", [key]: bad }),
      ]),
    ),
  ])("refuses %s", (_, value) => {
    expect(parseSharedBill(value)).toBeNull();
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

describe("isPayable", () => {
  const none = { bank: "", account: "", ewallet: "", phone: "", holder: "Raka" };
  it.each([
    ["a bank account", { bank: "BCA", account: "555-012 3456" }, true],
    ["one digit", { bank: "BCA", account: "5" }, true],
    ["an e-wallet", { ewallet: "GoPay", phone: "0812" }, true],
    ["both", { bank: "BCA", account: "555", ewallet: "GoPay", phone: "0812" }, true],
    ["a bank account and an e-wallet without a number", { bank: "BCA", account: "555", ewallet: "GoPay" }, true],
    ["spaces for a phone number", { bank: "BCA", account: "555", phone: "  " }, true],
    ["spaces for an account", { ewallet: "GoPay", phone: "0812", account: "  " }, true],
    ["nothing", {}, false],
    ["a number without a bank", { bank: " ", account: "555" }, false],
    ["a number without an e-wallet, next to a bank account", { bank: "BCA", account: "555", phone: "0812" }, false],
    ["an account without a bank, next to an e-wallet", { ewallet: "GoPay", phone: "0812", account: "555" }, false],
    ["only dashes", { bank: "BCA", account: "- -" }, false],
    ["letters in front", { bank: "BCA", account: "a555" }, false],
    ["letters behind", { bank: "BCA", account: "555a" }, false],
    ["letters in the middle", { bank: "BCA", account: "5a5" }, false],
    ["no holder", { bank: "BCA", account: "555", holder: " " }, false],
  ])("with %s", (_, over, payable) => {
    expect(isPayable({ ...none, ...over })).toBe(payable);
  });
});
