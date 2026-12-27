"use client";

import { useSyncExternalStore } from "react";
import { percentOf } from "./format";
import type { Payment } from "./shared-bill";
import { type Bill, billTotals } from "./split";

const KEY = "splitbrr-bill-v1";

/** The link a bill was shared under. `sent` is what friends see there now, to spot later edits. */
export type ShareLink = { id: string; secret: string; sent: string };
export type Draft = Bill & {
  link?: ShareLink;
  payment?: Payment;
  /** Set while the discount is typed as a percentage, as typed: "12,5". */
  discountPercent?: string;
};

export const emptyBill: Draft = {
  people: [],
  payerId: null,
  items: [],
  discount: 0,
  service: 0,
  tax: 0,
  rounding: 0,
  receiptTotal: null,
};

let current: Draft | null = null;
const listeners = new Set<() => void>();

function read(): Draft {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (saved && Array.isArray(saved.items) && Array.isArray(saved.people)) return { ...emptyBill, ...saved };
  } catch {
    // Storage is blocked or the draft is damaged. Start with an empty bill.
  }
  return emptyBill;
}

const snapshot = () => (current ??= read());

function onStorage(event: StorageEvent) {
  if (event.key !== KEY) return;
  current = read();
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  if (listeners.size === 0) window.addEventListener("storage", onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener("storage", onStorage);
  };
}

/** The bill being worked on, or null until the browser's saved draft has been read. */
export const useBill = () => useSyncExternalStore<Draft | null>(subscribe, snapshot, () => null);

export function updateBill(change: (bill: Draft) => Draft) {
  const next = change(snapshot());
  // A discount typed as a percentage follows the items when they change.
  current =
    next.discountPercent === undefined
      ? next
      : { ...next, discount: percentOf(next.discountPercent, billTotals(next).subtotal) };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    // The bill still works for this visit, it just won't survive a reload.
  }
  listeners.forEach((listener) => listener());
}

export const newId = () => Math.random().toString(36).slice(2, 10);
