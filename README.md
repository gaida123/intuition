# Intuition

Intuition helps a small business owner file, track and get paid on a business interruption claim after their premises are damaged, including the income they lost while closed. You own your data, and Intuition works for you, not the insurer.

This repo is the claims MVP built from the design handoff in [`handoff/`](handoff/): `PRD.md` (what it does), `DESIGN.md` (the build spec), the Figma screen exports and the design tokens. The demo is **Ruben’s Store**, a grocery store in Vancouver with a burst pipe.

## Run it

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:5000. Create account is prefilled with Ruben’s details: click **Email me a link**, then **Open email** (it stands in for the magic link). Type a different email to start an empty claim instead. To start over, open http://localhost:5000/#/reset.

### Fonts

The app uses TWK Lausanne, a licensed font. It is **not** in this repo and must never be committed (the repo is public). Put `TWKLausanne-300.woff2` and `TWKLausanne-400.woff2` in `public/fonts/`; that folder is gitignored. Without them the app falls back to the system font.

### Demo reading

No AI key is needed. The original PNG files in `sample-data/receipts/` and
`sample-data/insurer-letter.png` are recognised by SHA-256 and return a preset
reading after about 1.5 seconds. The UI labels these results **Demo reading**.
Any other file is typed by hand. The original Claude prompts are kept in
`server/index.ts` for the live version.

Claims save to Replit PostgreSQL, with localStorage as an offline fallback.
Uploaded documents remain in this browser's IndexedDB, and package PDFs
download locally. Replit supplies `DATABASE_URL`; the demo session also
requires `SESSION_SECRET`. No bucket is needed.

Sign-in is simulated, not real authentication. Use fictional information only.
Records are scoped to a browser's signed demo session, not verified email
ownership. Using the same email in a different browser starts a separate demo.
Reset removes that browser's claim from PostgreSQL and localStorage.

## 2-minute demo

1. **Create account → Check your email → Open email.** Lands on setup step 1.
2. **Setup, 7 steps.** Every field is filled from the demo. Review shows $38,684.50 claimed so far. Click **Open my workspace**.
3. **Dashboard.** $16,000 of $38,684.50 claimed, the lost income chart (hover it), and Key dates (click a row).
4. **Claim package.** Two things block sending. Open the request and send the answer, then review the 3 receipts (type a total for receipt-0412). Every total updates as you go.
5. **Review and send.** The confirmation shows the connected Gmail inbox and the PDF attachment. Tick the box and send a real demo email only to that inbox, never to the fictional adjuster or insurer. The app marks the claim sent only after Gmail accepts it. Tracking, follow-ups and reminders remain simulated. Record a payment and watch the dashboard change.

### Gmail demo sending

Connect one Gmail account through Replit's Gmail connector. No API keys or other
email providers are used. The server derives and enforces the recipient from the
connected account; browser-supplied recipient addresses are rejected. Demo sends
are limited across the whole app to one per minute and three per rolling 24 hours.
The PostgreSQL send ledger prevents duplicate sends, including after refresh or
an uncertain Gmail response. Resetting a demo claim does not reset that limit.
The generated claim-package PDF is sent directly and is not saved to a bucket.

## Try the sample files

| File | Where to use it |
| --- | --- |
| `sample-data/rubens-store-daily-sales.csv` | Setup step 5 or Lost income, for a new claim (757 days of fictional sales) |
| `sample-data/receipts/*.png` | Setup step 4, Add your receipts |

All businesses and amounts are fictional.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | App on :5000 and the demo API on :8787 |
| `npm test` | Money math against the spec's figures, the sales import, and a render check of every screen |
| `npm run build` | Type-check and production build into `dist/` |
| `npm run lint` | oxlint |

## How it's built

| Part | Choice |
| --- | --- |
| App | React 19, TypeScript, Vite. Hash routes such as `#/dashboard` |
| Styles | Hand-written CSS on the handoff tokens (`src/styles/tokens.css`, `src/styles/app.css`) |
| Numbers | `src/lib/totals.ts` is the only place totals are computed, in integer cents |
| Demo | `src/data/rubens-store.json` (the handoff's `demo-data.json`), turned into a claim by `src/lib/demo.ts` |
| Lost income | `src/lib/sales.ts`: same days last year times measured growth, minus actual sales |
| PDF | pdf-lib in the browser, loaded only when someone downloads |
| Storage | Claims and the waitlist in Replit PostgreSQL; uploaded files in the browser (IndexedDB) |

## How we used Replit

| Replit service | What we used it for |
| --- | --- |
| Replit Agent | Imported this GitHub repo and built persistence, demo reading, Gmail sending and the `#/join` waitlist, one task at a time, mostly in Free Mode |
| Replit PostgreSQL | Claims and waitlist |
| Gmail connector | Send claim emails the PDF package; demo sends go only to our own inbox, are rate limited, and mark a claim sent only after Gmail accepts it |
| Secrets and environment | Configuration such as the database connection and session signing secret |
| Autoscale publishing | The app is live at [intuition-mgamzar1.replit.app](https://intuition-mgamzar1.replit.app) |

App Storage and Replit AI Integrations weren't available on our plan, so files
stay in the browser and document reading uses demo presets. The app uses
PostgreSQL for claims and waitlist records, and the connected Gmail inbox for
explicitly confirmed demo claim emails.

See [AGENTS.md](AGENTS.md) for how the code fits together and the rules it keeps.
