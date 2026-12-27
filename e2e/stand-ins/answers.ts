export const receipt = {
  is_receipt: true,
  items: [
    { name: "Gurame Bakar", qty: 1, price: 96_000 },
    { name: "Nasi Putih", qty: 3, price: 21_000 },
    { name: "Es Teh Manis", qty: 3, price: 24_000 },
  ],
  discount: 14_100,
  service: 0,
  tax: 12_690,
  rounding: 10,
  total: 139_600,
};

type Answer = { width: number; status?: number; delay?: number; text?: string };

/**
 * What the stand-in for Gemini answers. A test picks one by the width of its photo, because the
 * photo is the only thing that travels from the test, through the app, to the AI.
 */
export const answers = {
  good: { width: 400, text: JSON.stringify(receipt) },
  missedItem: { width: 410, text: JSON.stringify({ ...receipt, items: receipt.items.slice(1) }) },
  notAReceipt: { width: 420, text: JSON.stringify({ ...receipt, is_receipt: false, items: [] }) },
  noItems: { width: 430, text: JSON.stringify({ ...receipt, items: [] }) },
  cutOff: { width: 440, text: '{"is_receipt": true, "items": [{"na' },
  empty: { width: 450 },
  busy: { width: 460, status: 429 },
  broken: { width: 470, status: 500 },
  slow: { width: 480, delay: 3_000, text: JSON.stringify(receipt) },
} satisfies Record<string, Answer>;
export type AnswerName = keyof typeof answers;

export const answerFor = (width: number): Answer | undefined =>
  Object.values<Answer>(answers).find((answer) => answer.width === width);
