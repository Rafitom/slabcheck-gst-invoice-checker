# Repository Guidelines

## Project Structure

This is a standalone, local-first GST invoice checker. `public/` holds the browser UI and styles, `src/calculator.js` contains the reusable calculation and comparison logic, `server.mjs` serves the app with Node's built-in HTTP module, and `test/` contains `node:test` coverage. `docs/` records the plan and challenge evidence. The app does not read or write customer data.

## Development Commands

- `node --version` — check that Node.js 18 or later is available.
- `npm start` — serve the app on `http://127.0.0.1:4173` (override with `PORT`).
- `node --test` — run the built-in test suite; no package installation is required.

There is no build or lint step. Keep the app dependency-free.

## Code Style

Use modern JavaScript ES modules, two-space indentation, single quotes, and semicolons. Use `camelCase` for functions and variables, and descriptive lowercase filenames. Keep calculations in `src/`; keep DOM rendering and form behavior in `public/app.js`.

## Testing

Tests use Node's built-in `node:test` and `node:assert/strict`. Name files `*.test.js`. Cover per-line tax rounding, mixed GST rates, fixed and percentage coupons, discount caps, invalid inputs, and invoice comparisons. A test must not depend on network access, current time, or external records.

## Changes and Reviews

Use short imperative commit subjects, such as `Fix coupon cap allocation`. Pull requests should state the behavior changed, summarize test results, and include a browser screenshot for UI changes. Keep sample figures synthetic and never add real invoices, customer records, credentials, or secrets.

## Calculation Contract

Prices are pre-tax unit prices. Apply a capped coupon to the pre-tax subtotal before GST, allocate the discount proportionally across lines (largest fractional shares receive remainder paise), round monetary amounts to paise, and calculate tax using each line's entered rate. The rates are user-entered inputs; this tool does not determine legal tax treatment.
