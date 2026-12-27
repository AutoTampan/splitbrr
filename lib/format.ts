const grouped = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });
const oneDecimal = new Intl.NumberFormat("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** 1.234, with a real minus sign for negative amounts. */
export const number = (n: number) => (n < 0 ? "−" : "") + grouped.format(Math.abs(n));
export const rupiah = (n: number) => (n < 0 ? "−" : "") + "Rp" + grouped.format(Math.abs(n));
export const percent = (n: number) => `${oneDecimal.format(n)}%`;

/** "10%" when an amount is a round percentage of its base, or null when it isn't. */
export function rate(amount: number, base: number): string | null {
  if (amount <= 0 || base <= 0) return null;
  const halves = Math.round((amount / base) * 200);
  // Receipts round the amount itself, so allow it to be a Rupiah off.
  if (halves === 0 || Math.abs((halves / 200) * base - amount) > 1) return null;
  return `${String(halves / 2).replace(".", ",")}%`;
}

const letters = new Intl.Segmenter("id-ID");
const spelled = (text: string) => Array.from(letters.segment(text), ({ segment }) => segment);

/** The first two letters. An emoji counts as one, and is never cut in half. */
export const initials = (name: string) => spelled(name).slice(0, 2).join("").trim();

/** As many whole letters as fit in `max`. Half an emoji can't be saved in the database. */
export function firstLetters(text: string, max: number): string {
  let kept = "";
  for (const letter of spelled(text.toWellFormed())) {
    if (kept.length + letter.length > max) break;
    kept += letter;
  }
  return kept;
}

/** Tidies a percentage while it is typed: "12.5" becomes "12,5". Null when it can't be one. */
export function typedPercent(text: string): string | null {
  const tidy = text.replace(".", ",").replace(/^0+(?=\d)/, "");
  return /^(\d{1,3}(,\d{0,2})?)?$/.test(tidy) && percentValue(tidy) <= 100 ? tidy : null;
}

const percentValue = (text: string) => Number(text.replace(",", ".") || 0);

/** That percentage of an amount, to the nearest Rupiah. */
export const percentOf = (text: string, base: number) =>
  Math.round((base * Math.round(percentValue(text) * 100)) / 10_000);
