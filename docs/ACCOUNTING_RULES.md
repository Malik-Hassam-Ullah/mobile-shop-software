Keep all real posting disabled until the owner and accountant review D07. Migration 002 covers period, numeric lines, one source event, immutability and deferred balance. Account mapping and reversal services are pending.

### M13 — Double-entry accounting and branch financial control

Build accounting foundation before operational postings. Single company chart of accounts, branch/cost-center dimensions on journal lines, optional source/destination/partner dimensions for interbranch clearing, customer/supplier subledgers. Branch reports derive from ledger and relevant allocations; owner consolidates. Do not create separate independently mutable customer/supplier balances. Cache/projection balances must reconcile to ledger.

**Screens and actions**
- Chart of accounts: code, account name, type (ASSET, LIABILITY, EQUITY, REVENUE, COGS, EXPENSE), parent hierarchy, normal balance, whether postable/control account, active flag. Unique code, no cycles, no posting into group account, disable if unused or controlled migration; restricted manual posting to control accounts.
- Financial periods: start/end, open/locked/closed, close/reopen approval, close checklist. Posting dates must fall in open period. Late correction uses current period plus reference unless authorized reopen; confirm fiscal year and accounting policy.
- Journal list/detail: number, effective date, source document, posting user, description, status; lines account, branch/cost-center, debit or credit, customer/supplier/payment/device links. Draft manual journal validates balanced amounts; submit/approve/post/reverse. Automated posting is service-generated, immutable.
- Account ledger: opening debit/credit, transaction date/number, source, memo, debit, credit, running balance, closing; date range and branch filters, drilldown and export.
- Cash book, bank book, receivables/payables and aging: opening, posted transactions, running totals and document allocations. Aging buckets Current, 1–30, 31–60, 61–90, 90+ days configurable.
- Trial balance: beginning, period debit/credit, closing per account; total debits equal credits. P&L: net sales (returns/discounts per policy), cost of sales, gross profit, operating expenses and net profit; avoid double subtract of discount if revenue already net. Balance sheet: assets, liabilities, equity; as-of date; assets = liabilities + equity. Cash flow: operating/investing/financing mappings; accountant-reviewed method, cash and equivalents reconcile.
- Branch P&L, branch assets/liabilities where attributable, branch cash and inventory. Shared HQ overhead allocation, interbranch balances and equity attribution need owner/accountant policy. Show "unallocated HQ" rather than inventing allocations. If branch full balance sheet cannot balance under chosen dimensions, expose branch attributable balance report and implement interbranch balancing/allocations before labeling as a branch balance sheet.
- Opening balances wizard: import reviewed opening trial balance, inventory device/lot opening detail, open customer/supplier invoices and cash/bank balances, reconciliation at cutoff; post one controlled opening batch with correct control-account and stock linkage. Do not double count opening inventory or subledgers.
- Journal exports, source-document drilldown and reconciliation checklist. Auditors can read approved data; posting controlled.

**Journal invariants:** currency PKR default; decimal math; one positive debit or credit per line; all posted entries balanced to currency precision in one transaction; no zero/negative invalid lines; unique source+posting event to avoid duplicates; each line references chart account and appropriate org/location dimension, period, source and posting batch; all related journal/operational changes atomic; forbid edits/deletes on posted lines at service and DB privilege/constraint layer. Reversal creates new balanced journal and linked business reversal; accounting reversal alone cannot restore physical stock.

**Illustrative postings (not tax or statutory accounting advice; accountant approves chart, tax basis, timing and treatment):**

| Event | Debit | Credit | Notes |
|---|---|---|---|
| Cash sale 120,000, unit cost 100,000 | Cash 120,000; COGS 100,000 | Sales 120,000; Inventory 100,000 | Example excludes tax |
| Credit sale 120,000, cost 100,000 | Receivables 120,000; COGS 100,000 | Sales 120,000; Inventory 100,000 | Subledger named customer |
| Split receipt at sale | Cash 50,000; Bank 30,000; AR 40,000; COGS 100,000 | Sales 120,000; Inventory 100,000 | Exactly 120,000 sale |
| Customer collection 20,000 | Cash/Bank 20,000 | AR 20,000 | Link original invoice |
| Receipt before supplier bill 100,000 | Inventory 100,000 | Goods Received Not Invoiced (GRNI) 100,000 | Inventory physically received once |
| Supplier bill matching receipt | GRNI 100,000 | AP 100,000 | Approved cost variance handled explicitly |
| Immediate combined purchase | Inventory 100,000 | Cash/AP 100,000 | Combined receipt+billing, no duplicate posting |
| Supplier payment 40,000 | AP 40,000 | Bank/Cash 40,000 | Link bill |
| Cash sale return, eligible restock | Sales returns 120,000; Inventory 100,000 | Cash/refund payable 120,000; COGS 100,000 | Original cost; refund later if payable |
| Unpaid rent 20,000 | Rent expense 20,000 | Accrued payable 20,000 | Paid cash alternative |
| Pay accrued rent | Accrued payable 20,000 | Cash/Bank 20,000 | No new expense |
| Inter-location transfer dispatch | Inventory in transit 100,000 | Source inventory 100,000 | Branch dimension; no revenue |
| Transfer receipt | Destination inventory 100,000 | Inventory in transit 100,000 | Same carrying cost, no new purchase |
| Approved missing inventory | Inventory loss expense 10,000 | Inventory 10,000 | Policy specific approved reason |
| Cash deposit to bank | Bank 30,000 | Cash 30,000 | Internal asset movement |
| Approved cash shortage 100 | Cash over/short expense 100 | Cash 100 | Review before posting |
| Customer prepayment | Cash/Bank | Customer advances liability | Allocate as approved on future sale |

Tax handling must be configurable by valid jurisdiction, effective dates, inclusive/exclusive rate, product category and posting mappings; verify Pakistan tax/invoicing obligations with qualified local accountant before live use. Do not assume a specific rate or government integration; no fake PTA/FBR integrations.

**Acceptance:** implement a fixture with opening cash, stock, credit purchase, cash/credit sale, transfer, expense, collection, supplier payment, partial return, register close. Every posted entry balanced; inventory projection equals inventory carrying value; AR/AP totals equal subledger outstanding; trial balance balanced; no sale after lock; authorized reversal leaves trace. Branch sales/expenses add to consolidated values after explicit HQ adjustments, and transfers do not inflate income. Reconciliation tests verify with exact decimal values.


## Implemented development postings
The demo chart is defined in packages/database/demo.ts. Purchases debit 110 and credit 100 or 200. Sales debit 100 or 120 and 500, credit 400 and 110. Returns debit 410 and 110, credit 500 and 100 or 120. Collections debit 100 and credit 120. Bill payments debit 200 and credit 100. Cash expenses debit 600 and credit 100. Dispatch debits 115 and credits 110. Receipt debits destination 110 and credits source 115. Branch lines can be unbalanced in isolation. Review the company total. No tax, HQ allocation or branch balance sheet is claimed.
Cost is actual per device. Accessory cost comes from the branch balance times quantity issued divided by available count, rounded to the nearest paisa. A final issue consumes the residual. Returns restore original recorded cost. Drawer float is counted and does not create a journal. Opening books must be reconciled separately before a pilot.
