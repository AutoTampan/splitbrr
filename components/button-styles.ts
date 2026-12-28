// Apart from ui.tsx, because pages rendered on the server can only use plain values from a file without "use client".
const button =
  "flex min-h-14 w-full items-center justify-center gap-2.5 rounded-2xl px-4 py-2 text-center text-[17px] font-bold disabled:cursor-not-allowed disabled:opacity-50";
export const buttonStyles = {
  blue: `${button} bg-button text-white`,
  sun: `${button} bg-sun text-night`,
  outline: `${button} border-2 border-link text-link`,
};
