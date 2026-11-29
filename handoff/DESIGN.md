# Intuition design handoff

Build spec for the Intuition web app: a claims workspace that helps a small business owner file, track and get paid on a business interruption claim. This file is written for an engineer or a coding agent. Read the hard rules first, then build screen by screen.

Last updated Nov 29, 2026.

## Files in this folder

| File | Use |
|---|---|
| `DESIGN.md` | This spec |
| `tokens.css` | Drop-in CSS variables, type classes, reduced motion reset |
| `tokens.json` | Same tokens as data, for Tailwind config or a theme object |
| `demo-data.json` | Ruben's Store demo claim, including the daily sales series for the chart |

## Sources of truth, in order

1. The clickable prototype: https://claude.ai/artifact/HWc92X7FP6wAYGsuyj822r. Newest behaviour and copy. Its "Motion notes" button documents motion; "All screens" jumps to any screen.
2. Figma, Intuition Design System (file key `6W8LdZaMCEits8KEq1scce`), page "4.1 Current flow". Final screens, numbered 1 to 20 in flow order. Ignore "4.0 Screens", which holds experiments.
3. Figma, Intuiton Branding (file key `VjgtSkaJYIo1Tr89koAmXe`). Logo, palette, the ring artwork, editorial data layouts (page 2.1).

Where the prototype and Figma disagree, follow the prototype and this file. Known differences are listed under "Open items".

---

## Hard rules

Check every screen against these before shipping. They are not style preferences.

1. **Square corners everywhere.** `border-radius: 0` on buttons, inputs, cards, pills, badges, checkboxes, menus, sheets, dialogs, tooltips, chart markers. No exceptions. Status pill dots and chart hover markers are squares too.
2. **Regular weight only.** Two weights exist: 300 (titles and big figures) and 400 (everything else, including buttons and labels). Never 500, 600 or bold. No `<strong>` styling.
3. **No dot separators.** Never use `·`, `•` or a middle dot between pieces of text. Use a comma, a new line, or a label and value pair.
4. **No all caps.** No `text-transform: uppercase`, no uppercase eyebrows, tags or table headers. Sentence case for every heading, label, button and tab.
5. **No eyebrow over a title, no breadcrumbs.** A page header is the title, an optional count, and at most one action. The sidebar already shows the business, so never repeat business, claim or insurer under a title. Account details repeat only at the point of no return (Claim package final block and Confirm send).
6. **Minimal wording.** Every line must do a job. No reassurance or filler copy, no placeholder text that only describes the field.
7. **Paired buttons are the same size.** Two buttons side by side share one width (160px in setup and sheets, 184px in to-do rows on Claim package). Primary sits on the right.
8. **No dead links.** Every button and link opens a real screen or does a real action listed in the link map below. If something has no destination, remove it.
9. **Few variants.** Buttons: primary and secondary only. One card style. One table style. One pill shape with three tones.
10. **Data agrees everywhere.** The lost income chart is one component used on Dashboard and Lost income. Totals come from one store, never hardcoded twice.
11. **Popups sit on the frosted glass backdrop.** Never a dark scrim.
12. **Use brand elements, never invent.** Real logo (symbol plus wordmark), ring artwork from the brand file, icons that read as everyday objects.

Quick self-check before a PR:

```bash
grep -rnE '·|•|uppercase|font-weight: ?(5|6|7|8|9)00|bold|border-radius: ?[1-9]' src/
```

---

## Tokens

All values live in `tokens.css` and `tokens.json`. Summary:

### Colour

| Role | Token | Value |
|---|---|---|
| Page background | `--surface-canvas` | `#f2f2ee` |
| Cards, sidebar, tables, sheets | `--surface-panel` | `#ffffff` |
| Selected nav row, selected option, selected table row | `--surface-selected` | `#d8e8ec` (Mist) |
| Primary text | `--text-primary` | `#20201e` (Ink) |
| Secondary text | `--text-secondary` | `#56564f` |
| Error text | `--text-error` | `#8a2c1d` |
| Panel borders, dividers | `--stroke-subtle` | `#dadad2` |
| Control borders | `--stroke-control` | `#82827a` |
| Focus ring | `--focus-ring` | `#146381`, 2px outline, 2px offset |
| Primary action, key figure block | `--action-primary` | `#214352` (Deep blue), hover `#1a3642` |
| Chart highlight | `--chart-highlight` | `#214352` |
| Chart and timeline markers | `--chart-context` | `#3d4142` (Graphite) |
| Chart grid | `--chart-grid` | Silver `#a7acaf` at 48%, 0.5px |

Status tones appear only in pills and the receipts count badge:

| Tone | Background | Text and square |
|---|---|---|
| Ok (Ready, Read, Imported, Confirmed, Answered, Attached) | `#e1ece3` | `#28533d` |
| Warning (To review, Waiting on you, count badge) | `#f6e8ca` | `#654711` |
| Info (Not confirmed yet) | `#d8e8ec` | `#214352` |

Status tones are not in the brand palette. They are pending sign-off from the brand owner, so keep them in tokens only.

