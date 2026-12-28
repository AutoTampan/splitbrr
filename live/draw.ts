import type { Browser } from "@playwright/test";
import { type Receipt, totalOf } from "./receipts";

const money = {
  dot: (n: number) => n.toLocaleString("id-ID"),
  comma: (n: number) => n.toLocaleString("en-US"),
  cents: (n: number) => `${n.toLocaleString("id-ID")},00`,
  dash: (n: number) => `${n.toLocaleString("id-ID")},-`,
  rp: (n: number) => `Rp ${n.toLocaleString("id-ID")}`,
};
const escape = (text: string) => text.replace(/[&<]/g, (c) => (c === "&" ? "&amp;" : "&lt;"));
const row = (left: string, right = "", style = "") =>
  `<div style="display:flex;justify-content:space-between;gap:16px;${style}"><span style="white-space:pre-wrap">${escape(left)}</span><span style="white-space:pre">${right}</span></div>`;

function paper(receipt: Receipt) {
  const { shop, lines, extras = [], layout = "under", notes = {}, footer = [], header = [], info = [] } = receipt;
  const write = money[receipt.money ?? "dot"];
  const written = layout === "written";
  const items = lines.map(([name, qty, price], i) => {
    const line =
      layout === "columns"
        ? `<div style="display:grid;grid-template-columns:1fr 40px 110px 120px;gap:8px;text-align:right"><span style="text-align:left">${escape(name)}</span><span>${qty}</span><span>${write(price / qty)}</span><span>${write(price)}</span></div>`
        : layout === "before" || written
          ? row(`${qty} ${name}`, write(price))
          : row(name) + row(`   ${qty} x ${write(price / qty)}`, write(price));
    return line + (notes[i] ?? []).map((note) => row(note)).join("");
  });
  const rule = written ? `<hr style="border:0;border-top:3px solid currentColor">` : row("-".repeat(35));
  const subtotal = lines.reduce((sum, [, , price]) => sum + price, 0);
  const signed = (kind: string, n: number) => (kind === "discount" ? "-" : "") + write(n);
  return [
    `<div style="text-align:center;font-size:1.25em">${escape(shop)}</div>`,
    written
      ? ""
      : `<div style="text-align:center">Jl. Contoh No. 12, Jakarta<br>28/12/2026 19:42   Meja 7   #004512</div>`,
    ...header.map((text) => row(text)),
    rule,
    ...items,
    rule,
    extras.length && !written ? row("SUBTOTAL", write(subtotal)) : "",
    ...extras.map(([label, kind, amount]) => row(label, signed(kind, amount))),
    ...info.map((text) => row(text)),
    row(written ? "Jumlah" : "TOTAL", write(totalOf(receipt)), "font-size:1.2em;font-weight:bold"),
    ...footer.map((text) => row(text)),
    written ? "" : `<div style="text-align:center;margin-top:16px">Terima kasih</div>`,
  ].join("");
}

/** Photos someone could pick by mistake. None of them is a receipt to split. */
export const otherPhotos: Record<string, string> = {
  menu: `<div style="background:#1f3b2d;color:#f6ecd0;padding:50px;font:26px/1.9 Georgia"><h1>DAFTAR MENU</h1>${[
    ["Nasi Goreng", "25K"],
    ["Mie Goreng", "23K"],
    ["Ayam Bakar", "32K"],
    ["Sop Iga", "45K"],
    ["Es Teh", "6K"],
    ["Es Jeruk", "9K"],
    ["Jus Alpukat", "18K"],
  ]
    .map(([name, price]) => row(name, price))
    .join("")}<p>Pesan di kasir ya!</p></div>`,
  transfer: `<div style="background:#fff;color:#223;padding:60px 40px;font:24px/1.8 Arial"><h2 style="color:#0a7a3d">✓ Transfer Berhasil</h2>${row("Nominal", "Rp 150.000")}${row("Biaya admin", "Rp 2.500")}${row("Ke", "SITI CONTOH")}${row("Bank", "Bank Contoh")}${row("No. Ref", "20261228001")}${row("Tanggal", "28 Des 2026")}</div>`,
  chat: `<div style="background:#e8ded3;padding:40px;font:24px/1.5 Arial;color:#111">${["Besok jadi makan di mana?", "Bakso aja, 25rb kenyang 😄", "Gas! Aku bawa 100rb", "Oke jam 7 ya"].map((text, i) => `<p style="background:${i % 2 ? "#d8f8c8" : "#fff"};padding:16px 20px;border-radius:16px;margin:14px ${i % 2 ? "0 14px 90px" : "90px 14px 0"}">${text}</p>`).join("")}</div>`,
  food: `<div style="background:#a97c50;height:700px;display:grid;place-items:center"><div style="width:460px;height:460px;border-radius:50%;background:radial-gradient(#fff 60%,#ddd);display:grid;place-items:center;font-size:190px">🍛</div></div>`,
  "pitch-black": `<div style="background:#050505;height:700px"></div>`,
};

