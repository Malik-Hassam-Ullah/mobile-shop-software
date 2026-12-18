# Dependency order • evidence in PROGRESS.md • size L unless split
- P00-001 no prerequisite PASSED | P00 Scope and repository discovery | Read specification, inspect repo, record owner decisions/flags, define acceptance, ERD and UI map, issue tracker, dependency graph | docs created, no destructive edits, confirmed exclusions, blocking decisions listed |
- P01-001 depends on 0 REVIEW | P01 Engineering foundation | TypeScript pnpm monorepo, Vite React + API Nest, Prisma/Postgres, migrations, dev Compose/setup, CI, error/request logs, tests | clean install, DB health, real sample API, lint/typecheck/build, reproducible setup |
- P02-001 depends on 1 IN_PROGRESS | P02 Authentication & branch isolation | org, branches/locations, users/roles/ACL, secure login/MFA, portal layouts, session/branch switch, seed 10 shops | B01/B02 negative tests and admin drilldown, mobile basic login, no demo prod credentials |
- P03-001 depends on 2 IN_PROGRESS | P03 Accounting foundation | chart/periods, journal engine, decimal math, opening docs, payment methods/accounts/register model, posting/reversal tests | balanced journal and posting lock; reviewed sample chart (provisional in dev), test transactions |
- P04-001 depends on 3 IN_PROGRESS | P04 Catalog and devices | brands/categories/products/variants/barcodes/pricing, device registry, detail/history, approvals baseline | create catalog, duplicate SKU/IMEI blocked across branches, price snapshots |
- P05-001 depends on 4 IN_PROGRESS | P05 Inventory and transfer | movements/projection, cost pools, reservation, counts/adjustments, transfer/warehouse if enabled | quantity + serialized tests, partial transfer and discrepancy, inventory reconciliation |
- P06-001 depends on 5 IN_PROGRESS | P06 Purchasing & suppliers | requests/PO, receipt + bill/GRNI, cost/IMEI, AP/payments, returns | end-to-end procurement stock + AP + GL + payment, partial receiving |
- P07-001 depends on 6 IN_PROGRESS | P07 POS, customers and sales | registers open, catalog/search/scan, credit/split payment, invoice/reprint, customer collections, return/reversal | successful and conflicting sales against real stock; print layout; AR/GL/cash reconciliation |
- P08-001 depends on 7 IN_PROGRESS | P08 Cash, expenses and finance | register closing/variance, bank statements/reconciliation, expenses/budgets, cash transfers, financial statements | full branch day closing and consolidated balanced reports; trial balance ties |
- P09-001 depends on 8 IN_PROGRESS | P09 Approvals, monitoring and reports | all critical operation approvals, audit/exceptions, real dashboard/notifications, PDF/XLSX/CSV exports | authorized approval lifecycle, source drilldowns, safe branch exports, reconciliation suite |
- P10-001 depends on 9 NOT_STARTED | P10 Extended device modules | used buyback/exchange, installments, repair/warranty as enabled | individual EXT module acceptance tests, real accounting and stock connections; flag behavior |
- P11-001 depends on 10 NOT_STARTED | P11 HR & payroll | employee mapping, attendance/shifts, payroll and commission as enabled | scoped attendance, approved payroll posting and reversal, restricted salaries |
- P12-001 depends on 11 IN_PROGRESS | P12 Mobile/PWA & UX polish | install manifest/offline fallback, mobile workflows, accessible UI, printer/scanner tests | test 360–1440px widths, app installs on target devices, no stale cache or offline financial posting |
- P13-001 depends on 12 NOT_STARTED | P13 Reliability, deployment & migration | security review, perf tests, backup/restore, staging, data import/reconciliation, operator docs | CI green, staged release, verified restore, no critical defects, financial review |
- P14-001 depends on 13 NOT_STARTED | P14 Pilot & rollout | one representative branch UAT, staff training, physical count and cutoff, phased migration of other nine | signed owner/accountant pilot and branch-by-branch reconciliation, go-live approval, monitoring |
- P15-001 depends on 14 NOT_STARTED | P15 Maintenance | bug fixes, versioning, review usage/alerts, regular backup drill/security updates | issue SLA and operator ownership documented |


## Current slices
- P01-002 PASSED M after P00. Run local migrations twice, ensure readiness and preserve demo, see PROGRESS.
- P01-003 BLOCKED M after P01-002. Docker Compose clean install, upgrade and Linux smoke test. Docker unavailable locally.
- P02-M02-001 PASSED M after P01-002. T01/T02 subset for directory reads, denial and rotation. See tests/integration.test.ts.
- P02-M02-002 IN_PROGRESS L after P02-M02-001. Add session listing, individual revocation, reset tokens, MFA, audited provisioning, assignment controls and tests for expiry and account recovery.
- P03-M13-001 PASSED M after identity schema. T20 SQL subset in tests/journal.sql.
- P03-M13-002 IN_PROGRESS L after P02 controls. Transactional posting service, journal reversals, chart and period interfaces, scoped idempotency and reconciliation tests.
- P02-M02-003 PASSED M after P02-M02-001. Select role and branch at sign-in. Verify scoped reads after refresh and rejection of invalid combinations in tests/integration.test.ts and login UX in tests/e2e/portal.spec.ts.


- P02-M02-004 PASSED after identity. Manager provisioning, mandatory password replacement, individual session revoke and disable tested in tests/integration.test.ts.
- P04-M04-001 PASSED after journal schema. Unique SKU and cross-slot IMEI rejection plus receipt rollback tested in PostgreSQL.
- P05-M06-001 PASSED after registry. Full branch transfer of one serialized device with wrong IMEI, duplicate receipt and correct destination checks.
- P06-M07-001 PASSED after inventory. Immediate single-product bill, AP and partial settlement in real database test.
- P07-M09-001 PASSED after receipt. Competing buyers, retry, payment limits and whole inspected return in tests/integration.test.ts. Cash accessory invoice in tests/e2e/checkout.spec.ts.
- P08-M13-001 PASSED after sale. Cash variance rejected, paid expense and debit/credit checked. Run scripts/reconcile.sql after fixture.
- P09-M14-001 NOT_STARTED after role management. Bind approvals to hash/actor/scope and add maker-checker limits. Block unapproved returns, pricing and variance.
- P12-MOBILE-001 REVIEW after workspace. Offline fallback tested with tests/pwa.mjs. Physical install, printers and mobile cameras still need evidence.
- P13-RESTORE-001 REVIEW after ledger. Isolated test database restored using scripts/restore-drill.ps1. Production backups and attachment recovery still pending.
