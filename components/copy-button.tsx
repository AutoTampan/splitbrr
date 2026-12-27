"use client";

import { useEffect, useState } from "react";
import { Icon } from "./icons";

type Props = { text: string; label: string; className?: string; children?: React.ReactNode };

export function CopyButton({ text, label, className = "", children }: Props) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  useEffect(() => {
    if (state === "idle") return;
    const timer = setTimeout(() => setState("idle"), 2_000);
    return () => clearTimeout(timer);
  }, [state]);

  const copy = () =>
    navigator.clipboard.writeText(text).then(
      () => setState("copied"),
      () => setState("failed"),
    );
  return (
    <button
      type="button"
      onClick={() => copy().catch(() => setState("failed"))}
      aria-label={label}
      className={`flex min-h-11 flex-none items-center justify-center gap-1.5 rounded-xl text-[15px] font-bold ${className}`}
    >
      <Icon name={state === "copied" ? "check" : "copy"} size={18} />
      {children && <span>{state === "copied" ? "Tersalin" : state === "failed" ? "Gagal" : children}</span>}
      <span role="status" className="sr-only">
        {state === "copied" && "Tersalin"}
        {state === "failed" && "Gagal menyalin"}
      </span>
    </button>
  );
}
