"use client";

import { useState } from "react";
import { SnackAvatar } from "@/components/art";
import { Icon } from "@/components/icons";
import { Footer, Header, NextStep } from "@/components/ui";
import { newId, updateBill, useBill } from "@/lib/bill-store";

const snackNames = ["si kerupuk", "si cabai", "si tempe", "si klepon"];

export default function FriendsPage() {
  const bill = useBill();
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [justAdded, setJustAdded] = useState("");
  const header = (
    <Header title="Siapa aja yang makan?" back="/cek">
      Cukup nama, nggak perlu daftar
    </Header>
  );
  if (!bill) return header;

  const { people } = bill;
  const payer = people.find((person) => person.id === bill.payerId);

  function add(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    if (people.some((person) => person.name.toLowerCase() === trimmed.toLowerCase())) {
      setError(`${trimmed} sudah ada. Tambahin nama belakang biar beda.`);
      return;
    }
    const id = newId();
    let snack = 0;
    while (people.some((person) => person.snack === snack)) snack++;
    updateBill((b) => ({ ...b, people: [...b.people, { id, name: trimmed, snack }], payerId: b.payerId ?? id }));
    setJustAdded(id);
    setName("");
    setError("");
  }

  function remove(id: string) {
    updateBill((b) => {
      const rest = b.people.filter((person) => person.id !== id);
      return {
        ...b,
        people: rest,
        payerId: b.payerId === id ? (rest[0]?.id ?? null) : b.payerId,
        items: b.items.map((item) => ({ ...item, eaters: item.eaters.filter((eater) => eater !== id) })),
      };
    });
  }

  return (
    <>
      {header}
      <main className="flex flex-col gap-4 p-5">
        <form onSubmit={add}>
          <label htmlFor="friend-name" className="mb-1.5 block text-sm font-semibold">
            Nama teman
          </label>
          <div className="flex gap-2">
            <input
              id="friend-name"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                setError("");
              }}
              maxLength={24}
              autoComplete="off"
              placeholder="Misalnya Tika"
              aria-describedby="friend-error"
              className="h-[52px] min-w-0 flex-1 rounded-xl border-2 border-muted bg-ground px-3.5 placeholder:text-muted"
            />
            <button type="submit" className="h-[52px] rounded-xl bg-sun px-4 font-bold text-night">
              Tambah
            </button>
          </div>
          <p id="friend-error" role="alert" className="mt-1.5 text-sm font-semibold text-danger empty:hidden">
            {error}
          </p>
        </form>
        <ul className="grid grid-cols-2 gap-3">
          {people.map((person) => (
            <li
              key={person.id}
              onAnimationEnd={() => setJustAdded("")}
              className={`${person.id === justAdded ? "pop-in" : ""} relative flex flex-col items-center rounded-[20px] border-2 px-2 pb-3.5 pt-4 ${person.id === bill.payerId ? "border-link" : "border-line"}`}
            >
              <div className="relative">
                <SnackAvatar snack={person.snack} size={84} />
                {person.id === bill.payerId && (
                  <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border-2 border-ground bg-sun px-2.5 py-0.5 text-[13px] font-bold leading-[17px] text-night">
                    Yang bayar
                  </span>
                )}
              </div>
              <p className="mt-2.5 max-w-full break-words text-center text-lg font-bold leading-tight">{person.name}</p>
              <p className="mt-1 text-sm text-muted">{snackNames[person.snack % snackNames.length]}</p>
              <button
                type="button"
                onClick={() => remove(person.id)}
                aria-label={`Hapus ${person.name}`}
                className="absolute right-0 top-0 flex size-11 items-center justify-center text-muted"
              >
                <Icon name="close" size={18} />
              </button>
            </li>
          ))}
        </ul>
      </main>
      <Footer note={people.length < 2 && "Tambah minimal dua orang, termasuk kamu"}>
        {payer && (
          <div className="mb-2.5 flex items-center gap-3 rounded-2xl bg-card py-1.5 pl-2.5 pr-1.5">
            <SnackAvatar snack={payer.snack} size={44} />
            <label htmlFor="payer" className="min-w-0 flex-1 text-[15px] font-semibold leading-tight">
              Yang bayar ke kasir
            </label>
            <div className="relative max-w-[48%] flex-none">
              <select
                id="payer"
                value={payer.id}
                onChange={(event) => updateBill((b) => ({ ...b, payerId: event.target.value }))}
                className="h-11 w-full fits:w-auto fits:max-w-full fits:[field-sizing:content] appearance-none text-ellipsis rounded-xl border-2 border-muted bg-ground pl-3.5 pr-9 font-bold"
              >
                {people.map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.name}
                  </option>
                ))}
              </select>
              <Icon name="down" size={18} className="pointer-events-none absolute right-3 top-[13px]" />
            </div>
          </div>
        )}
        <NextStep href="/makan" ready={people.length >= 2}>
          Lanjut, siapa makan apa?
        </NextStep>
      </Footer>
    </>
  );
}
