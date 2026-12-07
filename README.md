# SlabCheck

SlabCheck is a local-first GST invoice checker. Enter checkout lines with pre-tax unit prices, quantities, HSN codes, and GST rates; add an optional fixed or percentage coupon with a cap; then compare the computed figures with the invoice. The result includes tax for each line and for each HSN/rate slab.

SlabCheck does not look up legal GST rates or validate HSN codes. Use rates and discount rules from the checkout being audited. It does not save, upload, or transmit invoice data.

## Run locally

Requirements: Node.js 18 or later. No dependency installation is needed.

```sh
cd gst-invoice-checker
npm start
```

Open `http://127.0.0.1:4173`. Set `PORT` to use another local port. Stop the server with Ctrl+C.

Run the tests with:

```sh
node --test
```

## Calculation rules

- Prices are pre-tax, and each unit price is rounded to paise before multiplying by quantity.
- The coupon is applied to the pre-tax subtotal, capped by its optional maximum and by the subtotal.
- The discount is allocated proportionally across invoice lines; remainder paise go to the largest fractional shares, with line order breaking ties.
- GST is calculated and rounded to paise per line, then grouped by HSN code and entered rate.
- Printed summary figures and slab GST can be compared within ₹0.01.

These choices are configurable only by changing code today. Different checkout systems can allocate discounts or round tax differently; verify that the rules match the source invoice.

## Project map

- `public/` — browser interface and styling.
- `src/calculator.js` — reusable calculation and invoice comparison functions.
- `server.mjs` — dependency-free local HTTP server.
- `test/` — unit and HTTP tests using Node's built-in test runner.
- `docs/plan.md` — problem statement, decisions, milestones, and risks.
- `docs/evidence-pack.md` — challenge-stage evidence and capabilities used.
- `AGENTS.md` — contributor and agent instructions.

## Privacy and safety

The server binds to `127.0.0.1` by default and serves static assets with GET/HEAD only. The app has no database, account, external API, analytics, or network upload. Do not enter real customer information into a shared screen or publish invoice examples containing personal data.

## License

MIT. See [LICENSE](LICENSE).
