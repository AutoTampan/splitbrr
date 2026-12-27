# Splitbrr

Short for "split bersama". Splitbrr turns a restaurant receipt into a WhatsApp link where every friend sees what they owe, and exactly why.

## Run it

You need Node.js 22 or newer.

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # calculator tests
npm run lint
npm run typecheck
```

What works: typing in a bill, adding friends, tapping who had what, and the result with a "Kok segini?" breakdown per person. The bill is kept in the browser (`localStorage`).


## Sharing a bill

`/bagikan` saves the bill and gives back a link, `/b/<id>`, that friends open without logging in. It needs a Supabase
project: run the SQL in `supabase/migrations` there, then copy `.env.example` to `.env.local` and fill it in. Everything
else works without it.

- Anyone with the link can see the names, the items and the payment details. Bills can't be listed.
- The browser that made the link keeps a secret, so sharing again after an edit updates the same link.
- A link is deleted 30 days after its last update.

## Scanning a receipt

`/foto` shrinks the photo in the browser, and the server asks Gemini to read it. The result is only a first draft of the
bill: it goes to the same check screen as a bill typed by hand, which won't continue until it matches the receipt total.
It needs `GEMINI_API_KEY` and the database from the section above.

- Splitbrr doesn't store the photo. On Gemini's free tier, Google may use it to improve its products, and the screen
  says so before anything is sent.
- Limits per day: 10 scans per browser, 60 per network and 200 for the whole app. They are set in the `take_scan`
  migration.

## How the split works

The rules are in `lib/split.ts`, with tests in `lib/split.test.ts`.

- An item is divided equally among the people who shared it.
- Discount, service and tax follow each person's part of the subtotal.
- What a person owes is rounded down to a whole Rupiah and their discount is rounded up, so friends never pay more than their exact share.
- The payer covers what is left over, shown as "Sisa pembulatan". The shares always add up to the total.

## Mockups

Open `mockups/index.html` in a browser and follow the main buttons. Tap the cookie to replay the intro. The sun or moon button switches between the light and dark theme on every screen. Your choice is remembered, and until you pick one the screens follow your device. Other controls are not wired up.

| Screen | File |
| --- | --- |
| Start, with the animated intro | `mockups/index.html` |
| Check items | `mockups/cek-item.html` |
| Add friends | `mockups/tambah-teman.html` |
| Who had what | `mockups/siapa-makan.html` |
| Result | `mockups/hasil.html` |
| Share | `mockups/bagikan.html` |
| Friend's page | `mockups/halaman-teman.html` |
| Logo sheet | `mockups/logo.html` |

Pictures of each screen, in both themes, are in `mockups/screens`, and the logo as SVG is in `logo`.

## Sample bill

The names, restaurant and account numbers are made up. The figures are the same on every screen, and match what the calculator gives.

| | Rp |
| --- | ---: |
| Subtotal | 264.000 |
| Discount 10% | −26.400 |
| Service 5% | 11.880 |
| Tax (PB1) 10% | 24.948 |
| **Total** | **274.428** |

Raka 63.240, Sari 50.241, Bimo 96.153, Nadia 64.794.

The payer's leftover is Rp6 here. This bill is also the calculator's reference test.
