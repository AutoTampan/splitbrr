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
