"use client";

import { useSyncExternalStore } from "react";
import type { Bill } from "./split";

const KEY = "splitbrr-bill-v1";

export const emptyBill: Bill = {
  people: [],
  payerId: null,
  items: [],
  discount: 0,
  service: 0,
  tax: 0,
  rounding: 0,
  receiptTotal: null,
};

let current: Bill | null = null;
const listeners = new Set<() => void>();

function read(): Bill {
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
export const useBill = () => useSyncExternalStore<Bill | null>(subscribe, snapshot, () => null);

export function updateBill(change: (bill: Bill) => Bill) {
  current = change(snapshot());
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    // The bill still works for this visit, it just won't survive a reload.
  }
  listeners.forEach((listener) => listener());
}

export const newId = () => Math.random().toString(36).slice(2, 10);
