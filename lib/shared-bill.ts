import { type Bill, BillError, type Item, type Person, billTotals, splitBill } from "./split";

export type Payment = { bank: string; account: string; ewallet: string; phone: string; holder: string };
export type SharedBill = { bill: Bill; payment: Payment };

// Stryker disable next-line all: only a starting point
export const emptyPayment: Payment = { bank: "", account: "", ewallet: "", phone: "", holder: "" };

const LIMITS = { people: 30, items: 100, text: 60 };

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;
const isText = (value: unknown): value is string => typeof value === "string" && value.length <= LIMITS.text;
const isFilled = (value: unknown): value is string => isText(value) && value.trim() !== "";
const isCount = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0;
const isDigits = (value: string) => /^[\d\s-]*\d[\d\s-]*$/.test(value);

function parseList<T>(value: unknown, max: number, parse: (entry: Record<string, unknown>) => T | null): T[] | null {
  if (!Array.isArray(value) || value.length > max) return null;
  const parsed = value.map((entry) => (isRecord(entry) ? parse(entry) : null));
  return parsed.some((entry) => entry === null) ? null : (parsed as T[]);
}

const parsePerson = ({ id, name, snack }: Record<string, unknown>): Person | null =>
  isFilled(id) && isFilled(name) && isCount(snack) ? { id, name, snack } : null;

const parseItem = ({ id, name, qty, price, eaters }: Record<string, unknown>): Item | null =>
  isFilled(id) &&
  isFilled(name) &&
  isCount(qty) &&
  isCount(price) &&
  Array.isArray(eaters) &&
  eaters.length <= LIMITS.people &&
  eaters.every(isText)
    ? { id, name, qty, price, eaters }
    : null;

export function isPayable({ bank, account, ewallet, phone, holder }: Payment) {
  const complete = (name: string, digits: string) => name.trim() !== "" && isDigits(digits);
  const blank = (digits: string) => digits.trim() === "";
  return (
    holder.trim() !== "" &&
    (complete(bank, account) || complete(ewallet, phone)) &&
    (blank(account) || complete(bank, account)) &&
    (blank(phone) || complete(ewallet, phone))
  );
}

/**
 * Checks a bill that crossed the network, and returns only the fields it knows.
 * Anyone can post to the server, so both saving and showing a bill go through here.
 */
export function parseSharedBill(value: unknown): SharedBill | null {
  if (!isRecord(value) || !isRecord(value.bill) || !isRecord(value.payment)) return null;

  const { bank, account, ewallet, phone, holder } = value.payment;
  if (!isText(bank) || !isText(account) || !isText(ewallet) || !isText(phone) || !isText(holder)) return null;
  const payment = { bank, account, ewallet, phone, holder };
  if (!isPayable(payment)) return null;

  const { payerId, discount, service, tax, rounding, receiptTotal } = value.bill;
  const people = parseList(value.bill.people, LIMITS.people, parsePerson);
  const items = parseList(value.bill.items, LIMITS.items, parseItem);
  if (!people || !items || !isText(payerId)) return null;
  if (new Set(people.map((person) => person.id)).size !== people.length) return null;
  if (!isCount(discount) || !isCount(service) || !isCount(tax) || !Number.isSafeInteger(rounding)) return null;
  if (receiptTotal !== null && !isCount(receiptTotal)) return null;

  const bill: Bill = { people, payerId, items, discount, service, tax, rounding: rounding as number, receiptTotal };
  if (billTotals(bill).gap) return null;
  try {
    splitBill(bill);
  } catch (error) {
    if (error instanceof BillError) return null;
    throw error;
  }
  return { bill, payment };
}
