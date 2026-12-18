Use TASKS.md for live status and PROGRESS.md for verification evidence.

## 13. Detailed milestone roadmap and gating

All phases retain integration with earlier phases; not independent dummy modules. Accounting foundation is intentionally early, so purchase/POS never bypass ledger. Time estimates depend on agent access, human decisions, testing and complexity; **no automatic completion deadline or guarantee**. Each phase ends with a demonstrable real workflow, tests and a status record.

| Phase | Build scope | Exit evidence |
|---|---|---|
| P00 Scope and repository discovery | Read specification, inspect repo, record owner decisions/flags, define acceptance, ERD and UI map, issue tracker, dependency graph | docs created, no destructive edits, confirmed exclusions, blocking decisions listed |
| P01 Engineering foundation | TypeScript pnpm monorepo, Vite React + API Nest, Prisma/Postgres, migrations, dev Compose/setup, CI, error/request logs, tests | clean install, DB health, real sample API, lint/typecheck/build, reproducible setup |
| P02 Authentication & branch isolation | org, branches/locations, users/roles/ACL, secure login/MFA, portal layouts, session/branch switch, seed 10 shops | B01/B02 negative tests and admin drilldown, mobile basic login, no demo prod credentials |
| P03 Accounting foundation | chart/periods, journal engine, decimal math, opening docs, payment methods/accounts/register model, posting/reversal tests | balanced journal and posting lock; reviewed sample chart (provisional in dev), test transactions |
| P04 Catalog and devices | brands/categories/products/variants/barcodes/pricing, device registry, detail/history, approvals baseline | create catalog, duplicate SKU/IMEI blocked across branches, price snapshots |
| P05 Inventory and transfer | movements/projection, cost pools, reservation, counts/adjustments, transfer/warehouse if enabled | quantity + serialized tests, partial transfer and discrepancy, inventory reconciliation |
| P06 Purchasing & suppliers | requests/PO, receipt + bill/GRNI, cost/IMEI, AP/payments, returns | end-to-end procurement stock + AP + GL + payment, partial receiving |
| P07 POS, customers and sales | registers open, catalog/search/scan, credit/split payment, invoice/reprint, customer collections, return/reversal | successful and conflicting sales against real stock; print layout; AR/GL/cash reconciliation |
| P08 Cash, expenses and finance | register closing/variance, bank statements/reconciliation, expenses/budgets, cash transfers, financial statements | full branch day closing and consolidated balanced reports; trial balance ties |
| P09 Approvals, monitoring and reports | all critical operation approvals, audit/exceptions, real dashboard/notifications, PDF/XLSX/CSV exports | authorized approval lifecycle, source drilldowns, safe branch exports, reconciliation suite |
| P10 Extended device modules | used buyback/exchange, installments, repair/warranty as enabled | individual EXT module acceptance tests, real accounting and stock connections; flag behavior |
| P11 HR & payroll | employee mapping, attendance/shifts, payroll and commission as enabled | scoped attendance, approved payroll posting and reversal, restricted salaries |
| P12 Mobile/PWA & UX polish | install manifest/offline fallback, mobile workflows, accessible UI, printer/scanner tests | test 360–1440px widths, app installs on target devices, no stale cache or offline financial posting |
| P13 Reliability, deployment & migration | security review, perf tests, backup/restore, staging, data import/reconciliation, operator docs | CI green, staged release, verified restore, no critical defects, financial review |
| P14 Pilot & rollout | one representative branch UAT, staff training, physical count and cutoff, phased migration of other nine | signed owner/accountant pilot and branch-by-branch reconciliation, go-live approval, monitoring |
| P15 Maintenance | bug fixes, versioning, review usage/alerts, regular backup drill/security updates | issue SLA and operator ownership documented |

Parallel work may occur on nondependent UI/tests if the agent can coordinate and repo permissions permit; never combine conflicting migrations or skip gates. A launch of core modules may occur before EXT implementation only if owner approves explicit release scope. Full commissioned delivery includes all enabled EXT modules, not just MVP. Suggested milestones: foundation, working procurement+POS, complete accounts, optional operations, usability+deployment.

---

