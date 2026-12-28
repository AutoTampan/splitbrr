"use client";

import { useState } from "react";
import { DiscountField } from "@/components/discount-field";
import { Icon } from "@/components/icons";
import { ItemDialog } from "@/components/item-dialog";
import { Footer, Header, MoneyInput, NextStep } from "@/components/ui";
import { updateBill, useBill } from "@/lib/bill-store";
import { number, rate, rupiah } from "@/lib/format";
import { type Bill, type Item, billTotals } from "@/lib/split";

/** Gaps below this look like the restaurant rounding the total, not a typing mistake. */
const ROUNDING_LIMIT = 1_000;

function status(bill: Bill, gap: number | null, subtotal: number) {
  if (bill.items.length === 0) return { ready: false, note: "Tambah item pertama dulu" };
  if (bill.discount > subtotal) return { ready: false, warn: true, note: "Diskonnya lebih besar dari subtotal" };
  if (gap === null) return { ready: true, note: "Isi total di struk biar bisa dicocokin" };
  if (gap === 0) return { ready: true, match: true, note: "Pas, sama dengan total di struk" };
  return {
    ready: false,
    warn: true,
    note: gap > 0 ? `Masih kurang ${rupiah(gap)} dari struk` : `Lebih ${rupiah(-gap)} dari struk`,
  };
}

export default function CheckPage() {
  const bill = useBill();
  const [editing, setEditing] = useState<Item | "new" | null>(null);
  if (!bill)
    return (
      <Header title="Cek dulu, ya" back="/">
        Samakan dengan struk
      </Header>
    );

  const { subtotal, total, gap } = billTotals(bill);
  const state = status(bill, gap, subtotal);
  const canBeRounding = gap !== null && gap !== 0 && Math.abs(gap + bill.rounding) < ROUNDING_LIMIT && subtotal > 0;
  const extras = [
    { key: "service", label: "Servis", hint: rate(bill.service, subtotal - bill.discount) },
    { key: "tax", label: "Pajak (PB1)", hint: rate(bill.tax, subtotal - bill.discount + bill.service) },
  ] as const;

  return (
    <>
      <Header title="Cek dulu, ya" back="/">
        Samakan dengan struk
      </Header>
      <main className="px-5 pb-4">
        <ul>
          {bill.items.map((item) => (
            <li key={item.id} className="border-b border-line">
              <button
                type="button"
                onClick={() => setEditing(item)}
                className="flex min-h-[46px] w-full items-center gap-2.5 py-2 text-left"
              >
                <span className="w-7 flex-none font-semibold text-muted">{item.qty}×</span>
                <span className="min-w-0 flex-1 break-words">{item.name}</span>
                <span className="font-bold">{number(item.price)}</span>
                <span className="sr-only">, ubah</span>
                <Icon name="pen" size={18} className="text-link" />
              </button>
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={() => setEditing("new")}
          className="flex min-h-12 w-full items-center gap-2 font-bold text-link"
        >
          <Icon name="plus" size={20} />
          Tambah item
        </button>

        <div className="flex flex-col gap-2 border-t-2 border-ink pt-3 text-[15px]">
          <div className="flex justify-between pr-3.5">
            <span>Subtotal</span>
            <span className="font-semibold">{number(subtotal)}</span>
          </div>
          <DiscountField bill={bill} subtotal={subtotal} />
          {extras.map(({ key, label, hint }) => (
            <div key={key} className="flex flex-wrap items-center justify-between gap-3">
              <label htmlFor={key}>
                {label} {hint && <span className="text-muted">{hint}</span>}
              </label>
              <MoneyInput
                id={key}
                value={bill[key] || null}
                onChange={(value) => updateBill((b) => ({ ...b, [key]: value ?? 0 }))}
                className="ml-auto h-11 w-32 fits:w-auto fits:min-w-32 max-w-full field-sizing-content"
              />
            </div>
          ))}
          {bill.rounding !== 0 && (
            <div className="flex items-center justify-between pr-3.5">
              <span>
                Pembulatan struk{" "}
                <button
                  type="button"
                  onClick={() => updateBill((b) => ({ ...b, rounding: 0 }))}
                  className="min-h-11 px-2 font-bold text-link"
                >
                  Hapus
                </button>
              </span>
              <span className="font-semibold">{number(bill.rounding)}</span>
            </div>
          )}
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 pr-3.5 text-xl font-extrabold">
            <span>Total</span>
            <span>{rupiah(total)}</span>
          </div>
          <div className="mt-1 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-card py-2.5 pl-3.5">
            <label htmlFor="receipt-total" className="font-semibold">
              Total di struk
            </label>
            <MoneyInput
              id="receipt-total"
              value={bill.receiptTotal}
              onChange={(receiptTotal) => updateBill((b) => ({ ...b, receiptTotal }))}
              className="ml-auto h-11 w-36 fits:w-auto fits:min-w-36 max-w-full field-sizing-content"
            />
          </div>
        </div>
      </main>
      <Footer
        warn={state.warn}
        note={
          <span className="flex flex-wrap items-center justify-center gap-x-2">
            {state.match && <Icon name="check" size={20} className="pop-in" />}
            {state.note}
            {canBeRounding && (
              <button
                type="button"
                onClick={() => updateBill((b) => ({ ...b, rounding: b.rounding + gap }))}
                className="min-h-11 px-1 font-bold text-link underline"
              >
                Ini pembulatan
              </button>
            )}
          </span>
        }
      >
        <NextStep href="/teman" ready={state.ready}>
          Lanjut, siapa aja?
        </NextStep>
      </Footer>
      {editing && <ItemDialog item={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}
