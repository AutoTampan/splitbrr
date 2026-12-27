"use client";

import Link from "next/link";
import { bounce } from "@/lib/bounce";
import { number } from "@/lib/format";
import { Icon } from "./icons";

export function Awning({ sunny = false }: { sunny?: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 390 36" className="block w-full flex-none">
      {Array.from({ length: 13 }, (_, i) => (
        <path
          key={i}
          d={`M${i * 30} 0 h30 v22 a15 13 0 0 1 -30 0 z`}
          className={i % 2 ? "fill-awning-light" : sunny ? "fill-sun" : "fill-awning-blue"}
        />
      ))}
    </svg>
  );
}

export function ThemeToggle({ className = "" }: { className?: string }) {
  const toggle = () => {
    const root = document.documentElement;
    root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
    try {
      localStorage.setItem("splitbrr-theme", root.dataset.theme);
    } catch {
      // The choice lasts for this visit only.
    }
  };
  return (
    <button
      type="button"
      onClick={(event) => {
        bounce(event.currentTarget);
        toggle();
      }}
      aria-label="Ganti tema terang atau gelap"
      className={`flex size-11 flex-none items-center justify-center rounded-xl ${className}`}
    >
      <Icon name="moon" size={24} className="icon-moon" />
      <Icon name="sun" size={24} className="icon-sun" />
    </button>
  );
}

type HeaderProps = { title: string; back: string; field?: boolean; children: React.ReactNode };

export function Header({ title, back, field = false, children }: HeaderProps) {
  return (
    <header className={`flex-none pb-4 ${field ? "on-field bg-field text-white" : "bg-head"}`}>
      <Awning sunny={field} />
      <div className="flex items-center gap-1 px-2 pr-3 pt-2">
        <Link href={back} aria-label="Kembali" className="flex size-11 flex-none items-center justify-center">
          <Icon name="back" size={26} />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className={`font-display text-[26px] leading-tight ${field ? "text-sun" : "text-title"}`}>{title}</h1>
          <p className="text-sm">{children}</p>
        </div>
        <ThemeToggle />
      </div>
    </header>
  );
}

const button =
  "flex min-h-14 w-full items-center justify-center gap-2.5 rounded-2xl px-4 text-[17px] font-bold disabled:cursor-not-allowed disabled:opacity-50";
export const buttonStyles = {
  blue: `${button} bg-button text-white`,
  sun: `${button} bg-sun text-night`,
  outline: `${button} border-2 border-link text-link`,
};

type FooterProps = { note?: React.ReactNode; warn?: boolean; children: React.ReactNode };

export function Footer({ note, warn = false, children }: FooterProps) {
  return (
    <footer className="sticky bottom-0 mt-auto flex-none border-t border-line bg-ground px-5 pb-5 pt-3">
      <div aria-live="polite" className={`text-center text-sm font-semibold ${warn ? "text-danger" : "text-link"}`}>
        {note && <div className="mb-2.5">{note}</div>}
      </div>
      {children}
    </footer>
  );
}

export function NextStep({ href, ready, children }: { href: string; ready: boolean; children: React.ReactNode }) {
  if (!ready) {
    return (
      <button type="button" disabled className={buttonStyles.blue}>
        {children}
      </button>
    );
  }
  return (
    <Link href={href} className={buttonStyles.blue}>
      {children}
    </Link>
  );
}

type MoneyInputProps = {
  id: string;
  value: number | null;
  onChange: (value: number | null) => void;
  className?: string;
};

/** Keeps the thousands dots in place while typing, with the cursor staying by the same digit. */
export function MoneyInput({ id, value, onChange, className = "" }: MoneyInputProps) {
  function type(input: HTMLInputElement) {
    const digitsAfterCursor = input.value.slice(input.selectionEnd ?? input.value.length).replace(/\D/g, "").length;
    const digits = input.value.replace(/\D/g, "").slice(0, 10);
    const next = digits === "" ? null : Number(digits);
    onChange(next);

    const shown = next === null ? "" : number(next);
    let cursor = shown.length;
    for (let left = digitsAfterCursor; left > 0 && cursor > 0; cursor--) {
      if (shown[cursor - 1] !== ".") left--;
    }
    requestAnimationFrame(() => {
      if (document.activeElement === input) input.setSelectionRange(cursor, cursor);
    });
  }
  return (
    <input
      id={id}
      inputMode="numeric"
      autoComplete="off"
      placeholder="0"
      value={value === null ? "" : number(value)}
      onFocus={(event) => event.target.select()}
      onChange={(event) => type(event.target)}
      className={`min-w-0 rounded-xl border-2 border-muted bg-ground px-3 text-right font-bold placeholder:text-muted ${className}`}
    />
  );
}
