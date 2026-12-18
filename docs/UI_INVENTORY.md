Implemented routes are /login, /admin/dashboard and /branch/dashboard, /admin/branches/:id and /branch/branches/:id. Login uses POST auth/login, session uses GET auth/me, directories and detail use GET branches and branches/:id. The dashboard now includes net sales, invoices, stock, open drawers and recent activity. Under the authorized portal prefix, inventory, products/new, purchases, purchases/new, sales, customers, suppliers, pos, transfers, cash-register, expenses, accounts, documents/:id and history read GET retail and post typed commands with POST retail. Access uses GET and POST access and POST auth/password. The full route plan below still includes unimplemented capabilities. See PROGRESS and SHOP_GUIDE.
## 3. Portals, navigation and route inventory

### 3.1 Common routes and login

- `/login`, `/forgot-password`, `/reset-password`, `/select-branch` (only if user is authorized for more than one).
- `/profile`, `/security`, `/notifications`, unauthorized page, not-found page. Valid sessions redirect from login role-safely.
- Owner lands in `/admin/dashboard`; branch user lands in `/branch/dashboard`. Admin can choose a branch and explicitly enter branch context with banner. Do not create impersonation or bypass audit.
- Session information contains user ID, allowed branch IDs, role/permission claims, active org and expiry; server verifies current authorization and branch every time.

### 3.2 Admin navigation and actions

| Section | Routes relative to /admin | Screen purpose |
|---|---|---|
| Dashboard | dashboard | KPIs, trends, branch comparison, cash exceptions, latest transactions, approval queue |
| Branches | branches, branches/:id | Create/manage branches, contacts, locations, assignments, single branch overview |
| Catalog | products, products/new, products/:id, brands, categories, pricing | Master catalog, variant/barcode, price books, product activation |
| Inventory | inventory, inventory/imei, inventory/imei/:id, inventory/movements, inventory/counts, inventory/adjustments | All-location stock drill-down, IMEI timeline, valuation, counts |
| Transfers | transfers, transfers/new, transfers/:id | Transfer approval, dispatch, receive, discrepancy |
| Procurement | purchase-requests, purchase-orders, receipts, purchases, purchase-returns, suppliers, suppliers/:id | Control procurement and supplier ledgers |
| Sales | sales, sales/:id, returns, customers, customers/:id | All invoices, returns, customer history |
| Finance | accounts/chart, accounts/ledger, accounts/journals, accounts/cash, accounts/banks, accounts/receivables, accounts/payables, accounts/trial-balance, accounts/profit-loss, accounts/balance-sheet, accounts/cash-flow, accounts/periods | Source-linked financial records and reports |
| Register & expenses | cash-registers, cash-sessions, expenses, expense-categories | Shift reconciliation, cash transfers, expenses |
| Devices & service | used-devices, exchanges, installments, repairs, warranties | Optional enabled workflows |
| Staff | employees, attendance, shifts, payroll, commissions | Organization-wide staff management |
| Approvals | approvals, approvals/:id, approval-rules | Pending, approved, rejected and executed actions |
| Reports | reports, reports/:reportKey, exports | Saved filters and authorized exports |
| Administration | users, roles, audit, settings, jobs, system-health, backups | Access control, audit/system options |
| Notifications | notifications | Alerts and navigation to authorized records |

All list screens have detail routes; primary CTA opens create form or drawer. All record details allow back to list preserving filters and page.

### 3.3 Branch navigation and actions

| Section | Routes relative to /branch | Branch scope |
|---|---|---|
| Dashboard | dashboard | Own sales, receipts, cash, stock, alerts and quick actions |
| POS | pos, pos/held | New invoice, resume held cart, scan, pay, print |
| Sales/returns | sales, sales/:id, returns, returns/new | Own invoices and authorized return workflow |
| Catalog | products, products/:id | Read current prices/stock; master edits only if explicitly granted |
| Inventory | inventory, inventory/imei, inventory/imei/:id, inventory/availability, inventory/movements, inventory/counts | Own stock; other branch availability safe projection only |
| Transfers | transfers, transfers/new, transfers/:id | Request, receive or dispatch authorized items |
| Procurement | purchase-requests, purchase-orders, receipts, purchases, purchase-returns, suppliers | Create/view own branch documents, limited master data |
| Customers | customers, customers/:id, collections | Shared customer directory with branch-scoped history and collections |
| Accounts | accounts/ledger, accounts/cash, accounts/banks, accounts/receivables, accounts/payables, accounts/profit-loss | Authorized own branch accounts |
| Cash register | cash-register, cash-register/history | Open shift, drops, close, reconcile |
| Expenses | expenses, expenses/new | Own branch expense records |
| Devices & service | used-devices, exchanges, installments, repairs, warranties | Enabled, assigned branch only |
| Staff | employees, attendance, shifts, commissions | Own assigned staff only; no separate staff portal |
| Reports | reports, reports/:reportKey | Own branch reports, exports permission based |
| Approvals/alerts | approvals, notifications | Own requests and approval status |
| Profile | profile | Personal account and security settings; limited branch print setup |

Branch roles are subsets of this navigation; hide unavailable feature flags and unauthorized links, but server authorization is mandatory. No public product browser or customer login.

### 3.4 Visual and interaction system

Desktop: 240–280 px collapsible sidebar, top bar containing global search, active branch, date range where relevant, notification bell, account avatar. Main content uses responsive cards and dense but legible tables. Use consistent neutral background, high-contrast typography, status chips (status text plus color), primary blue/teal accent; owner can configure logo. Avoid unnecessary filler. Dates local Asia/Karachi, report time periods explicit, currency formatted PKR, all amounts with consistent precision.

Mobile: branch-aware app header; bottom nav Admin = Home, Stock, Approvals, Reports, More; Branch = Home, POS, Stock, Cash, More. Tap More opens full menu. Sticky bottom CTA on forms/POS payment; large touch targets, no sideways scrolling of core actions. Mobile tables convert to searchable summary cards or accessible scrollable tables for advanced reports. Support 360px, 390px, 768px, 1024px, 1440px. Test keyboard and assistive labels. Do not shrink desktop layout into illegible phone view.

Every list: header/breadcrumb, authorized primary CTA, search, status/date/location filters, row count, paginated/sortable results (server-side, default 25/50, bounded max), empty state, loading/skeleton, recoverable error and retry, selected-row count for safe bulk actions, authorized export. Details: summary, status, document metadata, linked records, approval/audit timeline, actions (status and permissions control). Forms: required markers, inline errors, review of totals, preserve unsaved draft, confirm sensitive actions, submit disabled while processing, success notice with view/print link. A button must do real work or be absent (not a fake action).

Global search permissions: search allowed records by invoice, SKU/model, barcode, exact IMEI or customer phone; redact private records and costs for unauthorized users. Never return all IMEIs or customer phone directories to mobile caches by default.

---


