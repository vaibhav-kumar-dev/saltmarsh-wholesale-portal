# Saltmarsh Wholesale: B2B ordering portal for café groups (demo)

**Live demo:** https://vaibhav-kumar-dev.github.io/saltmarsh-wholesale-portal/
**Demo video:** [screenshots/saltmarsh-demo.mp4](screenshots/saltmarsh-demo.mp4) (75 s, captions, no sound)

![Saltmarsh Wholesale on desktop and phone](screenshots/cover.jpg)

A working demo of a B2B ordering portal for a coffee and café supplies wholesaler. A café group with
three locations orders at its own account prices, inside its credit limit, with an approval step for
big orders. The wholesaler's sales desk runs the warehouse queue, credit and stock.

The whole database is **SQLite running in the browser** (sql.js, WebAssembly). Every read and write
goes through real SQL, and a SQL panel shows each statement as it runs. You can also run your own
read-only `SELECT` against the live data. All businesses, people and prices are made up.

## Three roles

**Location manager** (Harbour Street)
- Catalog with list price, the account's tier price and the 10+ case price, stock status per item
- Repeat the standing order or the last order in one click
- Quick order pad: type `SKU qty` lines, like filling in a paper order form
- Order sheet with savings, free delivery threshold and the next delivery slot (Tue and Fri, 14:00 cut-off)
- Checkout: PO number, delivery slot, pay on account (Net 30) or by card, live credit check

**Owner** (all three locations)
- Approve or send back manager orders over the account's approval limit
- Invoices with aging buckets (not due, 1 to 30, 31 to 60, 60+ days late), pay an invoice, download a CSV statement
- Spend reports: monthly spend, spend by location, top products and money saved against list

**Sales desk** (wholesaler staff)
- Warehouse board: with the customer, to pick, being picked, on the van
- Loading the van creates the invoice on the customer's payment terms
- Every account's credit use and overdue balance, and low stock you can book in

## Business rules

| Rule | How it works in the demo |
|---|---|
| Account tiers | Standard, Silver 4% off, Gold 8% off list |
| Case price | A further 5% off at 10 or more of the same item |
| Credit limit | Open invoices plus orders not yet invoiced, checked at checkout. Card payment skips it. |
| Approvals | Manager orders above the account's limit (here €750) wait for the owner |
| Deliveries | Tuesdays and Fridays, ordering closes 14:00 the day before |
| Invoicing | Created when the van leaves, due on the account's terms, aged in 30-day buckets |

## Data model

```
tiers ── accounts ── locations
            │   └── users
            ├── orders ── order_lines ── products
            ├── invoices (one per shipped order)
            └── standing_orders ── standing_lines
```

The full schema and seed data are in [src/lib/seed.js](src/lib/seed.js). Six months of order history
are generated on first load, so the reports have something to show.

## Stack

- **Svelte 5** with runes (`$state`, `$derived`) for all state
- **sql.js**: SQLite compiled to WebAssembly, saved to `localStorage` after each transaction
- **Chart.js** for the spend charts
- **Vite** build into `docs/` for GitHub Pages
- Fonts: Barlow and Barlow Condensed, self-hosted (SIL Open Font License)

```
src/
  App.svelte              header, role switch, account strip, routing
  lib/db.svelte.js        database start-up, query/run helpers, transactions, SQL log
  lib/store.svelte.js     app state, cart, every read and write the portal does
  lib/seed.js             schema and sample data
  lib/util.js             pricing, dates, delivery slots
  components/             CreditMeter, Qty, BarChart, SqlPanel
  views/                  Order, Checkout, Done, Orders, OrderDetail, Invoices, Reports, Desk, About
```

## Screenshots

| Checkout with credit check | Sales desk |
|---|---|
| ![Checkout](screenshots/checkout-desktop.png) | ![Sales desk](screenshots/sales-desk.png) |
| **Spend reports** | **SQL panel** |
| ![Reports](screenshots/reports.png) | ![SQL panel](screenshots/sql-panel.png) |

## Run it locally

```bash
npm install
npm run dev      # local dev server
npm run build    # production build into docs/
```

Use **Reset demo data** in the footer to start again.

## For a production version

The same schema runs on Postgres behind an API (Laravel, Node or Supabase), with real logins per
account and location, card payments through Stripe, and invoices synced to Xero or QuickBooks.

## License

Code: MIT. Fonts: SIL Open Font License 1.1.

Built by Vaibhav Kumar.
