"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { SplitCookie } from "@/components/art";
import { buttonStyles } from "@/components/button-styles";
import { Icon } from "@/components/icons";
import { ReadingDialog } from "@/components/reading-dialog";
import { Footer, Header } from "@/components/ui";
import { ask } from "@/lib/ask";
import { emptyBill, newId, updateBill, useBill } from "@/lib/bill-store";
import { bounce } from "@/lib/bounce";
import { shrinkPhoto } from "@/lib/shrink-photo";
import { hideToast, showToast } from "@/lib/toast";
import type { ScanProblem, ScanResult } from "../api/scan/route";

const messages: Record<ScanProblem | "unopened", string> = {
  limit: "Jatah foto hari ini udah habis. Besok bisa lagi, sekarang ketik sendiri dulu.",
  busy: "Lagi rame banget. Coba lagi sebentar, atau ketik sendiri.",
  unreadable: "Struknya nggak kebaca. Foto ulang yang terang dan lurus, ya.",
  robot: "Kamu kebaca sebagai robot. Muat ulang halamannya lalu coba lagi, atau ketik sendiri.",
  failed: "Struknya gagal dibaca. Cek internet, lalu coba lagi.",
  unopened: "Fotonya nggak bisa dibuka. Coba foto lain.",
};

/** Preparing a photo takes a moment on most phones. On a fast one the sign would only flash by. */
const SHORTEST_SIGN = 600;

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
  const [preparing, setPreparing] = useState(false);
  const [reading, setReading] = useState(false);
  /** Goes up with every photo, so a slow one can't replace the one picked after it. */
  const picks = useRef(0);
  const readButton = useRef<HTMLButtonElement>(null);
  /** Goes up with every scan, and when one is given up on. A late answer then no longer counts. */
  const scan = useRef(0);
  useEffect(() => () => URL.revokeObjectURL(photo?.url ?? ""), [photo]);

  function stopReading() {
    scan.current++;
    setReading(false);
  }
  // Leaving this screen also gives up on the scan.
  useEffect(() => stopReading, []);

  async function pick(file: File) {
    const mine = ++picks.current;
    hideToast();
    setProblem(null);
    setPhoto(null);
    setPreparing(true);
    const [blob] = await Promise.all([
      shrinkPhoto(file).catch(() => null),
      new Promise((resolve) => setTimeout(resolve, SHORTEST_SIGN)),
    ]);
    if (mine !== picks.current) return;
    setPreparing(false);
    setProblem(blob ? null : "unopened");
    setPhoto(blob && { blob, url: URL.createObjectURL(blob) });
    if (!blob) return;
    showToast("Foto udah masuk! Tinggal tap Baca struk");
    if (readButton.current) bounce(readButton.current, 0.05);
  }

  async function read() {
    if (!photo) return;
    if (bill?.items.length && !window.confirm("Item yang udah ada bakal diganti isi foto ini. Lanjut?")) return;
    hideToast();
    setProblem(null);
    setReading(true);
    const mine = ++scan.current;
    const form = new FormData();
    form.set("photo", photo.blob, "struk.jpg");
    const result = await ask<ScanResult>("/api/scan", form, 60).catch(() => ({ problem: "failed" }) as const);
    if (mine !== scan.current) return;
    setReading(false);
    if ("problem" in result) return setProblem(result.problem);
    const items = result.items.map((item) => ({ ...item, id: newId(), eaters: [] }));
    updateBill(({ people, payerId }) => ({ ...emptyBill, people, payerId, ...result, items }));
    showToast(`Beres! ${items.length} item kebaca, cek dulu ya`);
    router.push("/cek");
  }

  return (
    <>
      <Header title="Foto struknya" back="/">
        Lurus, terang, sampai totalnya kelihatan
      </Header>
      <main className="flex flex-1 flex-col gap-4 p-5">
        {preparing ? (
          <div
            role="status"
            className="flex min-h-56 flex-1 flex-col items-center justify-center gap-4 rounded-[28px] border-2 border-dashed border-link bg-card px-5 text-center text-link"
          >
            <div className="munching w-28">
              <SplitCookie />
            </div>
            <span className="text-lg font-bold">Masukin foto...</span>
          </div>
        ) : photo ? (
          <div className="mx-auto overflow-hidden rounded-2xl border-2 border-line">
            {/* A photo that only exists in this browser, so there is nothing for next/image to optimise. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photo.url} alt="Foto struk yang dipilih" className="block max-h-[36dvh] w-auto" />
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
      </main>
      <Footer
        warn
        note={
          problem && (
            <p className="pop-in flex items-center gap-2.5 rounded-2xl border-2 border-danger px-3.5 py-3 text-left text-[15px] leading-snug">
              <Icon name="alert" size={24} className="flex-none" />
              {messages[problem]}
            </p>
          )
        }
      >
        <button ref={readButton} type="button" onClick={read} disabled={!photo} className={buttonStyles.blue}>
          Baca struk
        </button>
      </Footer>
      {reading && <ReadingDialog onCancel={stopReading} />}
    </>
  );
}