### Type

Family: TWK Lausanne. Weights 300 and 400 only.

| Style | Weight | Size / line height | Tracking | Used for |
|---|---|---|---|---|
| Title | 300 | 40 / 44 | -1.2 | Page titles, auth headings, setup questions |
| Heading | 400 | 26 / 32 | -0.4 | Section headings ("24 days left to send your proof of loss") |
| Subheading | 400 | 18 / 24 | -0.15 | Card titles, to-do titles, sheet titles |
| Body | 400 | 15 / 22 | 0 | Default |
| Label | 400 | 14 / 20 | 0 | Field labels, buttons, nav rows, tabs |
| Caption | 400 | 12 / 17 | 0 | Metadata, pills, table headers, axis labels |
| Figure XL | 300 | 56 / 60 | -2 | Headline money |
| Figure | 300 | 32 / 36 | -0.8 | Running totals, to-do numbers |
| Figure cents | 300 | 20 / 24 | -0.4 | Cents beside a headline figure, secondary colour |

Money format: `$38,684.50`. Headline figures split dollars and cents: `$38,684` in Figure XL, `.50` in Figure cents, baseline aligned, 2px gap. The Dashboard headline paid amount shows whole dollars (`$16,000`). Tables and rows show cents.

Mobile (under 600px): Title drops to 32 / 36, Figure XL to 40 / 44.

### Spacing and sizes

Scale: 4, 6, 8, 12, 16, 20, 24, 28, 32, 40, 48, 64.

| Thing | Value |
|---|---|
| Buttons and inputs | 44px tall |
| Sidebar | 248px wide, white, right border subtle |
| Nav row | 36px tall, 10px side padding, 10px icon gap |
| Main column padding | 40px top, 48px sides, 64px bottom; 24px 16px 80px on mobile |
| Gap between page sections | 32px |
| Card padding | 32px (24px 28px on chart cards, 20px on mobile) |
| Table row / header | 48px / 36px |
| Side sheet | 480px wide, full height, from the right |
| Dialog | 480px wide, centred |
| Setup column | 880px |
| Auth form column | 440px, brand art panel 640px |

### Radius

`0`. Everywhere. `tokens.css` sets `border-radius: 0` on `*`.

### Fonts and licence

TWK Lausanne is a commercial font licensed to the project. Files are in the project folder `brand/fonts/twk-lausanne/` (use `TWKLausanne-300` and `TWKLausanne-400`). Convert to woff2 for the web build, keep them in a private asset path, and do not commit them to a public repo or a public CDN. `tokens.css` expects `/fonts/TWKLausanne-300.woff2` and `/fonts/TWKLausanne-400.woff2`.

---

## Layout

**Auth screens:** two columns. Left, a 640px Mist panel with the ring artwork in Deep blue lines and the line "You own your data. We work for you, not the insurer." in Heading style, Deep blue, bottom left. Right, logo top left, then a centred 440px form column. The art panel hides under 860px.

**Setup:** no sidebar. Top bar with logo left and "Exit setup" link right. Centred 880px column: progress, question, body, action row.

**Workspace:** 248px sidebar plus main column. Under 860px the sidebar becomes a top strip with the nav scrolling sideways and the logo hidden.

Breakpoints: 1180px (split views stack), 860px (sidebar to top strip, two-column grids to one), 600px (form pairs stack, the Dashboard "Paid" and "Still to come" labels stack).

---

## Components

Keep this list short. Do not add variants without a reason a user would notice.

### Button
- Height 44, padding 0 16, Label style, weight 400.
- **Primary:** Deep blue fill, white text, hover `#1a3642`.
- **Secondary:** white fill, 1px control border, ink text, hover `#f7f7f4`.
- On the Deep blue final block in Claim package, the button is inverted: white fill, Deep blue text, hover Mist.
- Fixed widths when paired or stacked in a list: 160 (setup, sheets, dialog) or 184 (to-do rows). Full width on mobile in to-do rows.
- Hover changes colour only. No lift, scale or shadow.

### Text link
- Underlined, 3px offset, Body size. Three colours: ink (default), Deep blue (links inside cards that open another screen), secondary (low-emphasis like "Exit setup", "Sign in"). No icons on text links.

### Input, select, date, textarea
- Label above (Label style, 6px gap). Field 44 tall, white, 1px control border, 12px padding.
- Focus: 2px focus-ring border, no glow.
- Select and date show a small chevron or calendar glyph at the right. Money inputs show `$` at the left and align right.
- Textarea 112 tall, resizes vertically.
- Error: Caption in `--text-error` under the field.

### Option toggle (Yes / No)
- 120px wide boxes, control border. Selected state: Mist fill plus a check icon. Used for "Did your business close?" and "Has Coastal Mutual paid you anything yet?".

### Checkbox
- 16px square, control border, check icon when on. Row is the click target.

### Pill
- Square, 4px 8px padding, Caption, a 6px square in the text colour before the label. Tones: ok, warning, info (see Colour).

### Count badge
- Warning tone, Caption, 2px 8px. Only on the "Costs and receipts" nav row, showing receipts to review. Hidden at 0.

