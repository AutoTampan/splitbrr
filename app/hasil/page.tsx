"use client";

import Link from "next/link";
import { useState } from "react";
import { SnackAvatar } from "@/components/art";
import { Breakdown } from "@/components/breakdown";
import { buttonStyles } from "@/components/button-styles";
import { Icon } from "@/components/icons";
import { Footer, Header, NextStep } from "@/components/ui";
import { useBill } from "@/lib/bill-store";
import { rupiah } from "@/lib/format";
import { type Bill, BillError, type BillProblem, type Split, billTotals, splitBill } from "@/lib/split";

type Problem = BillProblem | "receipt-gap";

const fixes: Record<Problem, { text: string; href: string }> = {
  "no-people": { text: "Belum ada yang makan.", href: "/teman" },
  "no-payer": { text: "Belum ada yang bayar ke kasir.", href: "/teman" },
  "no-items": { text: "Belum ada item di bill ini.", href: "/cek" },
  "unclaimed-item": { text: "Masih ada item yang belum dibagi.", href: "/makan" },
  "bad-amount": { text: "Ada angka yang belum benar.", href: "/cek" },
  "receipt-gap": { text: "Totalnya belum sama dengan struk.", href: "/cek" },
  "discount-too-big": { text: "Diskonnya lebih besar dari subtotal.", href: "/cek" },
};

function trySplit(bill: Bill): Split | Problem {
  if (billTotals(bill).gap) return "receipt-gap";
  try {
    return splitBill(bill);
  } catch (error) {
    if (error instanceof BillError) return error.code;
    throw error;
  }
}

export default function ResultPage() {
  const bill = useBill();
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  if (!bill)
    return (
      <Header title="Krak!" back="/makan" field>
        Lagi dihitung
      </Header>
    );

  const split = trySplit(bill);
  if (typeof split === "string") {
    const fix = fixes[split];
    return (
      <>
        <Header title="Belum bisa dibagi" back="/makan" field>
          {fix.text}
        </Header>
        <main className="p-5">
          <Link href={fix.href} className={buttonStyles.blue}>
            Benerin dulu
          </Link>
        </main>
      </>
    );
  }

  const payer = bill.people.find((person) => person.id === bill.payerId)!;
  const payerShare = split.shares.find((share) => share.personId === payer.id)!;

  return (
    <>
      <Header title="Krak! Udah kebagi" back="/makan" field>
        Teman balikin <strong>{rupiah(split.total - payerShare.total)}</strong> ke {payer.name}
      </Header>
      <main className="px-5 pt-1">
        <ul>
          {split.shares.map((share, i) => {
            const person = bill.people.find((p) => p.id === share.personId)!;
            const open = toggled[person.id] ?? person.id === payer.id;
            return (
              <li
                key={person.id}
                className="rise border-b border-line py-0.5"
                style={{ animationDelay: `${Math.min(i, 6) * 50}ms` }}
              >
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => setToggled((t) => ({ ...t, [person.id]: !open }))}
                  className="flex min-h-[58px] w-full items-center gap-3 text-left"
                >
                  <SnackAvatar snack={person.snack} size={44} />
                  <span className="min-w-0 flex-1">
                    <span className="block break-words font-bold leading-tight">
                      {person.name}
                      {person.id === payer.id && " (yang bayar)"}
                    </span>
                    <span className="flex items-center gap-0.5 text-sm font-semibold text-link">
                      Kok segini? <Icon name={open ? "up" : "down"} size={16} />
                    </span>
                  </span>
                  <span className="text-xl font-extrabold">{rupiah(share.total)}</span>
                </button>
                {open && <Breakdown share={share} />}
              </li>
            );
          })}
        </ul>
        <p className="flex items-baseline justify-between py-3">
          <span className="text-sm text-muted">
            {bill.receiptTotal === null ? "Total semuanya" : "Total semuanya, pas dengan struk"}
          </span>
          <span className="font-extrabold">{rupiah(split.total)}</span>
        </p>
      </main>
      <Footer>
        <NextStep href="/bagikan" ready>
          Bagikan ke teman
        </NextStep>
      </Footer>
    </>
  );
}
