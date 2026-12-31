"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type MouseEvent, useEffect, useRef, useState } from "react";
import { SplitCookie } from "@/components/art";
import { buttonStyles } from "@/components/button-styles";
import { Icon } from "@/components/icons";
import { Awning, ThemeToggle } from "@/components/ui";
import { emptyBill, updateBill, useBill } from "@/lib/bill-store";
import { sampleBill } from "@/lib/sample-bill";
import type { Bill } from "@/lib/split";

// Play the intro on arrival, not every time someone steps back to this screen.
let introSeen = false;

const letters = [
  { letter: "b", tilt: "translateY(-0.03em) rotate(-7deg)" },
  { letter: "r", tilt: "translateY(0.03em) rotate(5deg)" },
  { letter: "r", tilt: "translateY(-0.02em) rotate(-4deg)" },
];

export default function StartPage() {
  const router = useRouter();
  const bill = useBill();
  const [playing, setPlaying] = useState(!introSeen);
  const skippedAt = useRef(-Infinity);
  useEffect(() => {
    introSeen = true;
  }, []);

  const hasDraft = bill !== null && (bill.items.length > 0 || bill.people.length > 0);
  const start = (next: Bill) => {
    updateBill(() => next);
    router.push("/cek");
  };
  const startOver = () => {
    // Clearing the draft brings back the choice between a photo and typing.
    if (window.confirm("Bill terakhir bakal kehapus. Mulai baru?")) updateBill(() => emptyBill);
  };
  const skip = (event: MouseEvent) => {
    if (!playing) return;
    skippedAt.current = event.timeStamp;
    setPlaying(false);
  };
  const replay = (event: MouseEvent) => {
    // While the intro plays, a tap here skips it like a tap anywhere else. Eager double taps don't start it again.
    if (playing || event.timeStamp - skippedAt.current < 600) return;
    setPlaying(true);
  };

  return (
    <main
      onClick={skip}
      className={`on-field relative flex flex-1 flex-col overflow-hidden bg-field text-white ${playing ? "intro-play" : ""}`}
    >
      <Awning sunny />
      <ThemeToggle className="absolute right-3 top-10 z-10" />
      <div className="intro-stage pt-8">
        <p className="intro-title flex items-center justify-center pl-6 font-display text-[78px] [-webkit-text-size-adjust:none] leading-[1.1]">
          <span>
            Split
            <span className="text-sun">
              {letters.map(({ letter, tilt }, i) => (
                <span key={i} className="intro-letter" style={{ transform: tilt }}>
                  {letter}
                </span>
              ))}
            </span>
          </span>
          <svg
            aria-hidden="true"
            width="28"
            height="48"
            viewBox="0 0 26 44"
            className="intro-ring ml-1 flex-none text-sun"
          >
            <path
              d="M5 13Q11 22 5 31M15 6Q25 22 15 38"
              fill="none"
              stroke="currentColor"
              strokeWidth="5"
              strokeLinecap="round"
            />
          </svg>
        </p>
        <button
          type="button"
          onClick={replay}
          aria-label={playing ? "Lewati animasi" : "Putar ulang animasi"}
          // The button is wider than its drawing. Only the drawing itself takes taps.
          className="intro-cookie pointer-events-none mx-auto block w-full min-w-44 max-w-[calc((100dvh-510px)*1.16)] [&_svg_*]:pointer-events-auto"
        >
          <SplitCookie />
        </button>
      </div>
      <div
        // The panel moves last. Next.js keeps this page around when you leave it, so without
        // this the whole intro would play again on the way back.
        onAnimationEnd={(event) => event.target === event.currentTarget && setPlaying(false)}
        className="intro-panel mt-auto flex flex-col gap-3 rounded-t-[28px] bg-ground px-5 pb-5 pt-6 text-center text-ink"
      >
        <h1 className="text-balance font-display text-3xl leading-[1.1]">Patungan beres sebelum bubar</h1>
        <p className="mb-1.5 text-balance leading-normal text-muted">
          Tiap orang tahu bayar berapa, dan kenapa segitu.
        </p>
        {hasDraft ? (
          <>
            <button type="button" onClick={() => router.push("/cek")} className={buttonStyles.sun}>
              Lanjut bill terakhir
            </button>
            <button type="button" onClick={startOver} className={buttonStyles.outline}>
              <Icon name="pen" />
              Mulai bill baru
            </button>
          </>
        ) : (
          <>
            <Link href="/foto" className={buttonStyles.sun}>
              <Icon name="camera" />
              Foto struk
            </Link>
            <button type="button" onClick={() => start(emptyBill)} className={buttonStyles.outline}>
              <Icon name="pen" />
              Ketik sendiri
            </button>
            <button
              type="button"
              onClick={() => start(sampleBill)}
              className="min-h-11 text-[15px] font-bold text-link"
            >
              Coba pakai bill contoh
            </button>
          </>
        )}
      </div>
    </main>
  );
}
