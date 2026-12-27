import { number, percent } from "@/lib/format";
import type { Share } from "@/lib/split";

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

/** Every line behind one person's total. `mine` speaks to the reader instead of about someone else. */
export function Breakdown({ share, mine = false }: { share: Share; mine?: boolean }) {
  const extras = [
    { label: "Diskon", amount: -share.discount },
    { label: "Servis", amount: share.service },
    { label: "Pajak PB1", amount: share.tax },
    { label: "Pembulatan struk", amount: share.rounding },
    { label: "Sisa pembulatan", amount: share.leftover },
  ].filter((extra) => extra.amount !== 0);
  return (
    <div className="rise mb-2.5 mt-1 flex flex-col gap-1 rounded-2xl bg-card px-3.5 py-3 text-sm">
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
          ? `${mine ? "Pesananmu" : "Pesanannya"} ${percent(share.percent)} dari subtotal, jadi diskon, servis, dan pajak ikut ${percent(share.percent)}.`
          : "Nggak ikut makan apa-apa di bill ini."}
      </p>
    </div>
  );
}
