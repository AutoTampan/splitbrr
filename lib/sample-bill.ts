import type { Bill } from "./split";

/** The dinner used in the mockups. Doubles as the calculator's reference case. */
export const sampleBill: Bill = {
  people: [
    { id: "raka", name: "Raka", snack: 0 },
    { id: "sari", name: "Sari", snack: 1 },
    { id: "bimo", name: "Bimo", snack: 2 },
    { id: "nadia", name: "Nadia", snack: 3 },
  ],
  payerId: "raka",
  items: [
    { id: "gurame", name: "Gurame bakar", qty: 1, price: 96_000, eaters: ["raka", "sari", "bimo", "nadia"] },
    { id: "kangkung", name: "Cah kangkung", qty: 1, price: 28_000, eaters: ["raka", "sari", "nadia"] },
    { id: "mendoan", name: "Tempe mendoan", qty: 1, price: 25_000, eaters: ["raka", "bimo"] },
    { id: "nasgor", name: "Nasi goreng kambing", qty: 1, price: 48_000, eaters: ["bimo"] },
    { id: "nasi", name: "Nasi putih", qty: 3, price: 21_000, eaters: ["raka", "sari", "nadia"] },
    { id: "esteh", name: "Es teh manis", qty: 3, price: 24_000, eaters: ["raka", "sari", "bimo"] },
    { id: "eskelapa", name: "Es kelapa muda", qty: 1, price: 22_000, eaters: ["nadia"] },
  ],
  discount: 26_400,
  service: 11_880,
  tax: 24_948,
  rounding: 0,
  receiptTotal: 274_428,
};
