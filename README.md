# Intuition — MVP prototype

Intuition helps small businesses build, track and get paid on an insurance claim after their premises are damaged, including the income they lose while closed.

The app is one guided workflow:

1. **Guided setup** (7 steps): business → insurer and policy (upload the policy and AI fills in insurer, policy number, deductible, limits and proof-of-loss window) → what happened → receipts (AI-read) → sales CSV and costs that stopped → payments and insurer requests → review.
2. **Claim dashboard**: every number, deadline and contact in one place, plus a ranked **action plan** (proof-of-loss deadline, overdue insurer requests, receipts to review, costs without receipts, possible duplicates, held-back money, payments gone quiet, limits exceeded, missing details) and a readiness score.
3. **Claim package**: one PDF for the adjuster and a follow-up email draft.

## Run it

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:5173 and click **Open Maya's Cafe demo** (walks through every setup step with her details filled in), or **Start my claim**.

`npm run dev` starts two things together: the React app (Vite, port 5173) and a small Express API (port 8787) that reads receipts with AI.

### Turn on AI reading (optional)

1. Copy `.env.example` to `.env`.
2. Add your Anthropic API key: `ANTHROPIC_API_KEY=sk-ant-...`
3. Restart `npm run dev`. The sidebar shows **AI reading: on**.

Without a key everything still works; you just type receipt details by hand. The key stays on the server and never reaches the browser.

## Try the sample files

`sample-data/` has files for testing the upload flows:

| File | Where to use it |
| --- | --- |
| `receipts/*.png` | Costs and receipts → upload (AI fills in vendor, date, amount) |
| `mayas-cafe-daily-sales.csv` | Lost income → Import sales CSV |
| `insurer-letter.png` | Payments → Read an insurer letter (needs AI on) |
| any policy PDF or photo | Setup step 2 → Upload policy (needs AI on) |

All sample businesses and amounts are fictional.

## 90-second demo script

1. **Start:** click Open Maya's Cafe demo. The stepper shows the whole workflow.
2. **Policy and loss (steps 2-3):** insurer, adjuster, deductible, limits and what happened are already filled in. Point at "Upload policy".
3. **Receipts (step 4):** upload `sample-data/receipts/restoration-invoice.png`, show AI filling the row, then confirm.
4. **Sales (step 5):** the lost-income worksheet: last year's sales × growth − actual sales − costs that stopped.
5. **Review (step 7):** one screen summarising the claim, then **Open my dashboard**.
6. **Dashboard:** the action plan ("Proof of loss due in 4 days", "$800 held back"...), readiness score, where the money is, key dates, adjuster contact. Click an action to jump straight to the fix.
7. **Package:** download the PDF and copy the follow-up email.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | App + API with hot reload |
| `npm test` | Unit tests for the money math, the action-plan rules, and a render check of every screen |
| `npm run build` | Type-check and build for production into `dist/` |

## How it's built

| Part | Choice |
| --- | --- |
| App | React 19 + TypeScript + Vite |
| AI reading | `server/index.ts` → Claude Messages API, structured JSON, user confirms every field |
| Money math | `src/lib/lostIncome.ts`, `src/lib/claimTotals.ts`, plain TypeScript, integer cents, unit tested |
| Action plan | `src/lib/insights.ts`, plain rules (no AI) so every suggestion can be explained, unit tested |
| CSV import | PapaParse, auto-detects date and sales columns (Square, Lightspeed, Toast, spreadsheets) |
| PDF | pdf-lib, built in the browser, receipts attached in order |
| Storage (prototype) | Claim in `localStorage`, files in IndexedDB, all in the user's browser |
| Storage (next) | Supabase: `supabase/schema.sql` has the tables and row-level security ready |

### Project layout

```
server/index.ts          AI reading API (Express)
src/App.tsx              Layout and navigation
src/components/          Screens: Setup (landing), Wizard (guided setup), Home (dashboard), Costs, LostIncome, Payments, Package, ClaimDetails
src/lib/insights.ts      Action plan and readiness score
src/lib/lostIncome.ts    Lost-income worksheet (the core calculation)
src/lib/claimTotals.ts   Totals, outstanding, proof-of-loss deadline
src/lib/pdf.ts           Claim package PDF
src/lib/store.ts         Claim state (swap this for Supabase)
src/lib/demoData.ts      Maya's Cafe demo data
supabase/schema.sql      Database schema for the next step
sample-data/             Receipts, sales CSV and insurer letter for testing
```

## The lost-income method

```
Expected sales  = sales in the same weekdays last year × (1 + growth rate)
Growth rate     = avg daily sales in the 90 days before the loss ÷ same days a year earlier − 1
Lost income     = expected sales − actual sales while closed − costs that stopped while closed
```

If there's less than a year of history, it uses the average of the 90 days before the loss instead. The owner can override the growth rate with a note. It's always labelled as an estimate; the policy wording and the adjuster decide the final amount.

## Not in this prototype yet

- Stripe checkout (planned: C$249 per claim, C$99 founding price)
- Supabase login and cloud storage (schema is ready)
- Broker dashboard
- Coverage advice, sending emails, insurer or bank connections (deliberately out of scope)

## Branding

Colours are CSS variables at the top of `src/styles.css`. Swap `--brand` and friends for the colours in the Figma design.
