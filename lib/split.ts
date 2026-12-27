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
  /** Odd Rupiah left after everyone's shares are rounded. Only the payer has any. */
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

/**
 * Splits a bill so that the shares add up to the total exactly.
 *
 * Items are divided equally among the people who shared them. Discount, service and tax
 * follow each person's part of the subtotal. Every amount a person owes is rounded down
 * and every discount up, so friends never pay more than their exact share. What is left
 * over goes to the payer.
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
    const lines = eaten.map((item) => ({
      itemId: item.id,
      name: item.name,
      sharedBy: item.eaters.size,
      amount: Math.floor(item.price / item.eaters.size),
    }));
    const part = eaten.reduce((acc, item) => acc + (BigInt(item.price) * scale) / BigInt(item.eaters.size), 0n);
    const portion = (amount: number) => Number((BigInt(amount) * part) / whole);
    const itemsTotal = sum(lines.map((line) => line.amount));

    const myDiscount = Math.min(Number((BigInt(discount) * part + whole - 1n) / whole), itemsTotal);
    const myService = portion(service);
    const myTax = portion(tax);
    return {
      personId: id,
      lines,
      percent: (Number(part) / Number(whole)) * 100,
      discount: myDiscount,
      service: myService,
      tax: myTax,
      leftover: 0,
      total: itemsTotal - myDiscount + myService + myTax,
    };
  });

  const leftover = total - sum(shares.map((share) => share.total));
  const payer = shares.find((share) => share.personId === payerId)!;
  payer.leftover = leftover;
  payer.total += leftover;

  return { subtotal, total, shares };
}
