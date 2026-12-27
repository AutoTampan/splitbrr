"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { buttonStyles } from "@/components/button-styles";
import { Icon } from "@/components/icons";
import { Footer, Header } from "@/components/ui";
import { ask } from "@/lib/ask";
import { emptyBill, newId, updateBill, useBill } from "@/lib/bill-store";
import { shrinkPhoto } from "@/lib/shrink-photo";
import type { ScanProblem, ScanResult } from "../api/scan/route";

const messages: Record<ScanProblem | "unopened", string> = {
  limit: "Jatah foto hari ini udah habis. Besok bisa lagi, sekarang ketik sendiri dulu.",
  busy: "Lagi rame banget. Coba lagi sebentar, atau ketik sendiri.",
  unreadable: "Struknya nggak kebaca. Foto ulang yang terang dan lurus, ya.",
  failed: "Struknya gagal dibaca. Cek internet, lalu coba lagi.",
  unopened: "Fotonya nggak bisa dibuka. Coba foto lain.",
};

type Photo = { blob: Blob; url: string };

function PhotoInput({ camera = false, onPick, className, children }: PhotoInputProps) {
  return (
    <label className={`${className} cursor-pointer has-focus-visible:outline-3 has-focus-visible:outline-offset-2`}>
      <input
        type="file"
        accept="image/*"
        capture={camera ? "environment" : undefined}
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];
          // Cleared so that picking the same photo again still counts as a change.
          event.target.value = "";
          if (file) onPick(file);
        }}
      />
      {children}
    </label>
  );
}
type PhotoInputProps = {
  camera?: boolean;
  onPick: (file: File) => void;
  className: string;
  children: React.ReactNode;
};

export default function PhotoPage() {
  const router = useRouter();
  const bill = useBill();
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [problem, setProblem] = useState<keyof typeof messages | null>(null);
  const [reading, setReading] = useState(false);
  useEffect(() => () => URL.revokeObjectURL(photo?.url ?? ""), [photo]);

  async function pick(file: File) {
    const blob = await shrinkPhoto(file);
    setProblem(blob ? null : "unopened");
    setPhoto(blob && { blob, url: URL.createObjectURL(blob) });
  }

  async function read() {
    if (!photo) return;
    if (bill?.items.length && !window.confirm("Item yang udah ada bakal diganti isi foto ini. Lanjut?")) return;
    setProblem(null);
    setReading(true);
    const form = new FormData();
    form.set("photo", photo.blob, "struk.jpg");
    const result = await ask<ScanResult>("/api/scan", form, 60).catch(() => ({ problem: "failed" }) as const);
    setReading(false);
    if ("problem" in result) return setProblem(result.problem);
    const items = result.items.map((item) => ({ ...item, id: newId(), eaters: [] }));
    updateBill(({ people, payerId }) => ({ ...emptyBill, people, payerId, ...result, items }));
    router.push("/cek");
  }

  return (
    <>
      <Header title="Foto struknya" back="/">
        Lurus, terang, sampai totalnya kelihatan
      </Header>
      <main className="flex flex-1 flex-col gap-4 p-5">
        {photo ? (
          <div className="relative mx-auto overflow-hidden rounded-2xl border-2 border-line">
            {/* A photo that only exists in this browser, so there is nothing for next/image to optimise. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photo.url} alt="Foto struk yang dipilih" className="block max-h-[36dvh] w-auto" />
            {reading && <span aria-hidden="true" className="scan-bar absolute inset-x-0 h-1 bg-sun" />}
          </div>
        ) : (
          <PhotoInput
            camera
            onPick={pick}
            className="flex min-h-56 flex-1 flex-col items-center justify-center gap-3 rounded-[28px] border-2 border-dashed border-link bg-card px-5 text-center text-link"
          >
            <Icon name="camera" size={56} weight={1.8} />
            <span className="text-lg font-bold">Buka kamera</span>
          </PhotoInput>
        )}
        <p className="text-sm leading-normal text-muted">
          Foto dibaca pakai Google Gemini, dan Google bisa memakainya buat mengembangkan produk mereka. Tutupi dulu
          nomor kartu atau data pribadi. Splitbrr nggak menyimpan fotonya.
        </p>
        {!reading && (
          <div className="flex flex-wrap justify-center gap-x-6">
            {photo && (
              <PhotoInput camera onPick={pick} className="flex min-h-11 items-center font-bold text-link">
                Foto ulang
              </PhotoInput>
            )}
            <PhotoInput onPick={pick} className="flex min-h-11 items-center font-bold text-link">
              Pilih dari galeri
            </PhotoInput>
            <Link href="/cek" className="flex min-h-11 items-center font-bold text-link">
              Ketik sendiri
            </Link>
          </div>
        )}
      </main>
      <Footer warn={problem !== null} note={problem ? messages[problem] : reading && "Lagi dibaca, tunggu sebentar"}>
        <button type="button" onClick={read} disabled={!photo || reading} className={buttonStyles.blue}>
          {reading ? "Membaca struk..." : "Baca struk"}
        </button>
      </Footer>
    </>
  );
}