### Card and panel
- White, 1px subtle border, no shadow. Card padding 32, gap 16.

### Claim progress
- Used once, in the Dashboard's "Your claim" section. Figure XL paid amount, "of $total claimed" beside it, a 24px bar (Mist track, Deep blue paid fill), then "Paid" label left and "Still to come" label right. Updates instantly when a payment is added. Labels under the bar: "Paid $X" left, "Still to come $Y" right-aligned, no captions.
- Payments screen keeps its own 16px track (see screen 13). Do not merge the two.

### To-do list
- White panel, rows divided by subtle lines, 20px 24px padding. Number in Figure style (first number Deep blue, rest secondary), title (Subheading), button at right (184px). Each row has one short sub-line (secondary) under the title. First row's button is primary, the rest secondary. In Claim package all numbers are Deep blue and all buttons primary.

### Table
- White, subtle border. Header row 36px in Caption, secondary. Rows 48px, hover `#fafaf8`. Selected row: Mist fill plus a 4px Deep blue bar on the left edge.

### Tabs
- Text tabs with a count chip. Active: ink text and a 2px ink underline, chip turns Mist.

### Upload area
- 1px dashed control border, white, 40px padding, centred two lines ("Drop receipts here, or browse your files" plus a caption with formats). Click opens the file picker.

### File row
- 32 by 40 thumbnail placeholder, file name, caption with what we read, pill at right.

### Label and value list
- Rows with a 200px secondary label, value, optional caption, optional Edit link. Rows divided by subtle lines.

### Page header
- Title (Title style), optional count in secondary Title style beside it, optional single action at right, then a 1px subtle rule. Nothing above the title.

### Sidebar
- Business menu button at top: 1px control border, 12px padding, caption "Business account" over "Ruben's Store" (Subheading), chevron at right.
- Nav rows: Dashboard, Costs and receipts (with count badge), Lost income, Payments, Claim package, Claim details. Each with a 16px line icon. Active row: Mist fill, ink text. Inactive: secondary text, canvas fill on hover.
- Logo (symbol plus wordmark) pinned to the bottom.

### Business menu (latest)
- Opens under the business button, same width, white, subtle border, 4px gap. It contains only **Sign out**. The button above it shows "Ruben's Store", so the menu does not repeat it. No business switcher, no "Add business", no settings.
- Closes on outside click and on Escape (focus returns to the button). Fades in over 120ms.
- Sign out goes to Sign in.

### Icons
- 16px, 1.25px stroke, square caps, `currentColor`. Must read as everyday objects: bar chart (Dashboard), receipt (Costs), falling line (Lost income), card (Payments), folder (Claim package), shield (Claim details), close, check, chevron. Source paths are in the prototype.

### Toast
- Bottom centre, ink fill, white Label text, 12px 16px. Rises in 200ms, leaves after 2.6s.

### Glass backdrop
See its own section below.

### Side sheet
- 480px, full height, right edge, white, left border subtle. Header (title in Subheading, optional caption, close icon at right), scrolling body with 24px padding and 20px gaps, footer with paired buttons right aligned (Cancel secondary, action primary, both 160).

### Dialog
- 480px, centred, white, subtle border, soft shadow `0 12px 20px rgba(0,0,0,.12)`. Header, body, footer like the sheet.

---

## Frosted glass backdrop

Every popup (side sheet, dialog, edit panel) sits on this. Never a dark scrim.

```css
.glass {
  position: fixed; inset: 0; z-index: 20;
  background: rgba(242, 242, 238, 0.5);   /* canvas at 50% */
  -webkit-backdrop-filter: blur(24px);
  backdrop-filter: blur(24px);
}
```

- The page behind stays visible but soft, so the owner keeps their place.
- Clicking the glass closes the popup (same as Cancel). Escape closes it too.
- Animate the opacity of the whole layer, not the blur radius: fade in 240ms, out 160ms.
- Popup z-index 21, toast 40.

---

## Lost income chart

One component, `LostIncomeChart`, rendered identically on Dashboard and Lost income. Same data, same size, same colours, same interaction. Only the surrounding card copy differs.

**Data:** `sales.daily` in `demo-data.json`. 71 days, Oct 13 to Dec 22, 2026. Each day has `actual`; days Nov 2 to Nov 28 also have `usual` (same days last year plus 7.8% growth). Missed sales per day = `usual - actual`. The sum over all days with `usual` is exactly **$36,172.00**. Compute the headline from the data, never type it.

**Geometry:**
- Height 256px, width fills the card. Plot area: 48px left gutter for the axis, top at about 47px, baseline at 210px, labels below.
- Y axis: $0 to $2,000. Gridlines every $500 (Silver 48%, 0.5px). Labels on the left, right aligned, Caption, secondary: `$0`, `$500`, `$1,000`, `$1,500`, `$2,000`. Under 520px wide, label every $1,000 only.
- X axis: `Oct 13` at the left end, `Dec 22` at the right end, plus `Nov 3` and `Nov 23` each with an 8px ink tick under the baseline. No other dates.

