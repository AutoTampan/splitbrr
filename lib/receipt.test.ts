import { describe, expect, it } from "vitest";
import { parseReceipt } from "./receipt";

const answer = {
  is_receipt: true,
  items: [
    { name: "Nasi putih", qty: 3, price: 21_000 },
    { name: "Es teh  manis ", qty: 1, price: 8_000 },
  ],
  discount: 2_000,
  service: 1_000,
  tax: 2_800,
  rounding: -300,
  total: 30_500,
};

describe("parseReceipt", () => {
  it("reads items, extras and the total", () => {
    expect(parseReceipt(answer)).toEqual({
      items: [
        { name: "Nasi putih", qty: 3, price: 21_000 },
        { name: "Es teh manis", qty: 1, price: 8_000 },
      ],
      discount: 2_000,
      service: 1_000,
      tax: 2_800,
      rounding: -300,
      receiptTotal: 30_500,
    });
  });

  it("treats a negative line and a negative discount as discounts", () => {
    const items = [...answer.items, { name: "Promo", qty: 1, price: -5_000 }];
    expect(parseReceipt({ ...answer, items, discount: -2_000 })).toMatchObject({
      discount: 7_000,
      items: { length: 2 },
    });
  });

  it("drops free and broken lines, and keeps names and quantities within limits", () => {
    const items = [
      { name: "Extra pedas", qty: 1, price: 0 },
      { name: "Ayam", qty: 1, price: "20000" },
      { name: "Sate", qty: 1, price: 20_000.5 },
      null,
      { name: "x".repeat(200), qty: 0, price: 10_000 },
      { name: " ", qty: 5_000, price: 10_000 },
    ];
    expect(parseReceipt({ ...answer, items })?.items).toEqual([
      { name: "x".repeat(60), qty: 1, price: 10_000 },
      { name: "Tanpa nama", qty: 99, price: 10_000 },
    ]);
  });

  it("never cuts an emoji in half, which the database refuses", () => {
    const items = [{ name: "x".repeat(59) + "🍚", qty: 1, price: 10_000 }];
    expect(parseReceipt({ ...answer, items })?.items[0].name).toBe("x".repeat(59));
  });

  it("reads at most 100 items", () => {
    const items = Array.from({ length: 150 }, () => answer.items[0]);
    expect(parseReceipt({ ...answer, items })?.items).toHaveLength(100);
  });

  it("ignores amounts no dinner could cost, and lines without a name", () => {
    const items = [
      { name: "Lobster", qty: 1, price: 9_999_999_999 },
      { name: "Kapal", qty: 1, price: 10_000_000_000 },
      { qty: 1, price: 10_000 },
      "Nasi putih",
    ];
    const receipt = parseReceipt({ ...answer, items, tax: 10_000_000_000, total: 1e15, rounding: "300" });
    expect(receipt).toMatchObject({ items: [{ name: "Lobster" }], tax: 0, receiptTotal: null, rounding: 0 });
    expect(receipt?.items).toHaveLength(1);
  });

  it("leaves the total empty when it could not be read", () => {
    expect(parseReceipt({ ...answer, total: null })?.receiptTotal).toBeNull();
    expect(parseReceipt({ ...answer, total: 0 })?.receiptTotal).toBeNull();
  });

  it.each([
    ["no answer", null],
    ["a photo of something else", { ...answer, is_receipt: false }],
    ["no items", { ...answer, items: [] }],
    ["items that are not a list", { ...answer, items: "nasi" }],
  ])("gives nothing for %s", (_, value) => {
    expect(parseReceipt(value)).toBeNull();
  });
});
