# Intuition PRD: claims MVP

Product requirements for the first shippable version of Intuition. Read this alongside `DESIGN.md`, which holds the visual spec, every screen and the link map. Where they overlap, this file says what the product must do and `DESIGN.md` says how it looks.

Last updated Nov 29, 2026.

## Problem

When a pipe bursts or a fire hits, a small business owner has to rebuild and fight paperwork at the same time. A business interruption claim means finding the policy, gathering receipts, proving the sales that were lost, answering the adjuster and meeting a proof of loss deadline. That takes about 20 hours, and it is done by someone who is already running a closed business.

The result: claims go in late, incomplete or under-valued, and owners leave money on the table or give up.

Research (Research small business claims MVP thread, Nov 29) ranked claims first among insurance admin tasks on pain, frequency and willingness to pay (score 50, next task 18). Estimated value per claim is about C$4,700 against a C$249 price.

## Product promise

Get your business claim filed, tracked and paid. About 20 hours of claim paperwork becomes about 2. You own your data, and Intuition works for you, not the insurer.

## Target user

- Owner-operators of restaurants, cafes, grocery and small retail with 1 to 20 staff. The demo is Ruben's Store, a grocery store in Vancouver.
- Busy, not insurance experts, often on a phone or a shared laptop in the back office.
- Has a commercial policy with business interruption cover and has just had a loss that closed or slowed the business.
- Secondary: the broker who helps them, who may refer them or receive a copy of the package. No broker features in this MVP.

## Goals

1. An owner can go from sign-up to a complete, insurer-ready claim package in about 2 hours of their own time.
2. The lost income figure is calculated from their own sales data and explained in plain language they can defend.
3. Every cost is matched to a policy section, and the owner confirms each match.
4. The owner always knows the total claimed, what has been paid, what is still to come, and the next thing to do.
5. Nothing is sent to the insurer without the owner's explicit confirmation.

## Non-goals (out of scope for the MVP)

- Negotiating with the insurer or giving coverage advice. That needs an adjuster licence in some provinces (Ontario, Quebec). Intuition stays a documentation and tracking tool.
- Quotes, renewals, certificates of insurance, policy comparison.
- Broker portal, multi-user accounts, roles and permissions.
- Several businesses per account. The business menu holds Sign out only.
- Direct integrations with insurers. The package goes by email to the adjuster.
- Live point-of-sale integrations. Sales come in as an exported CSV.
- A product tour or a welcome screen. The marketing site links straight to Create account.
- Damaged stock and equipment inventory. Research flagged it as needed to fully hold the 20 hours to 2 claim; it is the first item for the next release.

## User flows

1. **Start.** Create account (name, email) or Sign in (email). Passwordless: we email a magic link. The link lands the owner in setup, or on the Dashboard if setup is done.
2. **Setup, 7 steps.** Business, Policy, What happened, Receipts, Sales, Payments, Review. Saves as you go. Any step can be skipped and finished later from the workspace. Review shows the claim so far, with an Edit link on each section, then opens the workspace.
3. **Work the claim.** Dashboard shows progress, lost income and key dates; Claim package lists what still blocks sending. The owner answers insurer requests, confirms receipt matches, finishes the costs questions on Lost income, and records payments.
4. **Send.** Claim package shows what is in it and what still blocks sending. When nothing blocks, Review and send opens a confirmation. The owner ticks "I confirm these details are true" and sends.
5. **Track.** After sending, Tracking shows the stage (Sent, Received, Under review, Decision, Paid), and lets the owner add late documents and record new payments.

## Functional requirements

Priority: P0 is needed to ship, P1 can follow shortly.

### Accounts and sessions
| ID | Requirement | P |
|---|---|---|
| A1 | Passwordless sign-up and sign-in by magic link. Links expire after a set time and are single use | P0 |
| A2 | Resend link and change email from Check your email | P0 |
| A3 | Sign out from the business menu returns to Sign in | P0 |
| A4 | One business and one claim per account | P0 |

### Setup
| ID | Requirement | P |
|---|---|---|
| S1 | Progress saves on every change; owner can leave and resume at the same step | P0 |
| S2 | Policy upload (PDF or photos). Extract insurer, policy number, deductible, business interruption limit, property damage limit and proof of loss due date, each with its source page. Every field editable | P0 |
| S3 | Manual policy entry when extraction fails or the owner skips upload | P0 |
| S4 | Claim number and adjuster name are optional; may be added later | P0 |
| S5 | What happened: cause, date of loss, description, closed yes or no, closed and reopened dates, still closed, optional photos | P0 |
| S6 | Receipts upload (PDF, photos, screenshots up to 20 MB each). Read date, description, amount and category; suggest a policy section with a one-line reason. If the total can't be read, ask for it inline | P0 |
| S7 | Sales CSV import from the point of sale. Show days imported and the date range | P0 |
| S8 | Payments already received: yes or not yet, add and remove rows | P0 |
| S9 | Review: the total claimed so far and one row per section with Edit, which returns to Review after saving | P0 |

