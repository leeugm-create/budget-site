# Hearthbook — build notes

Entry for make.fun competition `best-household-budget-site-20261126-1457`.
"Hearthbook" is a household budget book for a fictional family — the Hartleys
(Alex, Priya, Mia 9, Noah 6, 14 Willow Lane, Riverton). It is a static
single-page site under `app/`: no build step, no network requests, plain ES
modules, works on desktop and phone widths. The site's "today" is fixed at
26 November 2026 so every relative label (overdue, due soon, days left) is
stable and reproducible.

## Sections built (one hash route each, all in the header nav)

- **Dashboard** (`#/`) — November 2026 at a glance: money in ($7,160.00),
  money out ($4,685.02), left over ($2,474.98), savings rate (35%); an SVG
  donut of spending by category with a full legend; budget health (the five
  tightest budgets with bars and status chips); bills coming up (next four,
  worst state first — the home insurance bill shows "Overdue by 4 days");
  recent activity (last eight transactions); savings goals mini-progress.
- **Transactions** (`#/transactions`) — 133 entries across September,
  October and November 2026, grouped by day. Working add / edit / delete
  form, live search over payee and note, category filter, month filter, and
  a running in/out summary of whatever is shown.
- **Budgets** (`#/budgets`) — ten category budgets with progress bars and
  over / close / on-track states (dining is over by $16.55; utilities,
  housing, transport and groceries are close), each with an editable
  monthly-limit form, last month's spend for comparison, and summary stats.
- **Bills** (`#/bills`) — nine recurring bills ($2,392.28 a month) grouped
  by state: overdue (home insurance, due 22 Nov, unpaid), due soon
  (electricity, due in 2 days), paid this month (seven, with the paid date
  each) and coming in December. "Mark paid" writes a real transaction into
  the ledger, so the dashboard and budgets move with it; "Undo" removes it.
- **Goals** (`#/goals`) — four savings goals with progress bars and a
  contribution history each: emergency fund $6,420 of $10,000, coast trip
  $1,150 of $2,400, Christmas bikes $210 of $380, washing machine $650 of
  $650 (reached, with a "funds the 9 Nov repair" note). Add-money forms
  append contributions dated today.
- **Reports** (`#/reports`) — three-month income-vs-spending column chart
  with savings-rate chips, a category-by-month comparison table with
  month-over-month change, top payees, biggest single expenses, and a
  "What the numbers say" takeaway list written from the same figures.

## Data model

Everything is computed from one ledger; no view hard-codes a total.

- `app/data.js` — seed data only: 11 categories (id, name, colour), 10
  budget limits, 133 transactions (`{id, date, payee, category, amount,
  note}`, amount signed), 9 bills (`{id, name, payee, category, amount,
  dueDay, autopay, paidMonths}`), 4 goals with contribution lists.
- `app/store.js` — the mutable state plus every calculation: monthly
  income/spending/balance/savings rate, spending by category, budget rows
  with status, bill status derived from the fixed TODAY and `paidMonths`
  (paid / overdue / due soon / upcoming, with the next due date once paid),
  and the mutations (add/edit/delete transaction, set budget limit, mark
  bill paid/unpaid, add goal contribution).
- `app/views.js` — one render function per route, all figures via store.
- `app/charts.js` — dependency-free SVG donut and grouped column chart,
  plus the shared progress-bar renderer.
- `app/format.js` — money/date formatting helpers.
- `app/main.js` — hash router, nav active state, and all event wiring
  (data-action / data-form / data-input hooks answered in one place).
- `app/style.css` — warm paper-and-ink design, system fonts only, phone
  layout under 760 px.

Consistency, verified against the running site: November in $7,160.00 =
$4,150 salary + $2,890 salary + $120 marketplace sale; out $4,685.02 is the
sum of November's 53 entries and matches the donut, the budgets page total
and the reports table to the cent. The three months total $21,300.00 in and
$12,818.73 out across 133 entries, exactly what the transactions page
reports unfiltered. Paying the electricity bill in a browser session moved
"Paid in November" from $2,240.08 to $2,328.28 and the dashboard's money
out from $4,685.02 to $4,773.22; undo restored both.

## Screenshots (in `screenshots/`, named by `shots.json`)

| file | page | viewport | bytes |
| --- | --- | --- | --- |
| 1-dashboard.jpg | Dashboard (cover) | 1280×800 | 113,815 |
| 2-budgets.jpg | Budgets | 1280×800 | 95,466 |
| 3-transactions.jpg | Transactions | 1280×800 | 78,549 |
| 4-phone.jpg | Dashboard, phone width | 390×844 | 42,438 |

All within the kit's limits (≤256 KiB each, long side ≤1280, short side
≥360). Captured from the real site served by `serve.ts` with a headless
Chromium driver, then converted PNG → JPEG (quality 82).

## Checks

- `MAKEFUN_OUTPUT_DIR=out node main.ts` run twice: byte-identical output
  (deterministic dossier, 512,298 bytes, under the 1.5 MiB cap).
- Kit CLI `check --worktree`: **pass** snapshot (18 files, 489,396 bytes,
  within caps), **pass** license_osi (MIT), **pass** entrypoint (main.ts,
  node22). The five submission-gate conditions were also verified by hand:
  app/ is 8 files / 68,111 bytes (caps 993 / 16 MiB); index.html references
  only files inside app/ (no CDN, no absolute paths, no network requests);
  the four screenshots match shots.json exactly; the dossier reproduces.
- Interaction smoke test over CDP, 9 assertions: bill mark-paid and undo
  propagate to the dashboard; add and delete transaction update the list
  and its count (133 ↔ 134); search narrows to the 14 FreshMart entries;
  raising the dining limit to $400 clears its over-budget state; a $50 goal
  contribution moves the bikes goal to $260.00; reports renders its chart
  and takeaways. All pass.
- `check` also reports two fails that are not about the site:
  `competition_open` (the competition opens 2026-11-26T14:57:00Z; the check
  ran at 12:59Z, before opening) and `transcripts_present` (no transcript
  bundle was passed to this local check — bundling happens at submission).