**Marks:**
- Your sales: one polyline through `actual`, ink `#20201e`, 1.3px, round joins. No dots.
- Sales you missed: a polygon between `usual` (top edge) and `actual` (bottom edge) for Nov 2 to Nov 28, filled with a vertical gradient of Deep blue from 32% at the top to 4% at the bottom.
- Usual sales edge: a dashed Deep blue line (1.3px, dash 4 4) along the top edge of the missed area only, Nov 2 to Nov 28. It does not continue outside the closure, and nothing else draws over the fill. It fades in with the fill.
- Nothing else inside the plot: no total, no labels, no brackets, no annotations, no thick $0 line.

**Legend** (under the chart, Caption):
- Short (Dashboard): a 20px ink line "Your sales", a 12px gradient square "Sales you missed".
- Long (Lost income): same swatches with one line of explanation each: "What you actually took in each day." and "What you would normally have sold, from the same days last year plus 7.8% growth, minus what you did sell."

**Hover and tap:**
- Pointer move or tap anywhere in the plot snaps to the nearest day. Shows a 0.5px vertical guide and a 7px ink square on the sales line.
- Tooltip (white, subtle border, light shadow, 12px 14px, min 170px wide), placed 14px right of the guide and flipped left near the edge. Content: caption date ("Nov 10, 2026"), then rows Usual, Actual, Missed (Missed in secondary) in whole dollars. Days without `usual` show one row, "Your sales".
- Pointer leave hides guide and tooltip.

**Motion:** the sales line draws left to right in 900ms, then the missed fill fades in over 400ms starting at 800ms. Once per page visit, never on hover or resize. Redraw on resize without animating.

**Accessibility:** give the SVG `role="img"` and an `aria-label` like "Your daily sales, Oct 13 to Dec 22. You missed $36,172 while closed Nov 3 to Nov 23." Provide the daily numbers in a visually hidden table or behind "Download worksheet".

---

## Motion

One curve everywhere: `cubic-bezier(0.2, 0, 0, 1)`. Exits use `cubic-bezier(0.4, 0, 1, 1)`. Nothing bounces, nothing celebrates money. With `prefers-reduced-motion: reduce`, every change is instant.

| What | Duration | Behaviour |
|---|---|---|
| Hover and press | 120ms | Colour only on buttons, nav rows, links, options, inputs |
| Screen change | 200ms | Main column fades in and rises 8px. Sidebar never moves |
| Setup step | 220ms | Continue slides the body in from 16px right, Back from 16px left. The next progress bar fills left to right over 320ms after 80ms |
| Key dates card | 120ms | Fade, like the business menu |
| Glass backdrop | 240ms in, 160ms out | Opacity of the whole layer |
| Side sheet | 280ms in, 160ms out | Slides from the right edge |
| Dialog | 240ms in, 160ms out | Fades and rises 8px |
| Business menu | 120ms | Fade |
| Lost income chart | 900ms, then 400ms | Line draws, then fill fades (starts at 800ms) |
| Headline figure | 600ms | Counts up once on arrival on Dashboard and Lost income, cubic ease out. Typed values update instantly |
| Claim sent art | 900ms, 200ms delay | Rings fade in slowly |
| Toast | 200ms in, 160ms out | Rises from the bottom, leaves after 2.6s |

Leaving a popup waits for its 160ms exit before navigating.

---

## Copy rules

- Sentence case for everything. Never all caps.
- Speak to the owner as "you" and "your". Plain words, no insurance jargon where a plain word works ("Lost income", not "Business interruption loss"), except where the term is the real name on the policy.
- One idea per line. Cut any sentence that only reassures or fills space.
- Buttons say what happens: "Email me a link", "Confirm match", "Send claim", "Add payment". Never "Submit" or "OK".
- Separate facts with commas or new lines, never dots or bullets: "4 receipts, 3 to review". "Nov 3 to Nov 23" uses "to", not a dash.
- Dates: "Nov 29" in running text, "Nov 29, 2026" in detail rows and tooltips.
- Money: `$` with thousands commas. Cents shown except in the Dashboard paid headline and chart tooltips.
- Counts agree with the noun: "1 receipt", "2 receipts", "1 payment", "2 advances".
- Use the insurer's short name in sentences ("Coastal Mutual") and the full name in data rows ("Coastal Mutual Insurance").
- Business name uses the curly apostrophe: Ruben’s Store.

---

## Screens and link map

20 screens plus overlays, in the order an owner meets them. Routes are suggestions. "Sidebar" on a workspace screen means all six nav rows work as listed under the Sidebar component; the active row is in the table.

### Start

There is no welcome screen in the product. The marketing site's call to action opens Create account.

**1. Create account** `/create`
- Title "Save your claim". Line: "We email you a link instead of a password. Open it any time to pick up where you left off."
- Fields: Your name, Email. Primary "Email me a link".
- Line: "Already have an account?" with link "Sign in".

| Element | Goes to |
|---|---|
| Email me a link | Check your email |
| Sign in | Sign in |