### Lost income
| ID | Requirement | P |
|---|---|---|
| L1 | Usual sales per closed day = same day last year times (1 + year over year growth). Growth is measured from the imported data (7.8% in the demo) | P0 |
| L2 | Lost income = sum of (usual minus actual) for every day from closure until sales recover. Show it to the cent and use the same number everywhere | P0 |
| L3 | The lost income chart is one component used on Dashboard and Lost income, specified in `DESIGN.md` | P0 |
| L4 | Costs while closed: four yes or no questions (ingredients, card fees, rent, staff wages), one at a time, answers editable | P0 |
| L5 | Download worksheet: daily usual, actual and missed, as CSV or PDF | P1 |

### Costs and receipts
| ID | Requirement | P |
|---|---|---|
| C1 | List with To review and All tabs; detail panel per receipt | P0 |
| C2 | Owner must confirm each policy match. Unconfirmed receipts block sending | P0 |
| C3 | Open the original receipt file | P0 |
| C4 | Receipts to review count shows as a badge in the sidebar | P0 |

### Payments
| ID | Requirement | P |
|---|---|---|
| P1 | Add a payment (date, amount, what it was for, optional proof) from Payments or Tracking. Preview the remaining amount as the owner types | P0 |
| P2 | Estimated remaining = total claimed minus paid. Show the deductible as a note, never subtract it silently | P0 |
| P3 | Export payments | P1 |

### Insurer requests
| ID | Requirement | P |
|---|---|---|
| R1 | List open and answered requests with who asked, when, why and when it's due | P0 |
| R2 | Answer with text and attachments; sending emails the adjuster and moves the request to Answered | P0 |
| R3 | Open requests block sending the package | P0 |
| R4 | How requests arrive (forwarded email, manual entry) | P1, decide before build |

### Dashboard
| ID | Requirement | P |
|---|---|---|
| D1 | Your claim: paid of total claimed with a progress bar, still to come, and lost income and costs as the parts | P0 |
| D2 | Lost income chart | P0 |
| D3 | Key dates: interactive timeline with incident, closure, payments, insurer answer and proof of loss; each opens a card that links to the related screen | P0 |

### Claim details
| ID | Requirement | P |
|---|---|---|
| CD1 | Key facts (claim number, adjuster, closed dates) with copy actions | P0 |
| CD2 | Four sections, each edited in a side panel. Edits update every screen. No re-running setup to edit | P0 |

### Claim package and sending
| ID | Requirement | P |
|---|---|---|
| K1 | Show blockers ("things to fix before sending") with direct links | P0 |
| K2 | Show the four parts (costs, lost income, payments, business and policy) with ready or to review status | P0 |
| K3 | Download a draft PDF at any time | P0 |
| K4 | Send only when there are no blockers, after the owner ticks the confirmation. Send emails the package PDF to the adjuster and records the time | P0 |
| K5 | The sent package is immutable. Later additions go as follow-ups | P0 |

### Tracking
| ID | Requirement | P |
|---|---|---|
| T1 | Five stages: Sent, Received, Under review, Decision, Paid. The owner can update the stage | P0 |
| T2 | Remind the owner to follow up 14 days after sending if receipt isn't confirmed | P0 |
| T3 | Add a document as a follow-up to the adjuster | P0 |
| T4 | Record a payment | P0 |

### Notifications
| ID | Requirement | P |
|---|---|---|
| N1 | Email reminders: insurer answer due, proof of loss due (14, 7 and 2 days before), follow-up after sending | P1 |

## Data and trust

- The owner owns their data: export everything (package PDF, worksheet, receipts, payments) at any time, and delete the account.
- Files are encrypted at rest. Only the owner can see the claim.
- Every figure traces to a source: a policy page, a receipt file, a sales row.
- No copy says or implies that Intuition represents the owner against the insurer.

## Success metrics

| Metric | Target for the first 50 claims |
|---|---|
| Owner time from sign-up to sent package (self-reported plus active session time) | Median 2 hours or less |
| Setup completion (reach Review) | 70% of sign-ups |
| Packages sent before the proof of loss deadline | 95% |
| Receipts with a confirmed policy match at send | 100% (enforced) |
| Insurer follow-up questions per claim | Fewer than the owner's previous claim, or 2 or fewer |
| Owner says the lost income explanation was easy to defend | 80% agree |

## Open questions

1. How insurer requests get into Intuition (forwarding address, manual entry, or both).
2. Status colours (ok, warning, info) need brand owner sign-off.
3. Damaged stock and equipment inventory: first release after the MVP, or part of it.
4. Pricing shown in product (C$249 per claim in research) and when the owner pays.
