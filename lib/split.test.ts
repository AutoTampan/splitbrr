import { describe, expect, it } from "vitest";
import { sampleBill } from "./sample-bill";
import { type Bill, BillError, billTotals, splitBill } from "./split";

const bill = (over: Partial<Bill> = {}): Bill => ({
  people: ["a", "b", "c"].map((id, snack) => ({ id, name: id, snack })),
  payerId: "a",
  items: [{ id: "x", name: "x", qty: 1, price: 10_000, eaters: ["a", "b", "c"] }],
  discount: 0,
  service: 0,
  tax: 0,
  rounding: 0,
  receiptTotal: null,
  ...over,
});
const totals = (b: Bill) => Object.fromEntries(splitBill(b).shares.map((s) => [s.personId, s.total]));
const problem = (b: Bill) => {
  try {
    splitBill(b);
  } catch (e) {
    if (e instanceof BillError) return e.code;
    throw e;
  }
  return null;
};

describe("sample bill", () => {
  const split = splitBill(sampleBill);

  it("matches the receipt to the Rupiah", () => {
    expect(split.subtotal).toBe(264_000);
    expect(split.total).toBe(274_428);
    expect(split.shares.reduce((sum, s) => sum + s.total, 0)).toBe(274_428);
  });

  it("gives everyone their exact share, rounded down", () => {
    expect(totals(sampleBill)).toEqual({ raka: 63_238, sari: 50_242, bimo: 96_153, nadia: 64_795 });
  });

  it("explains Nadia's share line by line", () => {
    const nadia = split.shares.find((s) => s.personId === "nadia")!;
    expect(nadia.lines.map((l) => [l.name, l.sharedBy, l.amount])).toEqual([
      ["Gurame bakar", 4, 24_000],
      ["Cah kangkung", 3, 9_333],
      ["Nasi putih", 3, 7_000],
      ["Es kelapa muda", 1, 22_000],
    ]);
    expect(nadia).toMatchObject({ discount: 6_233, service: 2_805, tax: 5_890, leftover: 0 });
    expect(nadia.percent).toBeCloseTo(23.611, 3);
  });

  it("puts the leftover Rp2 on the payer", () => {
    expect(split.shares.map((s) => s.leftover)).toEqual([2, 0, 0, 0]);
  });
});

describe("rounding", () => {
  it("gives the odd Rupiah to the payer, whoever that is", () => {
    expect(totals(bill())).toEqual({ a: 3_334, b: 3_333, c: 3_333 });
    expect(totals(bill({ payerId: "c" }))).toEqual({ a: 3_333, b: 3_333, c: 3_334 });
  });

  it("lets a payer who ate nothing carry the leftover", () => {
    const items = [{ id: "x", name: "x", qty: 1, price: 10_001, eaters: ["b", "c"] }];
    expect(totals(bill({ items }))).toEqual({ a: 1, b: 5_000, c: 5_000 });
  });

  it("shares the restaurant's own rounding, up or down", () => {
    expect(totals(bill({ rounding: 50 }))).toEqual({ a: 3_350, b: 3_350, c: 3_350 });
    expect(totals(bill({ rounding: -50 }))).toEqual({ a: 3_318, b: 3_316, c: 3_316 });
  });

  // Found by a tester: this used to give 10.001 and 9.999, because every line was rounded by itself.
  it.each<[string, number, Partial<Bill>]>([
    ["a price of 20.001 less a discount of 1", 20_001, { discount: 1 }],
    ["a discount of 1 that the restaurant rounded away", 20_000, { discount: 1, rounding: 1 }],
  ])("splits Rp20.000 evenly between two people after %s", (_, price, over) => {
    const items = [{ id: "x", name: "tuki", qty: 1, price, eaters: ["a", "b"] }];
    const people = bill().people.slice(0, 2);
    const { shares } = splitBill(bill({ people, items, ...over }));
    expect(shares.map((s) => [s.total, s.leftover])).toEqual([
      [10_000, 0],
      [10_000, 0],
    ]);
  });

  it("shows everyone the same price for a shared item when there are extras to absorb the rounding", () => {
    const { shares } = splitBill(sampleBill);
    const prices = shares.flatMap((s) => s.lines.filter((l) => l.itemId === "kangkung").map((l) => l.amount));
    expect(prices).toEqual([9_333, 9_333, 9_333]);
  });

  it("lets the extras take the rounding, so a shared item costs everyone the same", () => {
    const items = ["x", "y", "z"].map((id) => ({ ...bill().items[0], id }));
    const { shares } = splitBill(bill({ items, service: 1 }));
    expect(shares[1]).toMatchObject({ service: 1, total: 10_000 });
    expect(shares[1].lines.map((l) => l.amount)).toEqual([3_333, 3_333, 3_333]);
  });

  it("never shows a Rupiah of tax or discount that isn't on the bill", () => {
    const half = { name: "x", qty: 1, price: 5_001, eaters: ["b", "c"] };
    const items = [
      { ...half, id: "x" },
      { ...half, id: "y" },
    ];
    const { shares } = splitBill(bill({ items }));
    expect(shares[1]).toMatchObject({ discount: 0, service: 0, tax: 0, rounding: 0, total: 5_001 });
    expect(shares[1].lines.map((l) => l.amount)).toEqual([2_501, 2_500]);
  });

  it("rounds up the parts that are closest to the next Rupiah", () => {
    // Everyone's third: service 0,33, tax 0,67, rounding 0,67 and food 3.333,33. That is 3.335 with two rounded up.
    const { shares } = splitBill(bill({ service: 1, tax: 2, rounding: 2 }));
    expect(shares[1]).toMatchObject({ service: 0, tax: 1, rounding: 1, total: 3_335 });
    const { shares: turned } = splitBill(bill({ service: 2, tax: 2, rounding: 1 }));
    expect(turned[1]).toMatchObject({ service: 1, tax: 1, rounding: 0, total: 3_335 });
  });

  it("never makes anyone negative when the discount covers everything", () => {
    expect(totals(bill({ discount: 10_000 }))).toEqual({ a: 0, b: 0, c: 0 });
  });
});

