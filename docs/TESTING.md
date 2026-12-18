Run pnpm verify after explicit demo seed. Windows local cluster SQL tests use scripts/db-check.ps1. T01 and T02 remain partial until all transports, revocations and mutations are covered.

## 15. Verification plan and final acceptance scenarios

Use deterministic development/test data (fictional names/identifiers; no actual IMEI/customer data unless explicitly authorized and sanitized). Unit tests pure decimal, transitions, permission evaluation, price/discount/tax, schedule/aging; integration tests real PostgreSQL constraints, migrations, authorization, transactional postings; E2E Playwright from login to report, on desktop and mobile. Test multiple concurrent DB connections and idempotency with actual API calls. Load testing staging separate from actual shops. Store evidence in CI artifacts/test logs and checklist; no manual claim without actual run.

| ID | Test scenario | Expected evidence |
|---|---|---|
| T01 | Owner logs in, B01 and B02 manager accounts | Owner sees all 10; managers only assigned; direct route/id/query/export/socket/attachment denied for other branch |
| T02 | Disable user/role or change assigned branch | Session revoked/current scope enforced, caches cleared, no stale authorization |
| T03 | Create Apple phone variants + accessory + barcode aliases | Unique SKU/barcode constraints, correct search/label, branch costs hidden without permission |
| T04 | Receive dual-IMEI phone, insert duplicate in other slot/branch and through import | DB rejects duplicate normalized IMEI in same namespace, no partial receipt |
| T05 | Full and partial goods receipts; match bills | Stock increments once, GRNI/AP and cost reconcile, duplicate invoice blocked |
| T06 | POS cash sale serialized phone; refresh | Invoice same persisted ID, device sold, stock decreased once, cash + journal balanced |
| T07 | POS quantity product with last 1 available; two buyers concurrently | One succeeds, other conflict, no negative inventory |
| T08 | Two sessions sell same IMEI simultaneously | Exactly one posted sale, one rejection; no orphaned journal/payment |
| T09 | Double-click/timeout/retry same idempotency key, wrong changed payload with same key | Same committed result, conflicting payload rejected; no duplicate stock/GL |
| T10 | Inject exception mid-sale after stock update and after journal insertion | All relevant DB changes rollback; no success outbox or receipt |
| T11 | Split cash/bank/credit with customer and due date; collection | Amount correct, payment/AR/cash/bank allocations reconcile; approval and overpayment rule |
| T12 | Price changes after quote or discount approval tampered | Stale quote/approval rejected, explicit review, costs not leaked |
| T13 | Transfer 5 devices B01→B02 partial receipt 3+2 | Source/transit/destination state correct, challan, no revenue or company cost duplication |
| T14 | Transfer mismatch or duplicate receive/unauthorized branch | Rejected or discrepancy review, no wrong availability |
| T15 | Physical stock count mismatch and approved adjustment | No write before approval, GL value movement and audit after |
| T16 | Return eligible IMEI, duplicate return attempt, damaged return | Correct original cost/refund, restock only eligible inspected; duplicate blocked |
| T17 | Purchase return and supplier payment | Supplier and AP reconcile, stock reflects only return, not payment |
| T18 | Shift close scenario with cash variance; bank exclusion | Expected/actual verified, approval on variance, no duplicate close |
| T19 | Post expenses paid/unpaid and pay later | Branch P&L and cash/AP accurate, no double expense |
| T20 | Journal unbalanced, period locked, posted record edit | Rejected atomically; authorized reversal trace and equal debit/credit |
| T21 | Full finance fixture across 10 branches | Inventory, COGS, AR/AP, cash/bank, trial balance, net profit and branch/consolidated tie; interbranch effects eliminated |
| T22 | Request > discount/refund/adjustment threshold; self-approval forbidden | Proper queued status, approval bound to payload, role/scope/rule enforced |
| T23 | Export date/branch filters + unauthorized fields + CSV formula input | No data leakage, amount/scope correct, valid file, safe cells |
| T24 | Midnight Karachi and historical report dates | Correct local business day boundaries and as-of/period differences |
| T25 | PWA install, sign out/switch branch, offline network during checkout | Real app-style view, clear cache, no offline posting/false success, reconnect revalidation |
| T26 | Barcode scanner, thermal/A4 printing with actual branch hardware | Correct scan and readable invoice/IMEI/total, reprint same number; printing error does not invalidate sale |
| T27 | Optional used device/exchange | inspection/approval, actual/old,new IMEIs and linked accounting, no duplication |
| T28 | Optional installments | schedule + down payment + allocation/aging, AR and balances tie, protected docs |
| T29 | Optional repair/warranty | custody/parts/technician, charges, replacement/device lifecycle and claims |
| T30 | Optional employee/payroll | branch assignment, attendance audit, accurate approved payroll/commission and payment |
| T31 | Auth attacks and validation | CSRF/injection/IDOR/rate-limit/token revoke/file-access tests, no secret in bundle/log |
| T32 | Clean install from fresh clone and upgrade existing schema | tested setup script, health and migration, re-run preserves data, prod no demo users |
| T33 | Backup restore drill | isolated DB & attachment restore verified, ledger/stock sample tie, actual recovery timings |
| T34 | Load/stability and job retry | representative measured latency, no inconsistent data, export/outbox retry dedup |
| T35 | Owner/admin dashboard and branch transactions in real mobile/desktop | screen controls functional, responsive, accurate drilldowns, no placeholder charts |

Mandatory before production: zero unresolved P0/P1 integrity/security defects, all CORE and enabled EXT acceptance tests passed, independent accounting/business review, hardware tests, backup restore, live migration validation, sign-off. Classification P0 = data loss, security breach, duplicated finance/stock or unavailable core; P1 = critical workflow wrong/blocked; P2 = moderate workaround; P3 = minor polish. No release with P0/P1; owner approve known lower issues with remediation.

---

