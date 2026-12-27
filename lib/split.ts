export type Person = { id: string; name: string; snack: number };

/** `price` is the whole line as printed on the receipt, not the price per unit. */
export type Item = { id: string; name: string; qty: number; price: number; eaters: string[] };

/** All money is in whole Rupiah. */
export type Bill = {
  people: Person[];
  payerId: string | null;
  items: Item[];
  discount: number;
  service: number;
  tax: number;
  /** The restaurant's own rounding, the only amount that may be negative. */
  rounding: number;
  /** The total printed on the receipt, if it has been typed in. */
  receiptTotal: number | null;
};

export type Share = {
  personId: string;
  lines: { itemId: string; name: string; sharedBy: number; amount: number }[];
  /** Exact share of the subtotal, 0 to 100. */
  percent: number;
  discount: number;
  service: number;
  tax: number;
  /** Part of the restaurant's own rounding. May be negative. */
  rounding: number;
  /** Rupiah that can't be divided, always less than one per person. Only the payer has any. */
  leftover: number;
  total: number;
};

export type Split = { subtotal: number; total: number; shares: Share[] };

export type BillProblem = "no-people" | "no-payer" | "no-items" | "unclaimed-item" | "bad-amount" | "discount-too-big";

export class BillError extends Error {
  constructor(readonly code: BillProblem) {
    super(code);
    this.name = "BillError";
  }
}

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

/** Totals that can be shown before anyone has claimed an item. */
export function billTotals(bill: Bill) {
  const subtotal = sum(bill.items.map((item) => item.price));
  const total = subtotal - bill.discount + bill.service + bill.tax + bill.rounding;
  return { subtotal, total, gap: bill.receiptTotal === null ? null : bill.receiptTotal - total };
}

function greatestCommonDivisor(a: bigint, b: bigint): bigint {
  return b === 0n ? a : greatestCommonDivisor(b, a % b);
}

/** A fraction of a Rupiah, over a denominator shared by the whole bill. */
type Part = { value: bigint; isItem: boolean };

const floor = (value: bigint, over: bigint) => (value - (((value % over) + over) % over)) / over;

/**
 * Rounds the parts of one person's total to whole Rupiah that add up to that total, rounded down.
 * Every part ends up less than Rp1 from its exact value. The Rupiah needed to get there go to
 * discount, service, tax and rounding first, so people who shared an item see the same price for it.
 */
function roundTogether(parts: Part[], over: bigint): number[] {
  const rounded = parts.map(({ value }) => floor(value, over));
  const rest = parts.map(({ value }, i) => value - rounded[i] * over);
  const missing = Number(rest.reduce((a, b) => a + b, 0n) / over);
  const order = parts
    .map((_, i) => i)
    .filter((i) => rest[i] > 0n)
    .sort(
      (a, b) =>
        Number(parts[a].isItem) - Number(parts[b].isItem) || (rest[a] < rest[b] ? 1 : rest[a] > rest[b] ? -1 : 0),
    );
  for (const i of order.slice(0, missing)) rounded[i] += 1n;
  return rounded.map(Number);
}

/**
 * Splits a bill so that the shares add up to the total exactly.
 *
 * Items are divided equally among the people who shared them. Discount, service, tax and the
 * restaurant's rounding follow each person's part of the subtotal. Nothing is rounded until a
 * person's total is known, and that is rounded down, so friends never pay more than their exact
 * share. The few Rupiah that can't be divided go to the payer.
 */
export function splitBill(bill: Bill): Split {
  const { people, items, payerId, discount, service, tax, rounding } = bill;
  if (people.length === 0) throw new BillError("no-people");
  if (!people.some((person) => person.id === payerId)) throw new BillError("no-payer");
  if (items.length === 0) throw new BillError("no-items");

  const amounts = [...items.map((item) => item.price), discount, service, tax];
  if (!amounts.every((n) => Number.isSafeInteger(n) && n >= 0) || !Number.isSafeInteger(rounding)) {
    throw new BillError("bad-amount");
  }
  const { subtotal, total } = billTotals(bill);
  if (subtotal === 0) throw new BillError("bad-amount");
  if (discount > subtotal) throw new BillError("discount-too-big");
  if (total < 0) throw new BillError("bad-amount");

  const known = new Set(people.map((person) => person.id));
  const claimed = items.map((item) => {
    const eaters = new Set(item.eaters.filter((id) => known.has(id)));
    if (eaters.size === 0) throw new BillError("unclaimed-item");
    return { ...item, eaters };
  });

  // Exact shares are fractions such as 28.000 / 3. Scaling by the common denominator
  // keeps them whole, so no floating point is involved in deciding who pays what.
  const scale = claimed.reduce((acc, { eaters }) => {
    const n = BigInt(eaters.size);
    return (acc / greatestCommonDivisor(acc, n)) * n;
  }, 1n);
  const whole = BigInt(subtotal) * scale;

  const shares = people.map(({ id }): Share => {
    const eaten = claimed.filter((item) => item.eaters.has(id));
    const slices = eaten.map((item) => (BigInt(item.price) * scale) / BigInt(item.eaters.size));
    const part = slices.reduce((a, b) => a + b, 0n);
    // Everything over the same denominator, `whole`, so the parts can be compared and added.
    const items = slices.map((slice) => ({ value: slice * BigInt(subtotal), isItem: true }));
    const extras = [-discount, service, tax, rounding].map((amount) => ({
      value: BigInt(amount) * part,
      isItem: false,
    }));

    const amounts = roundTogether([...items, ...extras], whole);
    const [myDiscount, myService, myTax, myRounding] = amounts.slice(items.length);
    return {
      personId: id,
      lines: eaten.map((item, i) => ({
        itemId: item.id,
        name: item.name,
        sharedBy: item.eaters.size,
        amount: amounts[i],
      })),
      percent: (Number(part) / Number(whole)) * 100,
      discount: 0 - myDiscount,
      service: myService,
      tax: myTax,
      rounding: myRounding,
      leftover: 0,
      total: sum(amounts),
    };
  });

  const leftover = total - sum(shares.map((share) => share.total));
  const payer = shares.find((share) => share.personId === payerId)!;
  payer.leftover = leftover;
  payer.total += leftover;

  return { subtotal, total, shares };
}
