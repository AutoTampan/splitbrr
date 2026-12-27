"use client";

import { buttonStyles } from "@/components/button-styles";
import { Awning } from "@/components/ui";

export default function BillLoadError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <>
      <Awning />
      <main className="flex flex-col gap-4 p-5 pt-8 text-center">
        <h1 className="font-display text-3xl leading-tight">Bill-nya belum kebuka</h1>
        <p className="leading-normal text-muted">Lagi ada gangguan. Bill-nya masih aman, coba lagi sebentar.</p>
        <button type="button" onClick={() => retry()} className={buttonStyles.blue}>
          Coba lagi
        </button>
      </main>
    </>
  );
}
