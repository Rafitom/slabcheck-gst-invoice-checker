# Codex Evidence Pack

Project: **SlabCheck — GST invoice checker**  
Challenge start: **7 December 2026**  
Planned one-month end: **7 January 2027** (based on the current start date)  
Model: **GPT-6 (Codex)**. No other model or external code-generation service was used.

This is a standalone project. It contains original implementation and synthetic examples only; no ShopLedger code, business records, customer data, or credentials were copied.

## Lifecycle evidence

| Stage | Work and evidence |
| --- | --- |
| Understand | Defined the user problem as checking checkout versus printed invoice figures across HSN slabs and capped discounts. See [plan.md](plan.md). |
| Plan | Recorded the user, success criteria, calculation contract, architecture, risks, and milestone sequence in [plan.md](plan.md). |
| Build | Implemented a browser UI, pure calculation module, and local Node HTTP server. The UI supports line entry, slab GST, fixed/percent coupons, a cap, and printed-figure comparison. |
| Test | Added nine dependency-free tests using `node:test` and `node:assert/strict`. `node --test` passes all nine, including the HTTP server route smoke checks. |
| Review | Reviewed rounding, discount allocation, input bounds, static-file path checks, read-only HTTP methods, and the no-storage/no-external-request design. Review found and corrected the static module route before testing. |
| Document | Added this evidence pack, the setup and calculation rules in [README.md](../README.md), and contributor instructions in [AGENTS.md](../AGENTS.md). |
| Ship | Public repository: [Rafitom/slabcheck-gst-invoice-checker](https://github.com/Rafitom/slabcheck-gst-invoice-checker). Runnable locally with Node 18+: `npm start`, then open `http://127.0.0.1:4173`. |
| Automate | Added `.github/workflows/ci.yml` to run tests on pushes, pull requests, manual dispatch, and each Monday at 10:23 UTC. The workflow requires read-only repository permission. |

## Capabilities used

- Read and inspect the existing workspace and its contributor guidance.
- Create a separate project folder with original source, tests, documentation, and workflow files.
- Run Node tests and syntax checks; test the local HTTP handler on an ephemeral loopback port.
- Review the calculation contract and adjust implementation where route coverage exposed a serving issue.

## Verification record

- Node.js used: **v22.11.0**.
- Test command: `node --test`.
- Result: **9 passed, 0 failed**.
- No packages were installed and no external services were contacted by the app.
- The Codex in-app browser could not reach the local preview server in this environment; HTTP behavior was verified by in-process tests instead.

## Remaining release work

This folder has not yet been published to a public GitHub repository. GitHub CLI and a connected GitHub publishing tool were not available during the first implementation pass. After publishing, replace this note with the public repository URL and link the successful workflow run.