**1b. Sign in** `/sign-in`
- Title "Sign in". Line: "We email you a link to open your claim. No password needed." Field: Email. Primary "Email me a link". "New to Intuition?" with link "Create account".

| Element | Goes to |
|---|---|
| Email me a link | Check your email |
| Create account | Create account |

**2. Check your email** `/check-email`
- Title "Check your email". Line: "We sent a link to ruben@rubensstore.com. Open it on this device and you will land back on your claim."
- Primary "Open email". Links "Resend link", "Change email".

| Element | Goes to |
|---|---|
| Open email (the magic link) | Setup step 1, Business. Returning users with a finished setup land on Dashboard |
| Resend link | Stays, toast "We sent a new link to ruben@rubensstore.com" |
| Change email | Create account |

### Setup (7 steps)

Shared frame: logo, "Exit setup" (secondary link, goes to Create account in the prototype; in the real build, it saves and signs out), caption "Step N of 7" over seven 4px bars (filled bars Deep blue), Title question, one line of secondary help, body, action row.

Action row: Back (secondary, 160) left, caption "Saved as you go" centre (hidden on mobile), Continue (primary, 160) right. Step 1 has no Back. Step 7's primary is "Open my workspace". Progress saves on every change.

**Return mode:** when a step is opened from an Edit link on Review, the row shows Cancel and Save instead of Back and Continue. Both return to Review.

| # | Screen | Title | Body |
|---|---|---|---|
| 3 | Business | Tell us about your business | "Your business": Business name, Type of business (select), Usual opening hours. "How the insurer reaches you": Your name, Phone, Business address |
| 4 | Policy | Add your insurance policy | Upload area, file row "coastal-mutual-policy-2026.pdf, Read 14 pages, found 6 details" with Read pill. "What we read from your policy": six rows with page source and inline Edit (Save, Cancel). "From your insurer, not your policy": Claim number, Adjuster’s name |
| 5 | What happened | Tell us what happened | Cause (select), Date of loss, What happened (textarea), "Add photos (optional)" link. "Did your business close?" Yes / No. If Yes: Date you closed, Date you reopened, "Still closed" checkbox (hides reopened date) |
| 6 | Receipts | Add your receipts | Upload area, list of file rows with what we read and a pill (Confirmed or To review). Unreadable receipt gets an inline "Total on receipt-0412" money field plus Save. Footer: "4 receipts so far, 3 to review" and the running total in Figure style |
| 7 | Sales | Add your past sales | File row "square-sales-2024-2026.csv, 757 days imported" with Imported pill. Card: "Lost while you were closed", $36,172.00 in Figure XL, "A normal week brings in about $12,057. You were closed 21 days, Nov 3 to Nov 23." |
| 8 | Payments | Payments from your insurer | "Has Coastal Mutual paid you anything yet?" Yes / Not yet. If Yes: payment rows with Remove, add row (Date paid, What it was for, Amount, Add). Footer "Paid so far" and total |
| 9 | Review | Here is your claim so far | "What you can claim so far" $38,684.50 in Figure XL with caption "Costs and lost income. Payments are subtracted on your dashboard." Six label and value rows, each with Edit |

| Element | Goes to |
|---|---|
| Continue | Next step |
| Back | Previous step |
| Exit setup | Saves, leaves setup (Create account in prototype) |
| Upload areas, Add photos | File picker, then a toast "Added file-name" |
| Review, Edit on a row | That step in return mode. Receipts row label reads "Review 3" while receipts need review |
| Review, Open my workspace | Dashboard |

### Workspace