export async function photographOther(browser: Browser, name: string) {
  const page = await browser.newPage({ viewport: { width: 640, height: 900 }, deviceScaleFactor: 2 });
  await page.setContent(`<body style="margin:0"><div id="photo">${otherPhotos[name]}</div>`);
  const buffer = await page.locator("#photo").screenshot({ type: "jpeg", quality: 88 });
  await page.close();
  return buffer;
}

/** A photo of a receipt on a table, the way a phone would take it. */
export async function photograph(browser: Browser, receipt: Receipt) {
  const has = (look: NonNullable<Receipt["looks"]>[number]) => receipt.looks?.includes(look) ?? false;
  const written = receipt.layout === "written";
  const font = receipt.font ?? "Courier Prime";
  const ink = has("faded") ? "#b3adb5" : written ? "#26387c" : "#2b2b30";
  const long = receipt.lines.length > 20;
  const turn =
    has("tilted") && long
      ? "rotate(2.5deg)"
      : has("tilted")
        ? "perspective(1500px) rotateX(14deg) rotateY(-10deg) rotate(6deg)"
        : "rotate(-1deg)";
  const filters = [has("crumpled") && "url(#crumple)", has("curled") && "url(#curl)", has("blurry") && "blur(1.1px)"];
  const layers = [
    has("shadow") && "linear-gradient(115deg, transparent 38%, #000a 46%, #0009 70%, transparent 82%)",
    has("stained") &&
      "radial-gradient(circle at 68% 42%, transparent 88px, #7a4a1c66 92px 100px, #7a4a1c22 104px, transparent 112px)",
    has("dark") && "linear-gradient(#0a0610b8, #0a061099)",
  ].filter(Boolean);

  const page = await browser.newPage({ viewport: { width: 720, height: 960 }, deviceScaleFactor: 2.5 });
  await page.setContent(
    `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${font.replaceAll(" ", "+")}">
    <svg width="0" height="0" style="position:absolute">
      <filter id="crumple"><feTurbulence type="fractalNoise" baseFrequency=".012" numOctaves="3" seed="4" result="n"/>
        <feDisplacementMap in="SourceGraphic" in2="n" scale="16" result="d"/>
        <feDiffuseLighting in="n" surfaceScale="9" lighting-color="#fff" result="l"><feDistantLight azimuth="40" elevation="58"/></feDiffuseLighting>
        <feComposite in="d" in2="l" operator="arithmetic" k1="1.15"/></filter>
      <filter id="curl"><feTurbulence type="turbulence" baseFrequency=".0015 .004" numOctaves="1" seed="9"/>
        <feDisplacementMap in="SourceGraphic" scale="70"/></filter>
      <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  .9 0 0 0 -.15"/></filter>
    </svg>
    <body style="margin:0;background:repeating-linear-gradient(93deg,#8b6a47 0 46px,#7d5e3e 46px 90px);min-height:100vh;display:grid;place-items:center">
      <div id="photo" style="position:relative;padding:${has("far") ? "430px 330px" : long ? "80px 110px" : has("sideways") ? "20px 150px" : "50px"};box-sizing:border-box;display:grid;place-items:center">
        <div style="width:${written ? 460 : 480}px;padding:34px 28px;box-sizing:border-box;background:${written ? "repeating-linear-gradient(#fffef4 0 45px,#a9c4dd 45px 47px)" : "#f7f5f0"};color:${ink};font:${written ? 38 : 19}px/${written ? "47px" : 1.4} '${font}',monospace;transform:${has("sideways") ? "rotate(90deg)" : turn};filter:${filters.filter(Boolean).join(" ") || "none"};box-shadow:0 8px 30px #0007">
          ${paper(receipt)}
        </div>
        <div style="position:absolute;inset:0;background:${layers.join(",") || "none"}"></div>
        ${has("noisy") ? `<div style="position:absolute;inset:0;filter:url(#grain)"></div>` : ""}
      </div>`,
    { waitUntil: "networkidle" },
  );
  await page.evaluate(() => document.fonts.ready);
  const buffer = await page.locator("#photo").screenshot({ type: "jpeg", quality: 88 });
  await page.close();
  return buffer;
}
