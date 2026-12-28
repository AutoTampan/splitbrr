"use client";

import { useState } from "react";
import { SnackAvatar } from "@/components/art";
import { Breakdown } from "@/components/breakdown";
import { CopyButton } from "@/components/copy-button";
import { Awning, ThemeToggle } from "@/components/ui";
import { bounce } from "@/lib/bounce";
import { rupiah } from "@/lib/format";
import type { SharedBill } from "@/lib/shared-bill";
import { splitBill } from "@/lib/split";

export function FriendBill({ bill, payment }: SharedBill) {
  const [picked, setPicked] = useState<string | null>(null);
  const payer = bill.people.find((person) => person.id === bill.payerId)!;
  const friends = bill.people.filter((person) => person !== payer);
  const me = friends.find((person) => person.id === picked);
  const share = me && splitBill(bill).shares.find((s) => s.personId === me.id);
  const accounts = [
    { name: payment.bank, digits: payment.account },
    { name: payment.ewallet, digits: payment.phone },
  ].filter((account) => account.digits.trim() !== "");

  return (
    <>
      <header className="on-field flex-none bg-field pb-5 text-white">
        <Awning sunny />
        <div className="px-5 pt-2.5">
          <div className="-mr-2 flex items-start gap-2">
            <h1 className="min-w-0 flex-1 text-balance break-words font-display text-2xl leading-tight">
              {payer.name} udah bayarin. Kamu siapa?
            </h1>
            <ThemeToggle />
          </div>
          <div role="group" aria-label="Pilih namamu" className="mt-3 flex flex-wrap gap-2">
            {friends.map((person) => (
              <button
                key={person.id}
                type="button"
                aria-pressed={person === me}
                onClick={(event) => {
                  bounce(event.currentTarget);
                  setPicked(person.id);
                }}
                className={`flex min-h-[50px] min-w-0 grow items-center justify-center gap-2 rounded-full border-2 px-2.5 text-[15px] font-bold ${person === me ? "border-sun bg-sun text-night" : "border-[#8D9BEA]"}`}
              >
                <SnackAvatar snack={person.snack} size={32} />
                <span className="min-w-0 break-words">{person.name}</span>
              </button>
            ))}
          </div>
          <div aria-live="polite">
            {me && share && (
              <div key={me.id} className="rise mt-5 flex flex-wrap items-end justify-between gap-x-3 gap-y-2">
                <div className="min-w-0">
                  <p className="text-[15px]">
                    {me.name} bayar ke {payer.name}
                  </p>
                  <p
                    className={`font-extrabold leading-tight tracking-tight [-webkit-text-size-adjust:none] ${share.total < 10_000_000 ? "text-[44px]" : "text-[32px]"}`}
                  >
                    {rupiah(share.total)}
                  </p>
                </div>
                {share.total > 0 && (
                  <CopyButton
                    text={String(share.total)}
                    label="Salin jumlah"
                    className="mb-1 size-12 border-2 border-[#8D9BEA]"
                  />
                )}
              </div>
            )}
          </div>
        </div>
      </header>
      <main className="flex flex-col gap-5 p-5">
        {me && share ? (
          <>
            <section>
              <h2 className="mb-1 font-display text-[22px] text-link">Kok segini?</h2>
              <Breakdown key={me.id} share={share} mine />
            </section>
            {share.total > 0 && (
              <section>
                <h2 className="font-extrabold">Transfer ke {payment.holder}</h2>
                {accounts.map(({ name, digits }) => (
                  <div key={name} className="flex min-h-16 items-center gap-3 border-b border-line py-1.5">
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] text-muted">{name}</p>
                      <p className="break-words text-[17px] font-bold">{digits}</p>
                    </div>
                    <CopyButton
                      text={digits.replace(/\D/g, "")}
                      label={`Salin nomor ${name}`}
                      className="bg-sun px-3.5 text-night"
                    >
                      Salin
                    </CopyButton>
                  </div>
                ))}
              </section>
            )}
          </>
        ) : (
          <p className="py-6 text-center text-muted">Pilih namamu di atas buat lihat bagianmu.</p>
        )}
      </main>
    </>
  );
}
