"use client";

import { useEffect, useRef, useState } from "react";
import { SplitCookie } from "./art";

/** What it says, and after how many seconds. A receipt usually takes 5 to 10. */
const messages = [
  [0, "Lagi baca struk..."],
  [2.5, "Nyatet item..."],
  [5, "Ngitung total..."],
  [15, "Agak lama nih, sabar ya..."],
] as const;
const SLOW = messages.length - 1;

/** Covers the screen while the receipt is being read, so nothing else can be tapped. */
export function ReadingDialog({ onCancel }: { onCancel: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [step, setStep] = useState(0);

  useEffect(() => {
    dialog.current?.showModal();
    const timers = messages.slice(1).map(([after], i) => setTimeout(() => setStep(i + 1), after * 1_000));
    return () => timers.forEach(clearTimeout);
  }, []);

  return (
    <dialog
      ref={dialog}
      // The back gesture on Android, and Escape.
      onCancel={onCancel}
      aria-labelledby="reading-title"
      className="reading m-auto w-[calc(100%-40px)] max-w-[340px] rounded-[28px] bg-ground px-6 pb-7 pt-9 text-center text-ink backdrop:bg-black/60"
    >
      <div className="munching mx-auto w-44">
        <SplitCookie />
      </div>
      <div role="status">
        <h2 key={step} id="reading-title" className="rise mt-5 font-display text-2xl leading-tight text-link">
          {messages[step][1]}
        </h2>
      </div>
      <p className="mt-1.5 text-[15px] text-muted">Jangan ditutup dulu, ya</p>
      {step === SLOW && (
        <button type="button" onClick={onCancel} className="mt-3 min-h-11 px-4 font-bold text-link">
          Batalin
        </button>
      )}
    </dialog>
  );
}
