# AGENTS.md: handoff for coding agents

Read this before changing anything. `README.md` covers running the app and the demo script. The product and design spec live in `handoff/`: `PRD.md` says what the product does, `DESIGN.md` says how it looks and where every link goes. **When they disagree with the code, `DESIGN.md` wins**, then the PNGs in `handoff/screens/`, then the prototype.

## What this is

**Intuition** helps a small business owner file, track and get paid on a business interruption claim. Prototype: passwordless sign-in is simulated, and all data stays in the browser. Currency is CAD, copy is Canadian English, and the demo (Ruben’s Store) is fictional.

## The flow

```
#/create  #/sign-in  ->  #/check-email  --"Open email" (stands in for the magic link)-->
#/setup/business, policy, what-happened, receipts, sales, payments, review   (claim.setupStep = 0..6)
   --"Open my workspace" sets setupStep = null-->
Workspace (248px sidebar):
  #/dashboard  #/costs  #/lost-income  #/payments  #/package  #/details
  #/requests (from Dashboard and Package)   #/sent  #/tracking (after sending)
```

- `src/App.tsx` guards every route (`redirectFor`): signed out goes to Sign in or Create account; unfinished setup goes to its step; Sent and Tracking need `claim.sentOn`.
- Opening the magic link with `ruben@rubensstore.com` loads the demo; any other email starts an empty claim.
- Return mode: `#/setup/<step>?return=review` shows Cancel and Save; Cancel restores the claim as it was.
- After sending, the Claim package nav row opens Tracking.
- `#/reset` clears the claim and the session.

## Layout

```
handoff/                    The design handoff: PRD, DESIGN, tokens, demo data, screen PNGs, prototype
src/data/rubens-store.json  Demo data (copy of handoff/demo-data.json). Every demo figure comes from here
src/types.ts                The Claim record
src/lib/
  totals.ts                 computeTotals: costs, lost income, total, paid, remaining, blockers. The only source of figures
  todo.ts                   todoItems: the Dashboard to-do list, built from the claim
  steps.ts                  claimSteps: the claim's steps in plain words
  dashboard.ts              Dashboard sentences: the claim step, the money so far, the dates coming up
  demo.ts                   demoClaim() and emptyClaim()
  sales.ts                  CSV history -> daily usual/actual series for the chart and lost income
  store.tsx                 StoreProvider: claim + session in localStorage, toasts. useClaim()
  router.ts                 Hash router, navigate(), SETUP_PATHS
  format.ts                 money(), moneyParts(), day(), inDays(), fullDate(), count(), shortInsurer()
  ingest.ts                 Receipt and policy uploads, AI reading
  pdf.ts, download.ts       Claim package PDF, worksheet and payments CSV
  ai.ts, files.ts, csv.ts, dates.ts, money.ts
src/ui/
  controls.tsx              Button, TextLink, fields, Options, Checkbox, Pill, Money, PageHeader, Upload, FileRow
  overlay.tsx               Sheet, Dialog on the glass backdrop (portalled to body), useOverlay
  LostIncomeChart.tsx       The one chart, used on Lost income and the landing page
  KeyDates.tsx              Key dates built from the claim, for the Dashboard's Coming up list
  TodoList.tsx              Dashboard next step, with the rest of the to-do list behind a link
  Workspace.tsx             Sidebar, business menu, useCountUp
  icons.tsx                 Logo, ring artwork, 16px icons (paths from the prototype)
src/screens/                One file per screen group
server/index.ts             Express AI API (port 8787): POST /api/read-document, kind = receipt | letter | policy
```

## Rules to keep

1. **Design hard rules** (`handoff/DESIGN.md`): square corners, weights 300 and 400 only, no dot separators, no all caps, no eyebrows or breadcrumbs, paired buttons the same width, no dead links, popups on the glass backdrop. Run the spec's check before a PR:
   `grep -rnE '·|•|uppercase|font-weight: ?(5|6|7|8|9)00|bold|border-radius: ?[1-9]' src/`
2. **One source for numbers.** Screens read `totals` from `useClaim()`; never compute or type a total in a component. `src/lib/totals.test.ts` pins the spec's figures ($36,172.00 lost, $38,684.50 claimed...).
3. **Money is integer cents; dates are `YYYY-MM-DD` strings** (use `dates.ts` and `format.ts`).
4. **The deductible is a note, never subtracted.** Lost income is always an estimate.
5. **AI only suggests.** Receipts stay "To review" until the owner clicks Confirm match. Nothing is sent without the owner ticking the confirmation.
6. **The API key stays on the server.** Server output is cleaned (`cleanReceipt`, `cleanPolicy`, `cleanLetter`).
7. **Fonts are licensed.** `public/fonts/` is gitignored; never commit TWK Lausanne files or serve them from a public CDN.
8. **Adding a Claim field:** `types.ts`, both builders in `demo.ts`, the screen that edits it, `pdf.ts` if the adjuster should see it, and `supabase/schema.sql`.

## Theme and sand

- **Light and dark** (`handoff/theme-switch/PRD.md`, `src/lib/theme.ts`). `index.html` sets `data-theme` before first paint (saved choice of Light, Dark or System theme, else dark: the default for everyone, owner's request Nov 30). In the app the control is Change theme in the business menu, a Figma-style submenu with Light, Dark and System theme (`ThemeMenu` in `src/ui/Workspace.tsx`); the landing has the square sun/moon toggle (`src/ui/ThemeToggle.tsx`, styled as the design system's secondary button). Dark grows out of the button as a View Transition circle with a halftone ring; light plays it in reverse, closing back into the button. Everything else (load, OS change, sign-in restoring the account's choice) switches instantly. Colours that are not plain tokens need theme variants in `tokens.css` (see `--chart-missed-*`).
- **Always black:** the start screens' sand panel. The landing follows the theme and has its own toggle (owner's request, overriding the theme PRD). Dark tokens also apply to any element carrying `data-theme="dark"`.
- **Sand** (`src/screens/landing/field.ts`): one engine. The landing and the setup backdrop use the viewport; the start screens' panel (`src/ui/AuthLayout.tsx`, `handoff/start-sand-panel/PRD.md`) passes a host element, a fixed palette and `touch: 'body'` (the pointer is a solid fingertip: contact, restitution, friction and an air wake). The panel stays mounted across Create account, Sign in and Check your email.

## Commands

```bash
npm run dev      # app on :5173, API on :8787
npm test         # 41 tests: totals, sales import, render check of every screen
npm run build    # tsc -b then vite build
npm run lint     # oxlint (fast-refresh export warnings are expected)
```

## Not done yet

- Real passwordless auth and storage (PRD A1 to A4): swap `store.tsx` and `files.ts` for Supabase. **`supabase/schema.sql` still describes the old data model** and needs updating to `src/types.ts` first.
- Sending really emails nothing: Send answer, Send claim and follow-ups only record the action.
- How insurer requests arrive (PRD R4) is undecided; requests come from the demo data only.
- Tracking stages can't be changed by the owner yet (PRD T1); reminders (N1) aren't sent.
- Status colours (ok, warning, info) are pending brand owner sign-off.
- No browser end-to-end tests.