describe("bills it refuses", () => {
  const item = { id: "x", name: "x", qty: 1, price: 10_000, eaters: ["a"] };
  it.each<[string, Partial<Bill>]>([
    ["no-people", { people: [] }],
    ["no-payer", { payerId: "zzz" }],
    ["no-items", { items: [] }],
    ["unclaimed-item", { items: [{ ...item, eaters: [] }] }],
    ["unclaimed-item", { items: [{ ...item, eaters: ["someone-removed"] }] }],
    ["bad-amount", { items: [{ ...item, price: 0.5 }] }],
    ["bad-amount", { items: [{ ...item, price: -1 }] }],
    ["bad-amount", { items: [{ ...item, price: 0 }] }],
    ["bad-amount", { tax: Number.NaN }],
    ["bad-amount", { rounding: -10_001 }],
    ["discount-too-big", { discount: 10_001 }],
  ])("%s", (code, over) => {
    expect(problem(bill(over))).toBe(code);
  });

  it("counts a person tapped twice only once", () => {
    expect(totals(bill({ items: [{ ...item, eaters: ["a", "b", "b"] }] }))).toEqual({ a: 5_000, b: 5_000, c: 0 });
  });
});

describe("totals while typing", () => {
  it("reports the gap to the receipt before anyone is added", () => {
    const draft = bill({ people: [], payerId: null, tax: 1_000, receiptTotal: 12_000 });
    expect(billTotals(draft)).toEqual({ subtotal: 10_000, total: 11_000, gap: 1_000 });
    expect(billTotals({ ...draft, receiptTotal: null }).gap).toBeNull();
  });
});

