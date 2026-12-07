# Project Plan

## Problem

Small businesses and developers need a quick way to spot when a printed invoice's subtotal, coupon discount, GST, or payable amount differs from the checkout calculation. Mixed HSN slabs and coupon caps make manual checks error-prone.

## Intended user and scope

The first version is for a shop operator or tester who already knows the pre-tax line prices, quantities, HSN codes, GST rates, coupon rule, and printed invoice figures. It computes an expected invoice and highlights mismatches. Rates are entered by the user; the tool is not a tax calculator or filing product.

## Success criteria

1. A user can enter multiple lines with different HSN codes and rates.
2. Fixed or percentage discounts are applied before GST and respect an optional cap.
3. The result shows per-line taxable amount and GST, grouped by HSN and rate, plus subtotal, discount, GST, and total.
4. Entered printed figures are compared against the expected figures with a one-paise tolerance.
5. Core calculations pass deterministic tests using only Node built-ins.
6. The app runs locally without installing packages or contacting a service.

## Milestones

- Understand: define the mismatch problem, user, assumptions, and limits (this document).
- Plan: agree calculation contract, architecture, and success criteria (this document).
- Build: create the calculator module, accessible browser form, and local server.
- Test: cover mixed slabs, coupon variants and caps, rounding, validation, and mismatches.
- Review: inspect rounding, discount allocation, input validation, and browser behavior; fix findings.
- Document: finish setup, contributor guidance, and evidence pack.
- Ship: publish the source as a public repository and provide the runnable local command.
- Automate: run tests on pushes, pull requests, and a weekly schedule with GitHub Actions.

## Calculation decisions

- Input unit prices are pre-tax. Quantities must be positive integers.
- Subtotal is the sum of unit price × quantity, rounded to paise per line.
- Apply the coupon to the subtotal, capped at the configured amount and at the subtotal.
- Allocate the discount proportionally across lines; distribute remainder paise by largest fractional share, with line order breaking ties.
- Round each line's GST to paise, then sum for invoice GST and each HSN/rate slab.
- Compare supplied printed values to expected values within ₹0.01.

## Risks and assumptions

Different billing systems may allocate discounts or round GST differently. The app makes those choices visible and tests them; users should match the checker settings to their checkout rules. HSN and GST values are user-supplied and are not validated against legal catalogs.
