"use client";

import { useEffect, useRef, useState } from "react";
import { newId, updateBill } from "@/lib/bill-store";
import type { Item } from "@/lib/split";
import { buttonStyles } from "./button-styles";
import { Icon } from "./icons";
import { MoneyInput } from "./ui";

const field =
  "h-[50px] w-full min-w-0 rounded-xl border-2 border-muted bg-ground px-3 font-semibold placeholder:text-muted";

/** Adds an item, or edits the one it is given. */
export function ItemDialog({ item, onClose }: { item: Item | null; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(item?.name ?? "");
  const [qty, setQty] = useState(String(item?.qty ?? 1));
  const [price, setPrice] = useState<number | null>(item?.price ?? null);

  useEffect(() => {
    dialog.current?.showModal();
    nameInput.current?.focus();
  }, []);

  const valid = name.trim() !== "" && price !== null && price > 0;

  function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!valid) return;
    const fields = { name: name.trim(), qty: Math.max(1, Number(qty) || 1), price };
    updateBill((bill) => ({
      ...bill,
      items: item
        ? bill.items.map((other) => (other.id === item.id ? { ...other, ...fields } : other))
        : [...bill.items, { id: newId(), eaters: [], ...fields }],
    }));
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    if (submitter?.value !== "another") return onClose();
    setName("");
    setQty("1");
    setPrice(null);
    nameInput.current?.focus();
  }

  function remove() {
    updateBill((bill) => ({ ...bill, items: bill.items.filter((other) => other.id !== item?.id) }));
    onClose();
  }

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-labelledby="item-dialog-title"
      className="mx-auto mb-0 mt-auto w-full max-w-[430px] rounded-t-[28px] bg-ground p-5 text-ink backdrop:bg-black/50"
    >
      <form onSubmit={save} className="flex flex-col gap-3.5">
        <div className="flex items-center justify-between">
          <h2 id="item-dialog-title" className="font-display text-2xl">
            {item ? "Ubah item" : "Tambah item"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="flex size-11 items-center justify-center"
          >
            <Icon name="close" />
          </button>
        </div>
        <div>
          <label htmlFor="item-name" className="mb-1.5 block text-sm font-semibold">
            Nama item
          </label>
          <input
            id="item-name"
            ref={nameInput}
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={60}
            autoComplete="off"
            placeholder="Misalnya Es teh manis"
            className={field}
          />
        </div>
        <div className="flex gap-2.5">
          <div className="w-24 flex-none">
            <label htmlFor="item-qty" className="mb-1.5 block text-sm font-semibold">
              Jumlah
            </label>
            <input
              id="item-qty"
              inputMode="numeric"
              autoComplete="off"
              value={qty}
              onChange={(event) => setQty(event.target.value.replace(/\D/g, "").slice(0, 2))}
              className={field}
            />
          </div>
          <div className="min-w-0 flex-1">
            <label htmlFor="item-price" className="mb-1.5 block text-sm font-semibold">
              Harga total (Rp)
            </label>
            <MoneyInput id="item-price" value={price} onChange={setPrice} className="h-[50px] w-full min-w-0" />
          </div>
        </div>
        <button type="submit" disabled={!valid} className={buttonStyles.blue}>
          Simpan
        </button>
        {item ? (
          <button type="button" onClick={remove} className="min-h-11 font-bold text-danger">
            Hapus item
          </button>
        ) : (
          <button type="submit" value="another" disabled={!valid} className={buttonStyles.outline}>
            Simpan, tambah lagi
          </button>
        )}
      </form>
    </dialog>
  );
}