describe("any bill", () => {
  // Small seeded generator, so a failure can be repeated.
  const random = (seed: number) => () => {
    seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
    return seed / 2_147_483_648;
  };
  // From a sweet of Rp1 to a wedding, with plenty of prices that divide badly.
  const largest = [9, 101, 9_999, 300_000, 99_999_999];

  it("treats everyone the same way", () => {
    for (let seed = 1; seed <= 3_000; seed++) {
      const r = random(seed);
      const int = (max: number) => Math.floor(r() * (max + 1));
      const max = largest[seed % largest.length];
      const people = Array.from({ length: 3 + int(12) }, (_, i) => ({ id: `p${i}`, name: `p${i}`, snack: i }));
      const [payer, twin, other, ...rest] = people;
      const items = Array.from({ length: 1 + int(14) }, (_, i) => {
        const eaters = [payer, twin, ...rest].filter(() => r() < 0.4).map((p) => p.id);
        return { id: `i${i}`, name: `i${i}`, qty: 1, price: 1 + int(max), eaters: eaters.length ? eaters : [twin.id] };
      });
      // `other` eats exactly what `twin` eats.
      for (const item of items) if (item.eaters.includes(twin.id)) item.eaters.push(other.id);
      const subtotal = items.reduce((sum, i) => sum + i.price, 0);
      const discount = r() < 0.1 ? subtotal : int(subtotal);
      const extras = { discount, service: int(max), tax: int(max), rounding: int(99) };
      const b = bill({ people, payerId: payer.id, items, ...extras });
      const before = totals(b);

      expect(before[twin.id], `same food, same amount, seed ${seed}`).toBe(before[other.id]);

      const shuffled = totals({ ...b, people: people.toReversed(), items: items.toReversed() });
      expect(shuffled, `order doesn't matter, seed ${seed}`).toEqual(before);

      const otherPayer = totals({ ...b, payerId: twin.id });
      for (const { id } of [other, ...rest]) {
        expect(otherPayer[id], `who paid doesn't matter to the rest, seed ${seed}`).toBe(before[id]);
      }

      const extra = { id: "extra", name: "extra", qty: 1, price: 1 + int(max), eaters: [twin.id] };
      const hungrier = totals({ ...b, items: [...items, extra] });
      expect(hungrier[twin.id], `eating more never costs less, seed ${seed}`).toBeGreaterThanOrEqual(
        hungrier[other.id],
      );
    }
  });

  it("always adds up, and friends never pay more than their exact share", () => {
    for (let seed = 1; seed <= 5_000; seed++) {
      const r = random(seed);
      const int = (max: number) => Math.floor(r() * (max + 1));
      const max = largest[seed % largest.length];
      const people = Array.from({ length: 1 + int(14) }, (_, i) => ({ id: `p${i}`, name: `p${i}`, snack: i }));
      const items = Array.from({ length: 1 + int(9) }, (_, i) => {
        const eaters = people.filter(() => r() < 0.5).map((p) => p.id);
        return { id: `i${i}`, name: `i${i}`, qty: 1, price: 1 + int(max), eaters: eaters.length ? eaters : ["p0"] };
      });
      const subtotal = items.reduce((sum, i) => sum + i.price, 0);
      const b = bill({
        people,
        payerId: people[int(people.length - 1)].id,
        items,
        discount: int(subtotal),
        service: int(20_000),
        tax: int(50_000),
        rounding: int(200),
      });
      const split = splitBill(b);
      const expected = subtotal - b.discount + b.service + b.tax + b.rounding;
      expect(
        split.shares.reduce((sum, s) => sum + s.total, 0),
        `seed ${seed}`,
      ).toBe(expected);
      for (const s of split.shares) {
        const weight = items.reduce(
          (sum, i) => sum + (i.eaters.includes(s.personId) ? i.price / i.eaters.length : 0),
          0,
        );
        const exact = (weight / subtotal) * expected;
        const lines = s.lines.reduce((sum, l) => sum + l.amount, 0);
        expect(s.total, `seed ${seed}`).toBe(lines - s.discount + s.service + s.tax + s.rounding + s.leftover);
        expect(s.total).toBeGreaterThanOrEqual(0);
        for (const [shown, share] of [
          ...s.lines.map((l) => [l.amount, items.find((i) => i.id === l.itemId)!.price / l.sharedBy]),
          ...(
            [
              [s.discount, b.discount],
              [s.service, b.service],
              [s.tax, b.tax],
              [s.rounding, b.rounding],
            ] as const
          ).map(([amount, whole]) => [amount, (weight / subtotal) * whole]),
        ]) {
          expect(Math.abs(shown - share), `seed ${seed}`).toBeLessThan(1 + 1e-6);
        }
        if (s.personId === b.payerId) {
          expect(s.leftover).toBeGreaterThanOrEqual(0);
          expect(s.leftover, `seed ${seed}`).toBeLessThan(people.length);
        } else {
          expect(s.leftover).toBe(0);
          expect(s.total, `seed ${seed}`).toBeLessThanOrEqual(exact + 1e-6);
          expect(s.total, `seed ${seed}`).toBeGreaterThan(exact - 1 - 1e-6);
        }
      }
    }
  });
});
