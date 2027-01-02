<p align="center">
  <a href="https://splitbrr.vercel.app"><img src="docs/banner.png" alt="Splitbrr: split the bill before everyone leaves. Scan the receipt, tap who ate what, send one WhatsApp link." width="100%"></a>
</p>

<p align="center">
  <b><a href="https://splitbrr.vercel.app">Open the app</a></b>, best on a phone. Tap <i>Coba pakai bill contoh</i> to start with a sample bill.
</p>

# Splitbrr

[![Tests](https://github.com/AutoTampan/splitbrr/actions/workflows/tests.yml/badge.svg?branch=main)](https://github.com/AutoTampan/splitbrr/actions/workflows/tests.yml)

Splitbrr, short for _split bersama_ ("split together"), is a phone-first web app for friends who eat out in Indonesia. One person pays, scans the receipt and taps who ate what. Everyone else opens a WhatsApp link that shows what they owe, where to send it, and exactly why it is that amount. Friends don't need an account.

The app is in casual Indonesian. _Kok segini?_, the button behind every total, means "why this much?".

<table>
  <tr>
    <td width="320"><img src="docs/demo.gif" alt="From the opening animation to a friend's page: scanning a receipt, adding four friends, tapping who ate what, and sharing the result" width="300"></td>
    <td>
      <h3>What it does</h3>
      <ul>
        <li><b>Reads the receipt</b> from a photo, or lets you type it in.</li>
        <li><b>Won't continue until the numbers match</b> the total on the receipt.</li>
        <li><b>Splits per item.</b> Shared dishes are divided among the people who had them, and discount, service and tax follow what each person ordered.</li>
        <li><b>Explains every amount</b>, line by line.</li>
        <li><b>Shares one link</b> with the payer's bank or e-wallet details, ready to copy. Links delete themselves after 30 days.</li>
        <li><b>Light and dark themes</b>, and no motion for people who turn it off.</li>
      </ul>
      <sub>The restaurant, people and account numbers are made up. The wait for the receipt to be read is shortened: it took 5 to 10 seconds in testing.</sub>
    </td>
  </tr>
</table>

## Screens

<table>
  <tr>
    <td align="center" width="33%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/foto-dark.png">
        <img src="docs/foto-light.png" alt="Scan the receipt" width="240">
      </picture>
      <br><b>1. Scan the receipt</b>
    </td>
    <td align="center" width="33%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/cek-dark.png">
        <img src="docs/cek-light.png" alt="Check it against the total" width="240">
      </picture>
      <br><b>2. Check it against the total</b>
    </td>
    <td align="center" width="33%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/makan-dark.png">
        <img src="docs/makan-light.png" alt="Tap who ate what" width="240">
      </picture>
      <br><b>3. Tap who ate what</b>
    </td>
  </tr>
  <tr>
    <td align="center" width="33%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/hasil-dark.png">
        <img src="docs/hasil-light.png" alt="See the split" width="240">
      </picture>
      <br><b>4. See the split</b>
    </td>
    <td align="center" width="33%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/bagikan-dark.png">
        <img src="docs/bagikan-light.png" alt="Send one link" width="240">
      </picture>
      <br><b>5. Send one link</b>
    </td>
    <td align="center" width="33%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/teman-dark.png">
        <img src="docs/teman-light.png" alt="What a friend sees" width="240">
      </picture>
      <br><b>What a friend sees</b>
    </td>
  </tr>
</table>

## How it's built

| | |
| --- | --- |
| App | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4 |
| Database | Supabase (Postgres), reached only through a few SQL functions |
| Receipt reading | Gemini Flash-Lite with structured output |
| Tests | Vitest, Playwright, axe, Lighthouse, GitHub Actions |
| Hosting | Vercel |

```mermaid
flowchart LR
  payer([Payer's phone]) -- "shrunk photo" --> server[Next.js server]
  server -- "within today's limit?" --> db[(Postgres)]
  server -- "photo" --> gemini[Gemini]
  gemini -- "items and totals" --> server
  server -- "draft bill to check" --> payer
  payer -- "finished bill" --> server
  server -- "save, get a link" --> db
  friend([Friend's phone]) -- "opens the link" --> server
```

### The parts worth a look

**The money always adds up.** 28.000 split three ways isn't a whole Rupiah. [`lib/split.ts`](lib/split.ts) works in exact fractions with `BigInt`, so no floating point decides who pays what, and rounds only once, at each person's total. Nobody pays more than their exact share. The payer covers what can't be divided, always less than Rp1 per person, on a visible line called _Sisa pembulatan_. The lines behind a total are rounded together, so they add up too. The [tests](lib/split.test.ts) check this on a worked example, a bill a tester found, and thousands of random ones.

**The AI only writes a first draft.** [`lib/receipt.ts`](lib/receipt.ts) treats the model's answer as untrusted input: it is checked field by field, then goes to the same screen as a bill typed by hand. A missed item shows up as a gap from the receipt total, and the bill can't move on until the gap is gone.

**Links without accounts.** The database tables aren't exposed at all. [Two SQL functions](supabase/migrations/20261227115454_shared_bills.sql) read or save one bill by its random id, so bills can't be listed. Editing a shared bill needs a secret that stays in the payer's browser, and the database keeps only its hash.

**One API key, many users.** Scans are [counted in Postgres](supabase/migrations/20261227123952_scan_limits.sql) per browser, per network and for the whole app, so one person can't use up the day's quota. Only hashes are stored, never an IP address.

**Scripts stay out, groups don't notice.** Before a scan or a new link costs anything, [Vercel BotID](lib/visitor.ts) checks that a real browser is asking, without a puzzle. New links are [counted per network](supabase/migrations/20270102101500_link_limits.sql) as well: 60 an hour is plenty for a full restaurant on one Wi-Fi, and too few for one script to use up the app's 300. Changing a bill that is already shared never counts.

**Movement that follows the back gesture.** React's view transitions skip the browser's back button, which is how most people go back on Android. [`components/page-motion.tsx`](components/page-motion.tsx) works out the direction from the order of the steps instead, so every way of moving between screens slides the right way.

## Privacy

- Splitbrr doesn't store receipt photos. They are redrawn in the browser first, which drops the location a phone saves in them, and then sent to Google Gemini. On Gemini's free tier Google may use them to improve its products, and the app says so before anything is sent.
- Anyone with a bill's link can see its names, items and payment details.
- A bill that hasn't been shared stays in the browser.
- Visits are counted with Vercel Web Analytics, without cookies. It sees which screen was opened, never which bill: the id in a bill's link is taken out first.

## Run it yourself

You need Node.js 22 or newer.

```bash
npm install
npm run dev        # http://localhost:3000
```

Typing in a bill and splitting it works straight away. For links and scanning:

1. Create a Supabase project and run the files in [`supabase/migrations`](supabase/migrations) in order.
2. Copy `.env.example` to `.env.local` and fill in the Supabase URL and publishable key.
3. Add a Gemini API key from Google AI Studio to scan receipts.

## Tests

Every push runs all of these [on GitHub](https://github.com/AutoTampan/splitbrr/actions/workflows/tests.yml):

| | |
| --- | --- |
| Math and input | Thousands of odd bills add up to the Rupiah and treat everyone the same way, and broken input is refused |
| [Database](supabase/database.test.ts) | The real migrations in a real Postgres: strangers can't list or change bills, links expire, limits on scans and new links hold |
| [Journeys](e2e/journey.spec.ts) | Typing in, splitting and [sharing](e2e/share.spec.ts) a bill on a phone-sized screen, with the back button, reloads and both themes |
| [Odd inputs](e2e/odd.spec.ts) | Emoji names, 15 friends, a 100% discount, changing your mind halfway |
| [Small screens and big text](e2e/small.spec.ts) | Nothing is cut off on a 320 px phone, with text at 200%, or on a bill of a billion Rupiah |
| [Bad connection](e2e/connection.spec.ts) | Losing the internet, or never getting an answer, while scanning, splitting and sharing. The bill stays safe |
| Crowds | 200 friends [opening one link](e2e/crowd.spec.ts) at once, and hundreds of people [saving and scanning](supabase/crowd.test.ts) at once on a throwaway Postgres |
| [Scanning](e2e/scan.spec.ts) | Good, incomplete, broken, slow and busy answers from the AI, and the daily limit |
| [Accessibility](e2e/accessibility.spec.ts) | WCAG 2.2 AA checks on every screen in both themes, thumb-sized buttons, keyboard use |
| [Looks](e2e/visual.spec.ts) | Every screen compared with a [saved screenshot](e2e/screenshots) |
| Tests of the tests | [Stryker](stryker.config.json) breaks the math and the input checks in some 550 small ways, and the tests have to notice at least 90% (95% now) |
| [Speed](e2e/speed.spec.ts) | Lighthouse on a mid-range phone with slow 4G. The score has to stay at 85 or higher |

Most browser tests run twice: on Chrome's engine, and on Safari's at iPhone size. They never touch the live database or the AI's daily quota. [Stand-ins](e2e/stand-ins) play Supabase and Gemini, and the Supabase one runs the project's own SQL.

Two more sets run against the live app:

- **[Every day](live/check.spec.ts)**, GitHub splits and shares a bill on [splitbrr.vercel.app](https://splitbrr.vercel.app), scans one receipt, and checks that a script is turned away. The bot check lets it through on a [pass signed by GitHub](lib/own-check.ts). If that fails it opens an issue, and closes it when the app works again.
- **[By hand](live/scans.spec.ts)**, after changing the AI model or the prompt: 20 [made-up receipts](live/receipts.ts) that are faded, crumpled, handwritten or 32 lines long, 3 with text that tries to trick the AI, and 5 photos that aren't receipts. The last run, on 28 December 2026, got every item, price and total right.

```bash
npm test                          # math, input and database
npx playwright install chromium webkit   # once
npm run test:browser              # everything else
npm run test:tests                # do the tests notice mistakes?
npm run test:screenshots          # after changing the design on purpose
npm run lint
npm run typecheck
```

The two live sets run from the _Live app_ workflow on GitHub, because the app turns automated browsers away everywhere else. The crowd test on the database only runs when `TEST_DATABASE_URL` points at a Postgres where it may create a database, which it removes again. Use a throwaway one, not the live one.

## What's next

- Let friends claim their own items from the link
- Keep track of who has paid back

The design started as clickable [mockups](mockups), which open in any browser. The [logo](logo) is there as SVG.

## Copyright

© 2027 Dika. You're welcome to read the code, but please don't copy or republish it.
