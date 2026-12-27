"use client";

import Link from "next/link";
import { useState } from "react";
import { SnackAvatar } from "@/components/art";
import { Icon } from "@/components/icons";
import { Footer, Header, buttonStyles } from "@/components/ui";
import { useBill } from "@/lib/bill-store";
import { number, percent, rupiah } from "@/lib/format";
import { type Bill, BillError, type BillProblem, type Share, type Split, billTotals, splitBill } from "@/lib/split";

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

function summary(bill: Bill, split: Split, payerName: string) {
  const friends = split.shares
    .filter((share) => share.personId !== bill.payerId && share.total > 0)
    .map((share) => `${bill.people.find((person) => person.id === share.personId)?.name}: ${rupiah(share.total)}`);
  return [
    `Patungan ${rupiah(split.total)}, udah dibayarin ${payerName} dulu.`,
    "",
    ...friends,
    "",
    "Dihitung pakai Splitbrr",
  ].join("\n");
}

function Line({ label, note, amount }: { label: string; note?: string; amount: number }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="min-w-0 break-words">
        {label} {note && <span className="text-muted">{note}</span>}
      </span>
      <span className="font-semibold">{number(amount)}</span>
    </div>
  );
}

function Breakdown({ share }: { share: Share }) {
  const extras = [
    { label: "Diskon", amount: -share.discount },
    { label: "Servis", amount: share.service },
    { label: "Pajak PB1", amount: share.tax },
    { label: "Sisa pembulatan", amount: share.leftover },
  ].filter((extra) => extra.amount !== 0);
  return (
    <div className="mb-2.5 mt-1 flex flex-col gap-1 rounded-2xl bg-card px-3.5 py-3 text-sm">
      {share.lines.map((line) => (
        <Line
          key={line.itemId}
          label={line.name}
          note={line.sharedBy > 1 ? `dibagi ${line.sharedBy}` : undefined}
          amount={line.amount}
        />
      ))}
      {extras.length > 0 && share.lines.length > 0 && <hr className="my-1 border-line" />}
      {extras.map((extra) => (
        <Line key={extra.label} {...extra} />
      ))}
      <p className="mt-1 text-[13px] leading-snug text-muted">
        {share.lines.length > 0
          ? `Pesanannya ${percent(share.percent)} dari subtotal, jadi diskon, servis, dan pajak ikut ${percent(share.percent)}.`
          : "Nggak ikut makan apa-apa di bill ini."}
      </p>
    </div>
  );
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
          {split.shares.map((share) => {
            const person = bill.people.find((p) => p.id === share.personId)!;
            const open = toggled[person.id] ?? person.id === payer.id;
            return (
              <li key={person.id} className="border-b border-line py-0.5">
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
        <a
          href={`https://wa.me/?text=${encodeURIComponent(summary(bill, split, payer.name))}`}
          target="_blank"
          rel="noreferrer"
          className={buttonStyles.sun}
        >
          <Icon name="send" />
          Kirim ringkasan ke WhatsApp
        </a>
      </Footer>
    </>
  );
}
