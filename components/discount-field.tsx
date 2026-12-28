"use client";

import { type Draft, updateBill } from "@/lib/bill-store";
import { number, rate, typedPercent } from "@/lib/format";
import { MoneyInput } from "./ui";

const units = ["Rp", "%"] as const;

/** Switches the unit. The discount stays the same when it can be written in the other one. */
function switchTo(unit: (typeof units)[number], subtotal: number) {
  updateBill((bill) => {
    if (unit === "Rp") return { ...bill, discountPercent: undefined };
    if (bill.discountPercent !== undefined) return bill;
    // Nobody gives a discount of Rp10, so a number that small was meant as a percentage.
    const meant = bill.discount > 0 && bill.discount <= 100 ? String(bill.discount) : "";
    return { ...bill, discountPercent: rate(bill.discount, subtotal)?.replace("%", "") ?? meant };
  });
}

/** The discount, typed in Rupiah or as a percentage of the subtotal. */
export function DiscountField({ bill, subtotal }: { bill: Draft; subtotal: number }) {
  const { discount, discountPercent } = bill;
  const asPercent = discountPercent !== undefined;
  const hint = asPercent ? discount > 0 && number(discount) : rate(discount, subtotal);
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <label htmlFor="discount" className="flex-1 basis-14">
        Diskon {hint && <span className="text-muted">{hint}</span>}
      </label>
      <span className="ml-auto flex flex-wrap items-center justify-end gap-2">
        <span aria-hidden="true">−</span>
        <span role="group" aria-label="Satuan diskon" className="flex flex-none rounded-xl bg-card">
          {units.map((unit) => {
            const on = asPercent === (unit === "%");
            return (
              <button
                key={unit}
                type="button"
                aria-pressed={on}
                onClick={() => switchTo(unit, subtotal)}
                className={`size-11 rounded-xl font-bold ${on ? "bg-button text-white" : "text-link"}`}
              >
                {unit}
              </button>
            );
          })}
        </span>
        {asPercent ? (
          <input
            id="discount"
            inputMode="decimal"
            autoComplete="off"
            placeholder="0"
            value={discountPercent}
            onFocus={(event) => event.target.select()}
            onChange={(event) => {
              const typed = typedPercent(event.target.value);
              if (typed !== null) updateBill((b) => ({ ...b, discountPercent: typed }));
            }}
            className="h-11 w-24 fits:w-auto fits:min-w-24 max-w-full field-sizing-content rounded-xl border-2 border-muted bg-ground px-3 text-right font-bold placeholder:text-muted min-[360px]:w-32 fits:min-[360px]:w-auto fits:min-[360px]:min-w-32"
          />
        ) : (
          <MoneyInput
            id="discount"
            value={discount || null}
            onChange={(value) => updateBill((b) => ({ ...b, discount: value ?? 0 }))}
            className="h-11 w-24 fits:w-auto fits:min-w-24 max-w-full field-sizing-content min-[360px]:w-32 fits:min-[360px]:w-auto fits:min-[360px]:min-w-32"
          />
        )}
      </span>
    </div>
  );
}
