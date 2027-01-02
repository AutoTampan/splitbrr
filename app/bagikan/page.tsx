"use client";

import Link from "next/link";
import { useState } from "react";
import { buttonStyles } from "@/components/button-styles";
import { CopyButton } from "@/components/copy-button";
import { Icon } from "@/components/icons";
import { Footer, Header } from "@/components/ui";
import { ask } from "@/lib/ask";
import { type Draft, updateBill, useBill } from "@/lib/bill-store";
import { rupiah } from "@/lib/format";
import { type Payment, emptyPayment, isPayable, parseSharedBill } from "@/lib/shared-bill";
import { billTotals } from "@/lib/split";
import type { ShareProblem, ShareResult } from "../api/bill/route";

const messages: Record<ShareProblem | "failed", string> = {
  limit: "Lagi banyak banget yang bikin link. Coba lagi sekitar sejam lagi, bill-nya tetap kesimpan di sini.",
  robot: "Kamu kebaca sebagai robot. Muat ulang halamannya, lalu coba lagi.",
  failed: "Link-nya gagal dibuat. Cek internet, lalu coba lagi.",
};

const REMEMBERED = "splitbrr-payment-v1";

/** The payment details used last time, so the payer types them once. */
function rememberedPayment(): Payment {
  try {
    return { ...emptyPayment, ...JSON.parse(localStorage.getItem(REMEMBERED) ?? "{}") };
  } catch {
    return emptyPayment;
  }
}

type FieldProps = {
  id: keyof Payment;
  label: string;
  value: string;
  onChange: (value: string) => void;
  numeric?: boolean;
  className?: string;
};

function Field({ id, label, value, onChange, numeric = false, className = "w-full" }: FieldProps) {
  return (
    <div className={`max-w-full ${className}`}>
      <label htmlFor={`pay-${id}`} className="mb-1.5 block text-sm font-semibold">
        {label}
      </label>
      <input
        id={`pay-${id}`}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        inputMode={numeric ? "tel" : undefined}
        maxLength={numeric ? 30 : 40}
        autoComplete="off"
        className="h-[50px] w-full fits:w-auto fits:min-w-full max-w-full field-sizing-content rounded-xl border-2 border-muted bg-ground px-3 font-semibold"
      />
    </div>
  );
}

const Back = () => (
  <Header title="Balikinnya ke mana?" back="/hasil">
    Isi salah satu juga boleh
  </Header>
);

export default function SharePage() {
  const draft = useBill();
  return draft ? <ShareForm draft={draft} /> : <Back />;
}

function ShareForm({ draft }: { draft: Draft }) {
  const { link, payment: saved, ...bill } = draft;
  const payerName = bill.people.find((person) => person.id === bill.payerId)?.name ?? "";
  const [payment, setPayment] = useState<Payment>(() => {
    if (saved) return saved;
    const remembered = rememberedPayment();
    return { ...remembered, holder: remembered.holder || payerName };
  });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  // Null while a payment detail is missing, and also when the bill itself isn't finished.
  const shared = parseSharedBill({ bill, payment });
  const current = shared && JSON.stringify(shared);
  const upToDate = link !== undefined && link.sent === current;
  const url = link && `${window.location.origin}/b/${link.id}`;
  const message = `Guys, makannya udah aku bayarin dulu, ${rupiah(billTotals(bill).total)}. Cek bagianmu di sini ya:`;

  const set = (key: keyof Payment) => (value: string) => {
    const next = { ...payment, [key]: value };
    setPayment(next);
    setError("");
    updateBill((b) => ({ ...b, payment: next }));
  };

  const save = async () => {
    if (!shared || !current) return;
    setSaving(true);
    const key = link && { id: link.id, secret: link.secret };
    const result = await ask<ShareResult>("/api/bill", JSON.stringify({ shared, link: key }), 30).catch(
      () => ({ problem: "failed" }) as const,
    );
    setSaving(false);
    if ("problem" in result) return setError(messages[result.problem]);
    setError("");
    updateBill((b) => ({ ...b, link: { id: result.id, secret: result.secret, sent: current } }));
    try {
      localStorage.setItem(REMEMBERED, JSON.stringify(payment));
    } catch {
      // They will have to type it again next time.
    }
  };

  if (isPayable(payment) && !shared) {
    return (
      <>
        <Back />
        <main className="flex flex-col gap-4 p-5">
          <p>Bill-nya belum beres, jadi belum bisa dibagikan.</p>
          <Link href="/hasil" className={buttonStyles.blue}>
            Lihat yang kurang
          </Link>
        </main>
      </>
    );
  }

  return (
    <>
      <Back />
      <main className="flex flex-col gap-3.5 p-5">
        <div className="flex flex-wrap gap-x-2.5 gap-y-3.5">
          <Field
            id="bank"
            label="Bank"
            value={payment.bank}
            onChange={set("bank")}
            className="w-24 fits:w-auto fits:min-w-24"
          />
          <Field
            id="account"
            label="Nomor rekening"
            value={payment.account}
            onChange={set("account")}
            numeric
            className="min-w-0 flex-1 fits:flex-auto"
          />
        </div>
        <div className="flex flex-wrap gap-x-2.5 gap-y-3.5">
          <Field
            id="ewallet"
            label="E-wallet"
            value={payment.ewallet}
            onChange={set("ewallet")}
            className="w-24 fits:w-auto fits:min-w-24"
          />
          <Field
            id="phone"
            label="Nomor HP"
            value={payment.phone}
            onChange={set("phone")}
            numeric
            className="min-w-0 flex-1 fits:flex-auto"
          />
        </div>
        <Field id="holder" label="Atas nama" value={payment.holder} onChange={set("holder")} />

        {upToDate && url && (
          <section aria-labelledby="message-title" className="rise mt-1">
            <h2 id="message-title" className="mb-2 text-sm font-semibold">
              Pesan yang terkirim
            </h2>
            <div className="rounded-[18px] bg-chat py-4 pl-10 pr-3.5">
              <div className="rounded-[14px] rounded-tr bg-bubble px-3.5 py-3 text-[15px] leading-normal">
                <p>{message}</p>
                <p className="mt-1.5 break-all font-semibold text-chat-link">{url}</p>
              </div>
            </div>
            <CopyButton text={url} label="Salin link" className="mt-1 w-full text-link">
              Salin link
            </CopyButton>
          </section>
        )}
        <p className="text-sm leading-normal text-muted">
          Siapa pun yang punya link bisa lihat nama dan nomor ini. Link terhapus sendiri setelah 30 hari.
        </p>
      </main>
      <Footer
        warn={error !== ""}
        note={
          error ||
          (!shared
            ? "Isi rekening atau e-wallet, plus atas namanya"
            : link && !upToDate && "Ada yang berubah sejak link dibuat")
        }
      >
        {upToDate && url ? (
          <a
            href={`https://wa.me/?text=${encodeURIComponent(`${message}\n${url}`)}`}
            target="_blank"
            rel="noreferrer"
            className={buttonStyles.sun}
          >
            <Icon name="send" />
            Kirim ke WhatsApp
          </a>
        ) : (
          <button type="button" onClick={save} disabled={!shared || saving} className={buttonStyles.blue}>
            {saving ? "Sebentar..." : link ? "Perbarui link" : "Buat link"}
          </button>
        )}
      </Footer>
    </>
  );
}