**10. Dashboard** `/dashboard` (sidebar active: Dashboard)
- No page title. Opens with "Good morning, Ruben" (Title) and a rule.
- Then three full-width sections, stacked 32px apart: Your claim, Lost income, Key dates. Each opens with a plain sentence-case section title in Heading style. Nothing above the titles.
- There is no "What to do now" section and no to-do list on the Dashboard (removed Nov 29 at arthur's request). Open work is found through the sidebar badge, the Key dates cards and the Claim package blockers.

1. **Your claim** (white panel, full width, same style as the Lost income panel)
   - Headline: "$16,000 of $38,684.50 claimed". Paid amount in Figure XL, "of $38,684.50 claimed" in Subheading, secondary, baseline aligned.
   - Progress bar: 24px tall, full panel width, Mist track, Deep blue fill for the paid share (16,000 / 38,684.50 = 41.4%). Square ends, no border.
   - Under the bar, a row laid out space-between: "Paid" over $16,000.00 on the left, "Still to come" over $22,684.50 right-aligned. Label in Caption, secondary; value in Body.
   - A subtle rule, then a second row with exactly the same styles and layout: "Lost income" over $36,172.00 on the left, "Costs" over $2,512.50 right-aligned. No other captions.
   - No deadline line here. The proof of loss deadline appears only on Key dates.
2. **Lost income** (white card): the shared chart and short legend. Same component as the Lost income screen.
3. **Key dates** (white panel, interactive)
   - Timeline with columns Nov 1, Nov 15, Dec 1 and a 1.5px Deep blue Today line with a Deep blue "Today" caption. Scrolls sideways under 720px.
   - Rows, in order: Incident (square at Nov 2), Closed (bar Nov 3 to Nov 23, "21 days"), Payments (squares at Nov 20 and Nov 27, "2 advances"), Insurer answer (square at Dec 1), Proof of loss (square at Dec 23).
   - Colour by time: markers before today are grey (`--text-secondary`), markers after today are Deep blue. The Closed bar is in the past, so it is grey.
   - Hover a row: the whole row gets a Mist band. Cursor is a pointer.
   - Click a row (or Enter or Space when focused): a small square card opens anchored at the marker. White, subtle border, light shadow like the chart tooltip, 12px 14px padding, about 240px wide. Contents: dates as a caption, one line of meaning, one Deep blue text link. Only one card open at a time. Closes on outside click or Escape (focus returns to the row).

   | Row | Caption | Meaning (suggested copy) | Link | Goes to |
   |---|---|---|---|---|
   | Incident | Nov 2, 2026 | A pipe burst in the back room. | View claim details | Claim details |
   | Closed | Nov 3 to Nov 23, 21 days | The days you lost sales for. | See lost income | Lost income |
   | Payments | Nov 20 and Nov 27 | Coastal Mutual paid $16,000.00 in 2 advances. | See payments | Payments |
   | Insurer answer | Due Dec 1 | Jordan is waiting on your October bank statement. | Open request | Insurer requests |
   | Proof of loss | Due Dec 23 | Your full claim has to reach Coastal Mutual by this date. | Open claim package | Claim package |

| Element | Goes to |
|---|---|
| Chart | Hover tooltip only |
| Key dates row | Opens its card; the card link goes to the screen in the Key dates table above |

**11. Costs and receipts** `/costs` (sidebar active: Costs and receipts)
- Header "Costs and receipts". Two columns (624 and 440 parts, 32 gap), stacked under 1180px.
- Left: tabs "To review 3" and "All receipts 4", table Date, Description, Amount. Unread receipt shows "receipt-0412, total not read" and "Add total". Under the table: "Costs so far" and the total.
- When opened from Claim package, a notice sits above the tabs: "You opened this from your claim package." with link "Back to claim package". Notices are white panels like any card, no tint.
- Right: detail panel for the selected row. Caption "Receipt 1 of 3 to review" (or "Confirmed receipt"), Heading description, amount (Figure with cents). Rows Date, Category, Receipt (file link). "Suggested match" (or "Policy match") with pill "Not confirmed yet" (info) or "Confirmed" (ok), the policy section, and one line of why. Bottom: primary "Confirm match" full width and caption "Next up: …" or "This is the last one to review." For the unread receipt: a "Total on receipt-0412" field plus Save, and the caption "Add the total first, then confirm the match."
- Empty To review tab: panel "All receipts confirmed", "Every cost is matched to your policy and ready for the claim package.", primary "Open claim package" (or "Back to claim package").

| Element | Goes to |
|---|---|
| Tabs, table row | Switch list, select row |
| Confirm match | Marks confirmed, selects next to review, badge count drops |
| Receipt file link | Opens the receipt file in a viewer |
| Back to claim package, Open claim package | Claim package |

**12. Lost income** `/lost-income` (sidebar active: Lost income)
- Header "Lost income", action "Download worksheet" (secondary).
- Card: "Lost while you were closed", $36,172.00 (Figure XL), "The blue area is what you would normally have sold while closed, minus what you did sell.", the chart, the long legend.
- Card "Costs while you were closed, 1 of 4": one question at a time in Heading style, optional amount line, paired secondary buttons "Kept paying" and "Stopped" (160 each). Answers so far as a caption ("Ingredients and card fees: stopped"). After 4: "All 4 answered", the summary, link "Change answers" (restarts).

| Element | Goes to |
|---|---|
| Download worksheet | Downloads the lost income worksheet (daily usual, actual, missed) |
| Kept paying, Stopped | Records answer, next question |
| Change answers | Restarts the questions |

**13. Payments** `/payments` (sidebar active: Payments)
- Header "Payments" with count 2, action "Export" (secondary).
- Card: "Estimated remaining on your claim", $22,684.50 (Figure XL), "Your claim of $38,684.50 minus $16,000.00 already paid, before the $1,000 deductible. This becomes an approved amount once Coastal Mutual decides." A panel with "Paid $16,000.00" and "Remaining $22,684.50", and a 16px track split Deep blue (paid) and Mist with Deep blue border (remaining). Primary "Add a payment".
- Table: Date, From, What it was for, Amount.

| Element | Goes to |
|---|---|
| Add a payment | Add a payment sheet over Payments |
| Export | Downloads payments as CSV |

**14. Add a payment** (side sheet over Payments or Tracking)
- Title "Add a payment", caption "Anything your insurer paid you for this claim". Fields: Date paid, Amount (money), What it was for (optional select). Upload area "Add the cheque or deposit slip", caption "Optional, but it helps if anything is disputed". Preview panel "Estimated remaining after this payment" that updates as the amount is typed (no animation). Footer Cancel, Add payment.

| Element | Goes to |
|---|---|
| Cancel, close icon, glass, Escape | Back to the screen it opened from |
| Add payment | Saves, closes, toast "Added $12,500.00 from Coastal Mutual". Paid, still to come, the Dashboard progress bar and the timeline update |

**15. Insurer requests** `/requests` (sidebar active: Dashboard, since it is reached from Dashboard and Claim package)
- Header "Insurer requests" with count 2. Line "1 of 2 answered. The open one is due Dec 1." (after sending: "Both answered.")
- Open request panel: question (Subheading), caption "Asked by Jordan Patel on Nov 26. Shows your normal weekly sales before the loss.", pill "Waiting on you". Textarea "Your answer", attached file rows with Attached pill, buttons "Attach a file" (secondary) and "Send answer" (primary) right aligned.
- "Answered" section: each answered request with an Answered pill and the answer in a block with a 2px control-colour left rule, caption "Sent Nov 27".

| Element | Goes to |
|---|---|
| Attach a file | File picker, adds a file row |
| Send answer | Sends to the adjuster, moves to Answered, toast "Your answer went to Jordan Patel", removes the Claim package to-do |

**16. Claim details** `/details` (sidebar active: Claim details). Matches the Figma Current flow frame.
- Header "Claim details". No header action. There is no "Walk through setup again" (removed at arthur's request): every change happens in place through the edit side sheet, never by re-running setup.
- Facts panel: full width, matching the section grid below it, with the three facts in equal columns (one column under 600px). Claim number "CM-2026-118473" with link "Copy", Your adjuster "Jordan Patel, Coastal Mutual" with link "Copy email", Closed "Nov 3 to Nov 23, 21 days".
- Four section cards in a 2 by 2 grid (one column under 860px): Your business, Insurer and policy, Your adjuster, What happened. Each card is one row: Subheading title on the left, an Edit link on the right. The values live in the edit sheet, not on the card.
- **Edit** opens a side sheet on the glass backdrop titled with the section name, one input per row prefilled, footer Cancel and Save (160 each). Fields:
  - Your business: Business name, Usual opening hours, Business address, Your name, Phone
  - Insurer and policy: Insurer, Policy number, Interruption limit, Deductible
  - Your adjuster: Name, Email
  - What happened: Cause, Date of loss, Closed

| Element | Goes to |
|---|---|
| Copy, Copy email | Copies to clipboard, toast "Copied CM-2026-118473" |
| Edit (any section) | Edit side sheet for that section |
| Sheet Save | Saves, closes, updates the card in place, toast "Saved". Changes flow to every screen that shows the value |
| Sheet Cancel, close icon, glass, Escape | Closes without saving |

**17. Claim package** `/package` (sidebar active: Claim package)
- Header "Claim package", action "Download draft PDF" (secondary).
- If anything is open: Heading "2 things to fix before sending" and a to-do list with the same items as the Dashboard (all numbers Deep blue, all buttons primary).
- "In the package": a 2 by 2 grid of boxes. Each box: icon, Subheading title, pill, figure (Figure with cents), one line, a Deep blue link.
  - Costs and receipts, pill "3 to review" or "Ready", $2,512.50, "4 receipts, 3 still to review.", link "Review 3 receipts" (or "View receipts")
  - Lost income, Ready, $36,172.00, "21 days closed, Nov 3 to 23.", link "Review lost income"
  - Payments received, Ready, $16,000.00, "2 advances, not taken off the total.", link "Review payments"
  - Business and policy, Ready, $50,000, "Interruption limit, $1,000 deductible.", link "Edit policy details"
- Final block, solid Deep blue, white text, two columns. Left: "Total being claimed", $38,684.50, rows Costs and receipts, Lost income. Right: Heading "Sends to Coastal Mutual", rows Adjuster, Claim number, Policy, Includes ("6 sections, 4 receipts"). Then either "Everything is ready to send." with an inverted button "Review and send", or "You can send once the 2 fixes are done." with no button.

| Element | Goes to |
|---|---|
| Download draft PDF | Downloads the package PDF |
| Open request | Insurer requests |
| Review receipts, Review 3 receipts, View receipts | Costs and receipts, To review tab, with the "Back to claim package" notice |
| Review lost income | Lost income |
| Review payments | Payments |
| Edit policy details | Claim details |
| Review and send | Confirm send dialog |

### Send and track

**18. Confirm send** (dialog over Claim package)
- Title "Send your claim", caption "Coastal Mutual usually confirms receipt by email. If nothing arrives, we remind you to follow up on Dec 13."
- Rows: To "Jordan Patel, Coastal Mutual", Claim "CM-2026-118473, policy CMB-4471902", Total claim "$38,684.50". Link "Preview the package". Checkbox "I confirm these details are true". If Send is pressed without it: error "Tick the box to confirm before you send."
- Footer Cancel, Send claim (160 each).

| Element | Goes to |
|---|---|
| Cancel, glass, Escape, Preview the package | Claim package |
| Send claim (box ticked) | Claim sent |

**19. Claim sent** `/sent` (sidebar active: Dashboard)
- Header "Claim sent". Card split: left text, right a 360px Mist panel with the ring artwork. Title "Sent to Coastal Mutual", "Jordan Patel gets your claim package by email today, Nov 29. We tell you when they confirm they received it. If nothing arrives, we remind you to follow up on Dec 13." Primary "See where your claim is", link "Download".

| Element | Goes to |
|---|---|
| See where your claim is | Tracking |
| Download | Downloads the sent package PDF |

**20. Tracking** `/tracking` (sidebar active: Claim package; after sending, the Claim package nav row opens Tracking)
- Header "Where your claim is", action "Download".
- Card: "Now", Heading "Waiting for Coastal Mutual to confirm they have your claim", "Sent Nov 29 to Jordan Patel. If you hear nothing by Dec 13, we’ll remind you to follow up." Five-stage progress: Sent (Deep blue bar), Received (Mist bar), Under review, Decision, Paid (grey bars, secondary labels).
- "Add to your claim" list: "A late receipt or statement", "Sent to Jordan as a follow-up.", button "Add document". "A payment from Coastal Mutual", "Keeps what is still owed accurate.", button "Record payment". Both secondary, 184.

| Element | Goes to |
|---|---|
| Download | Downloads the sent package PDF |
| Add document | File picker, sends as follow-up, toast "Sent to Jordan as a follow-up" |
| Record payment | Add a payment sheet over Tracking |

### Sidebar and global

| Element | Goes to |
|---|---|
| Business menu button | Opens the business menu |
| Sign out | Sign in |
| Dashboard | Dashboard |
| Costs and receipts | Costs and receipts |
| Lost income | Lost income |
| Payments | Payments |
| Claim package | Claim package, or Tracking once sent |
| Claim details | Claim details |
| Logo | Not a link inside the workspace |

---

## Demo data: Ruben's Store

Full data in `demo-data.json`. Every figure on every screen must derive from it.

| Item | Value |
|---|---|
| Business | Ruben’s Store, grocery store, 1180 Commercial Drive, Vancouver, 604 555 0188, open 7 am to 5 pm, 7 days |
| Owner | Ruben Chen, ruben@rubensstore.com, greeting "Good morning, Ruben" |
| Insurer | Coastal Mutual Insurance |
| Policy | CMB-4471902, $1,000 deductible, $50,000 business interruption limit, $250,000 property damage limit |
| Claim | CM-2026-118473, adjuster Jordan Patel, jordan.patel@coastalmutual.example |
| Incident | Water, burst pipe, loss Nov 2, 2026 |
| Closed | Nov 3 to Nov 23, 2026, 21 days |
| Proof of loss due | Dec 23, 2026 (24 days left on Nov 29) |
| Today in the demo | Nov 29, 2026 |
| Receipts | Plumber $1,240.00 (confirmed), drying rental $860.00, dairy restock $412.50, receipt-0412 total unread |
| Costs | $2,512.50, 4 receipts, 3 to review |
| **Lost income** | **$36,172.00** |
| Total claimed | $38,684.50 (costs plus lost income) |
| Paid | $16,000.00: $10,000 advance Nov 20, $6,000 second advance Nov 27 |
| Estimated remaining | $22,684.50, before the $1,000 deductible |
| Insurer requests | 2. October bank statement, due Dec 1, open. Opening hours, answered Nov 27 |
| Follow-up reminder | Dec 13 |

Formulas:

```
costs              = sum(receipts.amount ?? 0)
lostIncome         = sum(day.usual - day.actual for days with usual)   // 36,172.00
totalClaimed       = costs + lostIncome
paid               = sum(payments.amount)
estimatedRemaining = totalClaimed - paid        // deductible shown as a note, not subtracted
receiptsToReview   = count(receipts where !confirmed)
```

---

## Accessibility

- Focus ring on every interactive element: 2px `#146381`, 2px offset.
- Table rows, options and checkboxes are keyboard reachable; Enter and Space activate.
- Escape closes the business menu, sheets and dialogs. Focus moves into a sheet on open (first field) and back to the trigger on close.
- Sheets and dialogs use `role="dialog"` with an accessible name.
- Body text on canvas and white meets 4.5:1. Secondary `#56564f` is the lightest text colour allowed.

---

## Open items

These are still settling. Build the version written above and keep the parts easy to change.

1. **Business menu.** Settled: a quiet menu with one item, Sign out, which goes to Sign in (the email-link form). The Figma Current flow may still show older styling.
2. **Claim details.** Settled: no "Walk through setup again", full-width facts box, section cards with Edit, editing in a side sheet. The prototype shows the section values inside each card; the Figma frame shows title and Edit only. Build the Figma version; the values live in the sheet.
3. **Chart data.** The prototype's chart shape sums to about $40k of missed sales. `demo-data.json` rescales the gap so it sums to exactly $36,172.00. Use the JSON.
4. **Status colours** are pending brand owner approval.
