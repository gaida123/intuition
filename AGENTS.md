# AGENTS.md: handoff for coding agents

Read this before changing anything. `README.md` covers running the app and the demo script; this file covers how the code fits together, the rules it follows, and what's left to do.

## What this is

**Intuition** helps a small business build, track and get paid on an insurance claim after its premises are damaged, including the income lost while closed. Built for KickStart 2026. Prototype: no login, all data stays in the user's browser.

Currency is CAD and copy is Canadian English. Every business and number in the demo is fictional.

## The user flow

```
Landing (Setup.tsx)
  ├─ "Start my claim"        → emptyClaim() with onboarding: 0
  └─ "Open Maya's Cafe demo" → buildDemoClaim() with onboarding: 0
        ↓
Guided setup (Wizard.tsx), 7 steps, step index stored in claim.onboarding
  0 Business · 1 Policy (AI reads policy doc) · 2 What happened
  3 Receipts (Costs.tsx) · 4 Sales (LostIncome.tsx) · 5 Payments (Payments.tsx + Requests.tsx) · 6 Review
        ↓  finish() sets onboarding: undefined
Dashboard app (App.tsx sidebar)
  Dashboard (Home.tsx) · Costs · Lost income · Payments · Claim package (Package.tsx) · Claim details
```

- `App.tsx` routes on state: no claim → `Setup`; `claim.onboarding !== undefined` → `Wizard`; otherwise the sidebar app.
- Steps 0 and 2 are required (business name, loss date). Every other step can be skipped; the dashboard's action plan reports whatever is missing.
- Claim details has "Walk through guided setup again", which sets `onboarding: 0`.
- Claims saved before the wizard existed have no `onboarding` key, so they open straight on the dashboard. Keep it that way: never give `onboarding` a default in `emptyClaim()`.

## Layout

```
server/index.ts            Express API (port 8787). POST /api/read-document, kind = receipt | letter | policy
src/App.tsx                Routing, sidebar, toast. Exports the Screen type
src/types.ts               Claim and related types, label maps (CATEGORY_LABELS, PAYMENT_LABELS, LOSS_CAUSES)
src/components/
  Setup.tsx                Landing page
  Wizard.tsx               Guided setup: stepper, policy upload, review step
  Home.tsx                 Dashboard: KPIs, action plan, readiness, money, lost income, timeline, facts
  ClaimForm.tsx            Claim fields in sections ('business' | 'policy' | 'loss'), used by Wizard and ClaimDetails
  Requests.tsx             Insurer requests checklist (dashboard and wizard)
  Costs.tsx                Receipt upload, AI reading, review and confirm, cost log
  LostIncome.tsx           Sales CSV import, costs that stopped, worksheet, chart
  Payments.tsx             Payments log, AI reading of insurer letters
  Package.tsx              PDF download, follow-up email draft
  ClaimDetails.tsx         Edit all fields, delete the claim
  common.tsx               Update/ScreenProps types, file thumbnails, MoneyField
src/lib/
  insights.ts              Action plan (computeInsights) and readiness score. Plain rules, no AI
  claimTotals.ts           Totals, outstanding amount, proof-of-loss due date
  lostIncome.ts            Lost-income worksheet, the core calculation
  pdf.ts                   Claim package PDF (pdf-lib, built in the browser)
  store.ts                 Claim state in localStorage (useClaim, emptyClaim)
  files.ts                 Files in IndexedDB (idb-keyval), hashing, image compression
  ai.ts                    Browser client for the AI server
  csv.ts, money.ts, dates.ts
  demoData.ts, demoLoader.ts  Maya's Cafe demo (sales are seeded, so they're the same every time)
supabase/schema.sql        Database schema for the next step. Mirrors src/types.ts
sample-data/               Receipts, sales CSV and insurer letter for trying the upload flows
```

## Rules to keep

1. **Money is integer cents** everywhere (`amountCents`, `deductibleCents`...). Parse with `parseToCents` and format with `formatCents`. Never store floats or dollars.
2. **Dates are `YYYY-MM-DD` strings, treated as UTC.** Use `src/lib/dates.ts` (`addDays`, `daysBetween`, `todayIso`). Don't do date math with `Date` objects.
3. **AI only suggests; the user confirms.** AI-read receipts stay unconfirmed until the user clicks Confirm. Only confirmed costs count toward totals. AI results from letters and policies are labelled "please check".
4. **The API key stays on the server.** The browser only calls `/api/*`, which Vite proxies to port 8787. Without a key, every AI call fails softly and the user types the details instead.
5. **No coverage or legal advice.** Lost income is always called an estimate. Limit checks compare numbers the user entered and point to the adjuster or broker. The app never sends email; it only drafts it.
6. **Server input is validated.** `cleanReceipt`, `cleanLetter` and `cleanPolicy` sanitise model output before it reaches the browser. Keep that pattern for any new document kind.
7. **Adding a Claim field** means changing all of these together: `src/types.ts`, `emptyClaim()` in `store.ts`, `demoClaimBase()` in `demoData.ts`, `supabase/schema.sql`, plus `ClaimForm.tsx` and `pdf.ts` if the user should see it.
8. **Adding an action-plan rule:** add it in `computeInsights` with a stable `id`, a severity (`urgent` / `warn` / `info`) and an optional `action: { label, screen }`. Add a test in `insights.test.ts`.

## Commands

```bash
npm install
npm run dev      # app on :5173 and API on :8787
npm test         # vitest: money math, insights rules, render check of every wizard step and the dashboard
npm run build    # tsc -b then vite build
npm run lint     # oxlint (2 known warnings in common.tsx, both older than the wizard)
```

To turn on AI reading, copy `.env.example` to `.env` and set `ANTHROPIC_API_KEY`. The model comes from `ANTHROPIC_MODEL`, default `claude-sonnet-5-5`.

## Current state

Working and tested: the full workflow above, the demo, the PDF package, the email drafts, 22 passing unit and render tests, and a clean production build.

Not checked yet:
- AI policy reading has not been run with a real key and a real policy document. The prompt and the cleaning code are in `server/index.ts`.
- No browser end-to-end tests. `screens.test.tsx` only checks that each screen renders without crashing.

Known limits:
- The proof-of-loss deadline warning stays up until the date passes, because nothing records that the proof of loss was submitted. A fix: add a `proofOfLossSubmittedAt` field and a button that sets it.
- The uploaded policy file isn't stored; only the extracted fields are kept.
- One claim per browser (localStorage key `intuition-claim-v1`).

## Next steps (from the product plan)

1. Supabase login and cloud storage. The schema and row-level security are ready in `supabase/schema.sql`, and `store.ts` and `files.ts` are the only modules to swap.
2. Stripe checkout: C$249 per claim, C$99 founding price.
3. A broker dashboard (`businesses.broker_id` is already in the schema).
4. Deliberately out of scope: coverage advice, sending emails, and connecting to insurers or banks.

## Design

Styles are hand-written CSS in `src/styles.css`, with the brand colours as variables at the top. Use the existing classes (`card`, `stat`, `pill`, `btn`, `calc`, `note`, `checklist`) rather than adding a UI library. The font (Inter) and the colours are placeholders until the Figma design is applied.
