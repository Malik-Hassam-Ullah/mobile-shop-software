# Multi-Branch Mobile Retail ERP
## Master Software Requirements Specification, Architecture, Development Roadmap and AI Coding Agent Contract

**Version:** 1.0 — 18 December 2026  
**Business:** One mobile retail business operating 10 physical shops in Pakistan  
**Audience:** Business owner, AI coding agent, developers, QA, accountant and deployment operator  
**Status:** Approved scope from discussion; business-policy decisions identified for confirmation before production  
**Canonical specification:** This file is the implementation contract. Do not replace its requirements with a generic POS template.

---

## 0. How to use this report (owner instructions)

Malik, ye file AI coding agent (Codex, Cursor, Claude Code, etc.) ko deni hai. Agent ko pehle poori file read karwa kar repository mein `docs/MASTER_SPECIFICATION.md` ke naam se preserve karwana hai. Saath diye gaye `AGENT_START_PROMPT.md` ka prompt first session mein paste karein.

Agent pehle planning, database, login aur branch isolation banaye, phir **real working features** phase-wise complete kare. Har phase ke baad tests, screenshots, demo aur progress report check karein. Agent se har phase ka kaam complete karwa kar next phase continue karwayen; ek hi run mein production ERP reliably finish hone ki guarantee nahi hoti.

### Confirmed requirements

- **10 physical shops**, one business, one centralized online database.
- Exactly **two role-based portals:** Admin Portal (HQ/owner) and Branch Portal (shop operations).
- One shared React web application, one login, one API, one PostgreSQL database. Branch portals are instances of the same application, not 10 separate deployments.
- Each branch maintains its own stock, sales, purchases, cash, accounts, expenses, customers' branch transactions and staff activities. Admin can see/manage the entire company and drill into any branch.
- Desktop, tablet and mobile experience using responsive React UI plus **installable PWA**. Same portals on mobile; no standalone customer app or staff app.
- No Next.js; no customer e-commerce website, shopping cart, delivery/customer app, marketing platform or separate employee application in scope.
- Branch employees may have accounts in the same Branch Portal with appropriate permissions.
- IMEI-level individual mobile tracking; quantity-level accessories; real POS and double-entry accounting; reports and approvals.
- Streamlined single-click operations with backend safeguards and one-command development setup.

### Scope status legend

- **CORE:** Required for launch; must be a functioning feature, not a placeholder.
- **EXT:** In full project scope but may be behind a feature flag until the business confirms and tests the process: warehouse, used phones/exchange, installments, repairs, warranty workflow, HR/payroll; they are not excuses to omit implementation in the full delivery if enabled.
- **FUTURE:** Not to be built for this project: customer/staff native apps, public storefront, online delivery, multi-tenant SaaS subscriptions, Electron/offline transaction engine, AI forecasting.
- **OWNER DECISION:** A reversible default can be used in development; do not represent it as a verified business policy. Obtain owner/accountant confirmation before live posting or collecting sensitive data.

---

## 1. Business model and success criteria

### 1.1 Organizational structure

One legal business (default assumption; confirm legal entities) has HQ, 10 branches, optionally a central warehouse. Each branch has a unique code (B01–B10), name, address, opening hours, users and one or more inventory locations and cash registers. HQ is a location/cost center only if it physically holds stock or manages accounts; it is not automatically an eleventh retail shop.

Admin can filter All Branches / one branch / authorized locations and navigate from aggregated KPI to underlying source documents. Branch users see their own authorized branch operations, with an optional read-only stock availability lookup across branches. Their branch selector cannot grant access. Admin's consolidated totals must not count internal stock/cash transfers as sales, expenses or revenue.

### 1.2 Business objects and end-to-end connections

- Purchase request → purchase order → goods receipt → supplier bill → payable/payment → stocked device or accessory.
- Stock ledger → per-location availability → reservation → transfer dispatch → receipt.
- POS sale → invoice + payments/receivable → stock issue → device status + serial history → COGS/revenue journal → branch cash → reports.
- Sale return → original invoice verification → inspection → refund/credit + accounting reversal → available or quarantined inventory.
- Branch-to-branch transfer → source authorization → in-transit → destination receipt → complete/reconcile discrepancies, **not a sale**.
- Cash shift → cash drawer movements → actual count → difference → approved close/reconciliation.
- Expense → authorization → payable/payment → branch cost and ledger.
- Ledger → branch P&L → consolidated financial reports.
- Every posted operational document links to source inventory movements, journal, payments, user, timestamps and relevant approval.

### 1.3 Meaning of complete

A user can log in, choose valid branch context, add a real product, purchase stock, scan a serialized device, sell it at a branch, immediately see the updated inventory and accounting, transfer remaining stock, process a return, collect credit, close cash and produce reconciled reports. Admin sees all branches; a user in B01 cannot see B02 private records even by modifying API requests.

Do not declare the software complete because the dashboard looks finished. All enabled workflows must persist in PostgreSQL, survive reload, calculate from real data, enforce permissions, handle invalid operations, pass regression tests, and be documented. Mock data belongs only in explicit test/demo seeds.

---

## 2. Technical decisions and deployment topology

### 2.1 Mandatory stack

| Layer | Technology/implementation |
|---|---|
| Application language | TypeScript strict mode; SQL for queries/migrations |
| Frontend | React.js with Vite, React Router |
| Styling | Tailwind CSS, shadcn/ui pattern, accessible components |
| API data and cache | TanStack Query; invalidate/refetch after committed writes; query keys include org/branch scope |
| Local client state | Zustand only for necessary UI state; no financial source-of-truth in frontend |
| Tables/forms/charts | TanStack Table, React Hook Form + Zod, Recharts |
| Backend | Node.js and NestJS, modular monolith, versioned REST API |
| Validation | NestJS DTO validation or Zod DTO adapter; runtime validation on server; shared types and Zod where practical |
| Database | PostgreSQL, Prisma ORM, explicit SQL migrations for advanced constraints |
| Mobile view | Responsive React + Vite PWA plugin/service worker, manifest, install flow |
| Real-time | Socket.IO or scoped event notifications with authenticated rooms; polling fallback |
| Jobs | Durable DB outbox and worker; optional Redis + BullMQ if operational need |
| Files | Private S3-compatible object store in production, local dev storage through adapter |
| Authentication | Argon2id password hashing, short-lived access sessions/tokens and rotate refresh tokens securely |
| Documentation | OpenAPI/Swagger in development and restricted staging |
| Tests | Vitest for React/shared, Jest/Supertest for NestJS, Playwright for E2E, real test PostgreSQL |
| Tooling | pnpm workspaces, optional Turborepo for orchestration, lint, formatting, Git |
| Runtime | Docker Compose for dev/staging and initial production; Nginx HTTPS reverse proxy, managed or separately backed-up PostgreSQL |
| Observability | Structured logs, request IDs, metrics, error reporting, health checks and alerts |

Pin supported compatible dependency and runtime versions at Phase 1 after checking official docs; commit lockfile. Do not select unsupported versions or claim tested compatibility without running checks. No Next.js, MongoDB, Firebase database, Flutter/React Native or separate API service per branch.

### 2.2 Topology

```
                     AUTHENTICATED USERS
  Owner/Admin desktop/mobile        Branch users desktop/mobile
                     \                 /
                SAME REACT + VITE PWA
           /admin/*             /branch/*
                     | HTTPS
                 NGINX TLS
                     |
                NestJS REST API
   auth / branch ACL / validation / transactions / reporting
                     |
           PostgreSQL (single source of truth)
                     |
      outbox worker / private file storage / backups
       optional Redis / authenticated real-time notices
```

Use a same-origin web/API deployment to simplify cookie security and CORS. Backend alone connects to DB; database credentials never in web bundle, browser or PWA. System is online-first. A branch with intermittent internet may read permitted cached low-risk reference data; it must NOT finalize financial, IMEI or inventory transactions offline. Never hide a failed submit by showing a local success. Full offline POS remains future design.

### 2.3 Repository contract

```
mobile-shop-erp/
  AGENTS.md
  README.md
  pnpm-workspace.yaml
  pnpm-lock.yaml
  package.json
  .env.example
  docker-compose.yml
  apps/
    web/
      src/
        app/             # router, providers, session
        layouts/         # AdminLayout, BranchLayout, MobileNavigation
        features/        # vertical modules incl APIs, views, hooks
        components/      # shared reusable UI, accessibility
        lib/             # api client, formatting, permission helpers
        pwa/
      public/
    api/
      src/
        modules/         # bounded NestJS modules
        common/          # auth guards, branch scope, exception filters
        infrastructure/  # Prisma, storage, outbox, logging
        main.ts
      test/
  packages/
    database/            # prisma schema, migration SQL, seed tools
    contracts/           # shared API contracts/types, money DTOs
    validation/
  scripts/               # setup.ps1, setup.sh, backup, restore, checks
  infrastructure/       # Dockerfiles, nginx, monitoring, deployment
  docs/
    MASTER_SPECIFICATION.md
    REQUIREMENTS.md
    ARCHITECTURE.md
    DATABASE.md
    PERMISSIONS.md
    API.md
    ACCOUNTING_RULES.md
    UI_INVENTORY.md
    TESTING.md
    DEPLOYMENT.md
    OPS_RUNBOOK.md
    DATA_MIGRATION.md
    ROADMAP.md
    TASKS.md
    PROGRESS.md
    DECISIONS.md
    CHANGELOG.md
  tests/e2e/
  .github/workflows/
```

Feature-first frontend: component → query/mutation → typed HTTP client → backend API; no direct browser SQL. Backend module: controller → permission/scope guard → application service → domain validation → transactional repository → outbox. Keep modules separable; business workflows may use cross-module transaction services, never HTTP calls between local modules. Do not create unused boilerplate for non-scope apps.

---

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

## 4. Authorization and access control

### 4.1 Roles

| Role | Default scope | Key allowed operations |
|---|---|---|
| Owner/Super Admin | All | Configure business, branch/user roles, approve sensitive items, view all reports |
| HQ Operations Manager | All assigned | Catalog, transfers, stock, procurement, approvals within limits |
| HQ Accountant | All authorized | Financial setup/posting, reconcile, reporting, close periods; no role administration by default |
| HQ Auditor | All assigned read-only | Read/export authorized audit and reports; no operational mutation |
| Branch Manager | Assigned branch(es) | Branch operations, local approvals within rule, own branch accounts and reports |
| Cashier | Assigned branch/register | POS, shift, permitted returns request, payment collect; no purchase-cost access by default |
| Salesperson | Assigned branch | Product lookup, customer selection, POS draft/sale if granted; no accounting admin |
| Stockkeeper | Assigned location/branch | Receive, count, transfers, stock lookup; no price override |
| Branch Accountant | Assigned branch | Expenses, receipts, payments, ledger/reconciliation within permissions |
| Technician (if enabled) | Assigned repair jobs/branch | Repair updates, parts usage; no unrestricted finance/customer identity docs |
| HR/Payroll (if enabled) | Assigned scope | Staff and payroll; restricted private salary details |

Implement custom roles and actionable permissions (e.g. catalog.read, catalog.write, inventory.read, inventory.cost.read, inventory.adjust.request, inventory.adjust.approve, inventory.transfer.dispatch, sales.create, sales.return.request, sales.return.approve, sales.discount.override, sales.cost.read, payments.collect, finance.journal.post, finance.period.close, reports.export, users.manage, settings.manage, backups.manage). Model allowed branch IDs + optional location/register assignment. Deny by default; every endpoint maps to permission and record ownership. Sensitive amounts such as cost, profit and salaries removed from DTO, not merely hidden with CSS.

Suggested baseline matrix (R=read, W=write within scope, A=approve within configured limit, –=denied; final custom matrix persisted in docs/PERMISSIONS.md and tested):

| Area | Owner | HQ ops | HQ acct | Branch manager | Cashier | Stockkeeper | Branch acct | Auditor |
|---|---|---|---|---|---|---|---|---|
| Branch/users/roles | W | R | R | R own | – | – | – | R |
| Catalog/prices | W | W/A | R | R, request | R retail | R | R | R |
| Cost data | R | R | R | configurable | – | configurable | R | R if granted |
| Inventory/count | W/A | W/A | R | W/request | R available | W/request | R | R |
| Transfer | W/A | W/A | R | W own/A | R limited | W own | R | R |
| POS sale | W | R | R | W | W | – | R | R |
| Return/refund | A/W | A | A if granted | request/A | request | inspect | R/payment if granted | R |
| Procurement | W/A | W/A | R/pay | W/request | – | receive | W/pay if granted | R |
| Cash/expenses | A/W | R | A/W | W/A | W shift | – | W | R |
| Accounting | A/R | R if granted | W/A | R own | – | – | W own | R |
| Staff/payroll | A/W | configurable | R restricted | R/W own | – | – | configurable | R restricted |
| Exports/audit | R/W authorized | R scoped | R scoped | R scoped | – | – | R scoped | R |
| Settings/backups | W | – | – | local print only | – | – | – | R audit |

### 4.2 Approval principles

An approval is for a specific immutable proposed action, payload version/hash, quantity/value, location and rule. Creator cannot approve own high-risk request unless owner policy explicitly allows it and logs it. Approve does not mean blindly execute: validate current state and stock at execution; stale proposals become expired/rejected and need re-request. Approver must be eligible for scope and limit. Rejection requires reason. Pending approval operations must not silently change posted balances. Use maker-checker for stock corrections, high discount, below-cost sale, refund, supplier payment above limit, expense, manual journals and financial-period reopening. Owner sets PKR limits, not developer hard-coded guesses.

---

## 5. CORE module-by-module functional specification

Unless specified, all posted flows follow confirmation → server validation → atomic transaction → committed result. Each module includes mandatory screens, actions and acceptance. All IDs are internal UUID; human document numbering is separate.

### M01 — Organization, branches and locations

**Admin:** branch list columns code, name, manager, status, stock value (authorized), cash balance, today's net sales, last activity. Create/edit fields code, display name, address, phone, manager, opening hours, timezone (default Asia/Karachi), invoice prefix, stock location(s), optional warehouse relation, status. Add/edit manager and location assignment, configure registers and allowed payment methods. Branch detail tabs Overview, Stock, Sales, Accounts, Staff, Transfers, Alerts. Archive instead of delete.

**Branch:** view own profile and limited print preferences; manager may update permitted contact fields if granted.

**Rules:** unique organization+branch code; all branch records reference org/branch. Deactivated branch blocks new transactions but retains historical reports and reconciliation permission. Transfer destinations valid and distinct. Cannot remove branch with balances/stock/unclosed sessions through destructive delete.

**Acceptance:** create B01–B10 in dev seed (fictional names); owner sees all. Manager B01 cannot access B02 by route, filters or API ID. Admin branch drilldown matches underlying ledger. Deactivated branch blocks sale.

### M02 — Login, user management and access

Login inputs username/email and password; validation and generic errors; remember device only if secure policy; no hardcoded default production credential. Secure password reset with expiring one-time token. User list has name, login, roles, assigned branches, active status, last login; create invite or admin-provision, force password change for temporary password; disable/revoke sessions; change roles; list/revoke active sessions. Profile and MFA for privileged roles; require MFA before production owner/admin use or record reviewed alternative.

Rate-limit login and refresh; protect password reset; session timeout configured; refresh token rotation and revocation; logout invalidates relevant session. Store refresh token hash server-side, secure HttpOnly cookies where appropriate and CSRF protection for cookie-auth writes. No access/refresh tokens in persistent localStorage; PWA cache no authentication secrets.

**Acceptance:** wrong login fails, account disable/revoke blocks new protected requests, password reset token single use, stale role permissions do not grant access, brute-force protection, branch-route/API unauthorized access denied. MFA and recovery flow tested where configured.

### M03 — Product catalog, variants and price books

**Catalog list:** SKU, thumbnail, product/variant, brand, category, tracking type, current retail price, active status, branch availability (authorized), barcode. Filters brand/category/tracking/active; search name, SKU and barcode.

**Create product:** name, brand, category, description, model, tracking type (SERIALIZED or QUANTITY), unit of measure, default warranty type/term, optional images, active. Add variant fields unique SKU, RAM, storage, color, condition category (new/used/refurbished), barcode(s), reorder threshold by location, selling price, minimum approved price, wholesale price (optional), tax category. Master cost is reference only; actual acquired cost tracked per device/lot. Barcode alias may support manufacturer and internal label. Generate/print labels with SKU and barcode.

**Pricing:** central price book plus effective-dated branch overrides; choose branches, affected variants, new retail/minimum/wholesale price and effective time; preview count and old/new values; require approval where configured; commit atomic versioned change. Freeze unit sell price/discount/tax/cost on posted invoice, never retroactively rewrite invoices.

**Rules:** unique org SKU and barcode alias; no duplicate active variant combination; deactivate instead of delete when history exists. Tracking type not changed after stock movement without migration. Currency as decimal; prevent negative prices. Branch staff not allowed to edit master or see cost unless granted.

**Acceptance:** create phone with color/storage variants and quantity accessory; SKU/barcode searches return one correct variant; duplicate SKU blocked; branch price effective at selected time, old invoices unchanged; unauthorized price edit rejected.

### M04 — IMEI and serialized device registry

**Device list:** model/variant, IMEI1 masked where needed, IMEI2, serial, condition, PTA status (declared/verified/unverified with source/date), current location, state, purchase date, age, linked purchase and sale. Exact search by any identifier; scanning supports USB barcode scanner as keyboard and camera when supported.

**Receive device fields:** variant, non-empty unique primary device identifier; IMEI1, IMEI2 if applicable; serial number; condition, grade, battery health when used, PTA status and source, warranty details, received acquisition cost, supplier document, receiving location. Validate IMEI length/digits and check digit if business policy and supported device format apply; do not fabricate PTA verification or claim official integration. Store identifiers as normalized strings, preserve leading zeros.

Use device_identifiers unique on (organization, type, normalized_value) and enforce that IMEI1/IMEI2 share the same IMEI namespace. Two IMEIs on one device allowed, same IMEI repeated on different device blocked; serial identifiers use a documented namespace policy (e.g. manufacturer+serial if serial uniqueness not global). Duplicate row across imports blocked with actionable conflict report. Device detail timeline: purchase receipt, movement, reservation, dispatch, receiving, sale, return, claim, repair/refurbishment with linked documents and actor.

State machine: AVAILABLE → RESERVED → SOLD or released; AVAILABLE → IN_TRANSIT → AVAILABLE at destination; any eligible available/returned unit → QUARANTINED → AVAILABLE/DAMAGED; SOLD → RETURN_INSPECTION → QUARANTINED or AVAILABLE after approved quality disposition. Keep state transitions explicit and validated; no direct status edit or sale of non-available unit. Warranties/repair jobs may reference customer-owned SOLD device without treating it as shop stock.

**Acceptance:** same IMEI entered in alternate slot rejected; concurrent checkout of one IMEI succeeds once; current branch changes only on received transfer; sale->return->inspection lifecycle links original invoice; cross-branch sensitive device history restricted.

### M05 — Inventory, stock movements, reservation and valuation

**Admin pages:** central stock grouped by brand/model/variant/branch/location, inventory value, available/reserved/in-transit/damaged/quarantine, stock aging, low stock, dead stock, movement ledger and printable labels. Filters date/location/status/tracking, drill to individual devices or lots. **Branch:** own inventory; cross-branch availability lookup returns product, branch name, available quantity only unless allowed; no other branch customer/account details or cost.

Stock is not an editable number. Use append-only stock movements tied to transactions and projected inventory balances. Inventory quantities by location+variant+state. Available excludes reserved, quarantined, damaged and transit. Serialized count reconciles exactly to units by state; quantity accessory may use stock lots or weighted-average cost. Reservation stores quantity/device, source, reference, expiry, status; release on cancel/timeout; prevent overselling with row locks or conditional update inside DB transaction. Do not promise to sell a remote device directly without branch transfer/approved allocation.

Suggested costing policy for review: serialized actual landed unit cost; quantity goods perpetual weighted average per cost pool (define pool = branch/location or organization; choose and document; internal transfers retain cost); use deterministic rounding and residual handling. Confirm with accountant before production. Inventory value uses carrying cost, not sale price. Distinguish on-hand from available and transit; dashboards explain included statuses. Stock aging from receipt/acquisition date, not transfer date. Low stock based on configured per-location reorder point; dead stock based on configurable days since last sale/receipt, define metric.

**Stock movement types:** opening, purchase receipt, sale issue, reservation/state move, sale return, purchase return, transfer dispatch/receipt, adjustment, repair part issue/return, refurbishment, write-off. Implement immutable movements and balanced state/location changes; in-transit is explicit virtual location or state with carrying cost. Never double-count both locations during transit.

**Stock count screens:** create session choose branch/location and scope; snapshot expected stock, optionally blind counts; scan IMEI or enter accessory counted quantity, unrecognized item flagged, duplicate scan prevented; compare actual/expected; variance report; submit count; approve adjustment; post ledger + journal where value changes. Restrict sales or reconcile movements after snapshot cutoff; document count policy. Stock adjustments require reason (damage, loss, found, count), quantity/IMEIs, evidence, approval and value. Use compensating movement, no edit of history.

**Acceptance:** purchase 10 accessories, reserve 2, sell 2, transfer 3 and return 1; totals reconcile for every state, no negative balances. Physically count one missing item, approval required; approved adjustment reflected with audit and value. Concurrent inventory decrements cannot exceed available. Inventory valuation ties to GL subject to reviewed accounting policy.

### M06 — Branch-to-branch stock transfers and optional warehouse

**List/detail:** transfer number, source, destination, requester, date, state, requested/dispatched/received quantities, discrepancy, cost/transport if authorized, linked movements, notes/timeline. New request chooses source (availability lookup) and destination, variant/qty, requested IMEIs if permitted, reason, needed date and attachments.

Workflow: DRAFT → REQUESTED → APPROVED/REJECTED → RESERVED → DISPATCHED/IN_TRANSIT → PARTIALLY_RECEIVED → RECEIVED → CLOSED. Allow cancellation before dispatch (release reservation). At dispatch stock moves source→transit and generates challan; destination receives by exact scan/batch count against remaining quantities; no unlisted device substitution without authorized amendment. Partial receipt keeps unreceived stock in transit. Discrepancy creates review case (missing, wrong item, damaged) and requires reconciliation before close. Damaged reception enters quarantine/damaged with approved disposition. After dispatch no ordinary cancel; return/re-route or reconcile through authorized reversal/alternative transfer. Transfer cost remains original carrying value; transport expense/landed cost policy reviewed.

Admin may request transfer on behalf of branch with audit. Source and destination roles limited to relevant actions; admin sees end-to-end. Warehouse (EXT) modeled as a location with rack/bin, receiving/inspection, allocation, pick/pack/dispatch and count; no second inventory system.

**Acceptance:** transfer 5 devices, dispatch, receive 3, receive 2 later; source decreases once, transit 5 then 2 then 0, destination increases 3 then 2, device IDs consistent, consolidated company inventory unchanged. Reject duplicate receipt, incorrect IMEI, unauthorized destination receive. Print challan with approved details.

### M07 — Suppliers, purchase orders, goods receiving and bills

**Supplier master:** name/legal name, contact person, phone, address, optional tax/registration field (if verified necessary), terms days, approved status, payment account details restricted, opening balance via controlled journal (not direct input), attachments, branch relationship. Duplicate phone/company warning; central master with branch transactions scoped. Details tabs supplier info, purchases, bills, payments, returns, aging and ledger; admin aggregate, branch only own obligations.

**Purchase screens:** requests → order → goods receipt → supplier bill → payment. Order fields receiving branch/location, supplier, date, references, delivery date, item variant, qty, unit purchase cost, discount, tax, freight/landed-cost allocation, payment terms, totals. Attach original supplier invoice. Editable drafts; submit approval; approve order; receive goods via scan individual device identifiers or accessory qty, detect variance/defects, partial receipts. Receiving establishes stock cost using a provisional cost if supplier bill pending; accounting must use goods received not invoiced (GRNI) clearing when goods receipt and bill separate. Invoice matching prevents duplicate supplier invoice per supplier/org; link receipts and bill lines; allow discrepancy approval and explicit cost adjustments. For simple immediate purchase UI can provide one reviewed **Receive & Post Purchase** workflow combining matched receipt+billing atomically. Do not increase stock twice from receipt then bill.

Purchase statuses DRAFT, PENDING_APPROVAL, APPROVED, PARTIALLY_RECEIVED, RECEIVED, BILLED, CLOSED/CANCELLED as applicable to separate document types. Payment state derived (UNPAID/PARTIAL/PAID), never replace order/receipt status with payment status. Use unique document IDs.

**Purchase return:** select original receipt/bill, eligible remaining qty/device and current location, return reason, evidence, inspect, request/approve, ship/record supplier credit and reconciled AP/refund. Cannot return sold/reserved device; prevent cumulative returned > purchased/remaining. Keep original cost and reference, approved adjustment for discrepancy.

**Acceptance:** receive 2 of 5 serialized devices, then 3, match one supplier bill; stock increases exactly 5, AP correct, duplicate bill blocked. Cash and partial credit purchase supported; supplier balance equals posted entries. Payment does not alter stock. Reject mismatched device and unauthorized cost editing.

### M08 — Customer directory, credit and collections

Customer records are for physical-shop operations only. Fields: customer name, normalized phone, optional email, address only when needed, credit permitted/limit by policy, notes restricted, optional tax/identity fields if justified. Walk-in anonymous cash sale supported; require named customer for credit/installment/warranty as configured. Avoid collecting CNIC copies unless lawful/business necessity confirmed, restrict and encrypt if needed.

Search phone/name, create or select from POS drawer. Customer profile: contact, own branch invoices/returns/payment history, receivables, installments and warranties if enabled; admin can view consolidated history subject to permission. Deduplicate suggestions; merging is admin audited operation with no loss of financial links. Do not expose another branch's private ledger; show safe identity lookup only if authorized.

**Collect Payment:** select customer, owing invoice(s), amount, method, register/bank reference, allocation rules (specific invoice or approved oldest first); show outstanding before/after; prevent over-allocation; unmatched advance posted to customer advances liability if authorized. Print receipt. Aging date based on due date, unapplied balance tracked separately.

**Acceptance:** customer buys on credit at B01, pays partially, balance and aging update, cash/bank correct; B02 cannot view B01 invoice details without permission; reversing collection creates linked opposite entries rather than delete.

### M09 — Point of sale, payment and invoicing

The most-used Branch Portal screen. Full-width POS desktop: left search/barcode/IMEI input + recent/favorites + product results; right cart and customer selector; sticky subtotal/discount/tax/total + Pay. Mobile: scan/search → result → cart sheet → payment full screen. USB scanner accepts Enter; no accidental submit while scanner focused. Camera scanning fallback manual. Search result shows available stock, branch price, variant; user may lookup other branch availability and request transfer.

**Required steps:** select active register and session; scan IMEI to identify exact available unit or accessory barcode to add quantity; choose customer or walk-in; apply approved discount; show backend-authoritative price, tax, subtotal; optional hold cart; select one or more payment methods; review; Complete Sale. Payment methods configured cash PKR, bank transfer, card, JazzCash/EasyPaisa, credit. Wallet/card are **recorded** payments with reference/verification status; no automatic external gateway assumed. Cash records tendered amount, change due; payments allocated to invoice; credit allowed only for named authorized customer and due date/limit. Split payment sum plus allowed receivable must equal amount due. Never confuse cash tendered with sales revenue; record net cash applied.

**Invoice:** unique per branch/document sequence, date/time, branch contact/logo, cashier, customer (when relevant), items SKU/model/IMEI permitted, qty, selling price, discount, tax, net total, method breakdown, paid and outstanding, returns policy configured, signature/footer. Print 58/80mm thermal browser layout and A4 print layout; exact printer hardware test; downloadable printable invoice optional PDF. Browser print dialog normal; do not promise silent print without configured print bridge. Reprint with same invoice number and reprint audit; invoice generated only after commit. Hold cart saves DRAFT and optionally expiring reservation per approved policy; default hold doesn't guarantee stock. Revalidate at checkout.

**Business rules:** server computes line totals from current effective price and approved override. Quantity positive; serialized qty one per unique device; verify stock, branch, register open, user authority, approval payload and payment equality. A below-cost or large discount requires approval according to rule. Cashier should see approval needed without leaking cost. Lock relevant records in consistent order; transaction creates sales, lines, payment allocations, stock issue, unit states, COGS/revenue/tax posting, audit, outbox. Idempotency key required; stale price change returns review error; never proceed silently with a different total. If client times out, retry same key/status lookup; keep cart until committed result confirmed. If print fails, committed sale survives.

**Sales list:** invoice no, date, branch, salesperson, customer, total, paid/due, status; authorized filters and reports. Detail items, payments, journals if permitted, return eligibility, audit; Print, Download, Request Return. Posted sale never editable/deletable; reversal/return only. Cashier cannot arbitrarily change price or assign other branch.

**Acceptance:** sample cash sale with phone IMEI + 2 accessories commits all records once; dashboard, stock, cash, journal and invoice reconcile. Split cash/bank/credit sale correct. Double-click, network retry and two concurrent POS users cannot duplicate invoice or sell same unit. Insufficient stock or missing approval returns safe error and no effects. Reload visible invoice from database.

### M10 — Sales returns, refunds and cancellations

Return always references original posted sale/invoice; select eligible line/IMEI, qty up to unreturned amount, reason, condition, inspection notes, attachments if needed. Permit cross-branch return only if owner authorizes; default original branch. Show refund/credit computed using original allocated discounts/tax and cost, with deterministic rounding for partial returns. Approve according to policy; authorize refund method and source register/account; restocking disposition AVAILABLE after inspection or QUARANTINE/DAMAGED. Never mark an uninspected used phone ready for resale. Reject unknown device substitution and cumulative excessive quantity.

Return workflow DRAFT → REQUESTED → APPROVED → INSPECTED → POSTED → REFUND_PENDING/REFUNDED if applicable. Design so returned item receipt, liability/credit and refund can be separate documented events if cash not yet paid. Credit sale return reduces receivable before refunding excess actually collected. Payment reversal must never exceed refundable settled funds; use credit note where applicable. Partial payment allocations reconciled; link return receipt, original sale, stock movements and journal reversal.

**Acceptance:** return one sold IMEI only once, create original-cost stock entry and reversing journal; cashier without authority requests approval; failed refund doesn't erase return or duplicate refund. Return of damaged unit to quarantine not available. Cancelling held draft has no accounting; approved posted void uses documented reversing entries.

### M11 — Cash registers, payment methods, bank accounts and daily closing

**Register setup:** branch, display name/code, assigned cashier(s), status, supported methods. **Open shift:** register, user, opening cash count denominations (optional), opening float source, timestamp. One open session per register by default; owner-approved handover policy. Opening float is not revenue; if physical transfer, link appropriate cash movement. Prevent POS cash transaction without valid open session. Book/cash-account balance and drawer session balance are different reporting scopes.

**Session detail:** opening float, cash sales net of change, cash collections, cash refunds, expense payments from drawer, cash drops/deposits/withdrawals and transfers; bank/card/wallet payments displayed separately, not included in expected drawer cash. Each movement has source, reason, actor, amount and journal ref. Record cash transfer branch/HQ/bank with source and destination, receiving confirmation where relevant, and transit clearing; no income/expense for internal transfer.

**Close Register:** enter actual counted denominations or total, notes; compute expected = opening float + cash inflows − cash outflows. Show actual minus expected for authorized reviewer. Record close time, variance, supporting notes; manager approval if variance outside configured tolerance; post variance through approved cash over/short account policy, not invented sales. End-of-day report lists all shifts/open registers, pending approvals, unpaid invoices and cash exceptions. Branch day close can be a reviewed summary and lock when policy requires; does not blindly close registers, adjust cash or delete drafts. Financial period lock separate.

**Bank/wallet accounts:** master account name, institution, masked account number/reference, allowed scopes, currency, status and opening book balance via journal; payment references, outstanding receipts, reconciliation against bank statement with manual CSV import/entry and match status. Do not collect online banking passwords. Bank imports are statements, not automatic revenue duplicates. Payment receipt/transfer requires appropriate approval and settlement proof.

**Acceptance:** opening 20,000 + net drawer sales 35,000 + cash collection 5,000 − expense 2,000 − drop 10,000 = expected 48,000. Actual 47,900 yields −100 variance and review; bank payment excluded; repeated Close rejected/idempotent. Cash collection and supplier payment affect correct cash/bank account, no stock movement.

### M12 — Expenses, budgets and internal payments

Expense category master: rent, utilities, internet, fuel/transport, maintenance, wages (if not payroll), marketing, office, security and other configurable categories mapped to GL. Expense entry includes branch/location, category/account, expense date, vendor/payee, description, amount/tax if applicable, paid/unpaid, payment method/account/register, invoice/reference/receipt attachment, cost center, recurring schedule if applicable. Draft, submit, approval, post, pay, reverse/refund; recurring job creates draft for review, not automatic bank debit. Attachments private.

Approval threshold per category/role/branch. Paid expense hits expense and cash/bank; unpaid expense hits expense and accrued liability/AP; later payment settles liability, no second expense. Never allow duplicate supplier invoice posted as purchase and expense; warn with matching reference. Monthly budgets by category/branch, actual vs budget report (not auto-block unless configured).

**Acceptance:** B01 enters authorized rent 20,000, approval posts branch expense once; cash/bank and net profit reconcile. Unpaid expense paid later does not double-book cost; B02 cannot see receipt. Reject invalid expense account or out-of-scope payment source.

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

### M14 — Approvals, audit and exception monitoring

Approval center lists type, request no, branch, requester, submitted at, value, threshold, status/age, assigned approver(s). Detail shows proposed action, before/after impact, references, attachments, reason, approval rule and history. Actions Approve, Reject (mandatory reason), Request revision, Cancel own pending request (if safe), Execute when approved. Approval may atomically execute low-risk prevalidated operation or issue a one-time approval record for revalidated execution; define each workflow clearly. All engine transitions atomic and permission checked.

Audit events include event ID, organization and branch, actor/service, action, entity/type/id, timestamp UTC, request/correlation ID, changed fields with sensitive data redacted, before/after for relevant fields, reason, source IP/device only as justified. Append-only access restricted; no plaintext passwords/tokens/identity documents or complete payment credentials. Log sensitive reads/exports and privilege changes. Preserve status history for every operational document. Security/audit log separate from financial ledger.

Exception rules: duplicate IMEI attempt, below-min price/blocked discount, repeated void/refund, cash variance, missing stock/unresolved transfer, low stock, overdue receivables/payables, unusual stock correction, failed login/role changes, unclosed sessions, posting reconciliation mismatch. Start rules-based (not opaque AI); configurable threshold, severity, branch, assigned reviewer; acknowledge with notes, resolve with evidence, link actual record. Avoid claiming fraud merely because a rule triggered.

**Acceptance:** cashier high discount queues request with exact cart version; approver approves; changing cart invalidates approval; submit same request twice not duplicate; audit records actor/branch and redacted changes. Owner sees all exceptions; B01 sees authorized own items.

### M15 — Dashboard, notifications and activity

**Admin:** date range Today/Yesterday/7 days/Month/Custom with organization timezone, All branches/selected branch, compare previous matching period. Cards (with tooltip definition and clickable drilldown): net sales, gross profit, net profit, sales invoice count, actual/available inventory count, inventory value, cash on hand (book), bank book balance, AR, AP, active transfer count, low stock, pending approvals, open cash sessions and cash exceptions. Cards and graphs use actual APIs, not fixed numbers. Trend chart current/prior sales and profits, branch performance table sales/gross profit/expense/net profit, product/brand top performers, recent invoices and audit exceptions. Show selected scope/date; metrics unavailable if not yet posted; zero only when actual no activity.

**Branch:** own sales today, paid vs credit, gross/net profit permission-gated, active register + expected cash for authorized roles, stock counts, low stock, pending incoming/outgoing transfers, due collections/payments, pending repairs if enabled, recent invoices. Quick actions New Sale, New Purchase/Receipt, Scan IMEI, Request Transfer, Add Expense, Collect Payment, Close Register based on permissions.

**Notification center:** in-app persistent items (read/unread, priority, type, branch, source link, timestamp), Mark Read / Read All, click navigates only if still authorized. Optional push notifications require consent/support; avoid financial/customer details in lock-screen messages. Outbox events after commit; dedup delivery and retries. Real-time socket notifications are hints to refetch canonical API, not source of truth. Disable stale access if permissions revoked.

**Acceptance:** create B01 sale; B01/dashboard and admin B01 view update; B02 totals unchanged; notifications route to authorized details; failed transaction emits no sale-success event. Dashboard totals match same dates and filters in report APIs.

### M16 — Reporting and exports

Design reports as parameterized server queries over posted source records/ledgers. Default date range, timezone, branch scope, filters and formula definitions visible. Use as-of date for balances and inventory; period for flows. Drilldown to source documents. No caching by filter alone without branch/role context. Paginated output; async export for large reports with job status, private expiring authorized download, audit, formula-injection safe CSV (sanitize cells starting with spreadsheet formula characters). Export PDF, CSV and XLSX using tested libraries. Document print layouts and currency.

| Report | Core columns / metrics |
|---|---|
| Daily/monthly sales | Date, branch, invoice count, gross, discounts, returns, net sales, paid, credit, tax where applicable |
| Invoice detail | Invoice number, cashier, customer permitted, SKU, IMEI permitted, qty, price, cost/profit if permitted, payment |
| Sales by brand/model | Brand, variant, net qty, revenue, COGS, gross profit/margin authorized |
| Branch comparison | Branch sales, COGS, expense, profit, targets if configured; HQ unallocated clearly separate |
| Available inventory | Location, variant, tracking, available/reserved/transit/damaged/quarantine, qty, value permitted |
| IMEI history | Identifier, device, timestamp, event, old/new location/state, document |
| Stock aging | Variant/individual device or lot, acquisition date, age band and carrying value |
| Movement ledger | Date, reason, quantity/state/location from/to, source doc, carrying amount |
| Transfers | Source/destination, requested/dispatched/received/discrepancy, age/status |
| Stock count | Expected, counted, difference, approved adjustment, reviewer |
| Purchases | Supplier, branch, PO/receipt/bill, amount, paid/due, receipt status |
| Receivable/payable aging | Party, document, date, due, outstanding, bucket, branch |
| Cash shift | Register, cashier, opening, inflow/outflow, expected, actual, variance, close status |
| Cash/bank ledger | Account, date, doc, debit/credit/in/out, running balance, reconciliation |
| Expense | Branch, category, budget, date, posted amount, paid/due |
| Accounting statements | Trial balance, P&L, balance sheet, cash flow, journal register and reconciliations |
| Approvals/audit | Action, branch, requester/reviewer, status/reason, timestamps |
| Optional modules | Repair turnaround/profit; warranty claims; installments due/overdue; used device margin; payroll and attendance (restricted) |

Definitions: net sales exclude sales tax and reverse eligible returns; gross profit = net sales minus COGS net of returns; net profit = gross profit minus operating expenses plus/minus other authorized income/expense (accountant mapping); sales margin = gross profit/net sales, display N/A for zero denominator. Do not calculate historical COGS using today's purchase price. Branch comparison uses same date/filter and posted data.

**Acceptance:** dashboard figures tie to report/GL source documents, branch exports contain only allowed records/fields regardless of query parameters, export filters and dates printed, CSV/XLSX open, PDF printable and correct, date boundaries tested including midnight Karachi.

### M17 — Business settings, feature flags, system jobs and backups

Settings grouped Business profile (logo/name/address/PKR/Asia-Karachi/locale), Branch permissions/defaults, Invoice formats/number prefixes and thermal size, Payment methods/accounts, Product/reorder defaults, Accounting mappings/periods, Alerts/approval thresholds, Security/MFA/session, optional modules, exports/retention, backup schedule/status. Changes versioned, audited, scoped and permission checked. Changes that alter future accounting/tax must be effective-dated and accountant-approved; historical documents unchanged. Don't permit arbitrary SQL, shell commands or secrets from a settings screen.

Backup UI shows last attempted/successful backup, size, verification status, scheduled time, restore-test evidence and failure alert; restricted owner can **request** backup (durable server-side job, rate-limited), not browse raw DB dumps via public URL. Restore not a one-click destructive live browser action; require operator runbook, isolated restore validation, explicit authorization, maintenance window and recovery plan. Jobs page shows status, safe error summary/retry, not secrets.

**Acceptance:** disabled optional module hides routes and rejects API access without deleting old data; invoice template changes don't rewrite prior ticket; backup job permission enforced, verified backup/restore to isolated DB demonstrates recoverability.

---

## 6. EXT modules (only enable after owner process confirmation)

These are full optional branch/HQ modules, not separate portals. Reuse stock, ledger, permissions, approval, forms and reports. During development seed only fictitious data. Document which enabled at launch and which remain tested but disabled. If owner declines a module, mark excluded explicitly rather than exposing empty screens.

### E01 — Used mobile buyback and device inspection

**Screens:** buyback list and inspection detail; new intake wizard. Fields: seller/customer (required as policy), source/ownership declaration, device identifiers, brand/model/variant, physical condition, screen/body/camera, battery health, functional checks, activation lock/iCloud/Google lock status as verified by authorized staff, PTA status/source, accessories, device photos with consent, inspection outcome, grade A/B/C configurable, offer/purchase price, payout method and approving manager. Do not record activation passwords or bypass device/security locks. Hold suspicious ownership/locked devices for review or refuse purchase according to policy.

Flow intake → inspection/quarantine → proposed valuation → approval → purchase/payout or reject → refurbishment if needed → quality check → available used stock. Create serialized device, actual acquisition cost plus only approved capitalizable refurbishment costs. Track repair parts/labor and cost treatment. Used sale uses POS and original cost; margin report includes verified cost. Resale grade displayed; no mislabeling used as new.

**Acceptance:** approved buyback creates stock and payment/AP journal once; same IMEI already held/sold requires eligible linked return/buyback relationship, no duplicate physical device record. Rejected device not in stock or journal. Quarantined unit cannot sell. Restricted inspection photos.

### E02 — Exchange/trade-in

Select/inspect old device via E01; new phone via POS; show two linked transactions with agreed trade-in amount, new sale price, cash/credit difference, approvals. Example new sale 200,000, old purchase 120,000, difference 80,000 (tax/credit conditions separately configured). Post new sale and old acquisition/settlement in a coordinated DB transaction; use exchange clearing or explicit noncash settlement, journal balanced, avoid recording 200,000 cash. If payouts exceed sale, require authorized payout. Cashier sees combined exchange receipt with separate document numbers; old device held pending quality inspection. Failure in either part means neither posted.

**Acceptance:** old device registered once, new sold once, net payment 80,000, sales and purchase costs separately correct, exchange journal balances; cancellation/return requires linked reversal of applicable legs and explicit physical dispositions.

### E03 — Installments and collections

**Screens:** plans list, customer plan detail, new plan questionnaire, schedule preview, payment collection, overdue/aging reports, approval queue. Fields: approved customer, linked sale/IMEI, financed principal, down payment, term, frequency, dates, amount per installment, explicit fees only if approved lawful business terms, total payable, credit approval and optional references/identity docs strictly restricted. Do not hardcode interest, penalties, legal recovery policy or customer documents. Business/legal/accountant approval needed for production financing rules.

Workflow proposed schedule → approval → signed/accepted plan record → sale posting + receivable → collection allocation to schedule → due/overdue derived by date and remaining amounts → completed or approved restructuring. Partial payment, early settlement, overpayment via approved allocation, reschedule with versions/history, receipt and reminders (consent). Never change original sale revenue simply because installment collected; accounting recognizes financing charges only via approved policy.

**Acceptance:** down payment and scheduled remaining amount match plan total; one collection reduces schedule and AR exactly once; overdue determined as-of date and payment allocation; unauthorized user cannot access documents; plan revisions audited.

### E04 — Repair and service job cards

**Screens:** repair jobs board/list, job card, technician queue within Branch Portal, parts issue, delivery, reports. Intake fields customer/contact, device model/IMEI or serial when available, device ownership (customer-owned, not stock), complaint, visible condition check, received accessories, photos with consent, expected date, warranty category, estimated charge, technician, approval status. Never store phone unlock PIN/password in general notes or persistent logs; agree safe access procedure with customer.

States RECEIVED → DIAGNOSIS → ESTIMATE_SENT → APPROVED/DECLINED → IN_PROGRESS → QUALITY_CHECK → READY → DELIVERED/CANCELLED. Create printable job receipt. Customer approval record and estimate revision. Spare parts from stock via linked controlled issue/return at cost; reject unavailable. Labor/time and commission recorded; collect advance/payment with ledger. On delivery verify customer authorization and amount due; issue service invoice/warranty, link parts COGS and service income per accountant-approved recognition; if repair canceled reconcile parts/advance and device return.

**Acceptance:** receipt generated; technician updates assigned job only; parts issue reduces stock once; service payment and invoice/ledger reconcile; customer-owned device not counted as retail inventory; delivery blocked if mandatory check incomplete.

### E05 — Warranty and claims

Warranty links sale line/device, start/end date, type official/shop/no warranty, coverage terms version, supplier reference and customer where required. Internal search by invoice or exact IMEI; no public customer portal. Claim intake fields fault, proof, condition, date, coverage decision/reason, photos, action repair/replacement/vendor claim, status, responsible user, costs, supplier credit/replacement. States REQUESTED → REVIEWED → APPROVED/REJECTED → SENT/IN_SERVICE → RESOLVED/DELIVERED. Replacement must link old and replacement device and handle physical stock, costs and journal without duplicate revenue; use approval.

**Acceptance:** claim eligibility determined by stored terms/date and reviewed condition; expired claim flagged for manager decision; replacement IMEI reconciliation and warranty history correct, no silent stock duplication.

### E06 — Employee management, attendance, payroll and commission

Employee fields employee code, name, contact, role, branch assignments with effective dates, joining/end dates, status, salary/commission plan restricted, emergency/contact docs only justified. Employee profile linked (optional) to user account; disabling employee revokes user if policy. Shift scheduling, attendance check-in/out manual or verified integration, manager corrections with history, leaves and approvals, branch transfer dates. No separate staff app, GPS/biometric by default. Biometric integration only after consent/legal/hardware approval.

Pay period model: approved attendance, base salary, overtime, commission based on agreed net posted sale/profit and refund adjustment, bonuses, deductions and salary advances under approved policy. Preview per employee and branch; review/approve/payroll post, payslip, payments and accounting expense/payable entries, reversal/correction not silent edit. Cashier sees only own commissions if granted; salary restricted. Report attendance, payroll summary and sales/commission by employee.

**Acceptance:** employee assigned B01 cannot operate B02 before effective transfer; attendance correction audited; generated payroll deterministic on approved records, rerun does not double post, payment clears payroll payable; sale return commission adjustment per recorded policy; payroll reports authorized.

---

## 7. Single-click workflow specification

Single-click means one clear final action after valid details are entered, not skipping safety, verification or real-world payment confirmations. Buttons are backed by real endpoints; no repeated form entry, no separate manually maintained inventory/ledger steps. For unsafe/high-value actions use explicit review dialog or approval. Buttons show in-progress state and safe retry/recovery. A completed transaction is immutable and viewable after page reload.

| UI action | Required preconditions | Atomic effects / follow-up |
|---|---|---|
| Complete Sale | Open register if cash, rows/IMEIs available, validated price/discount/payment, eligible customer/approval | Invoice + sale lines + stock movement + IMEI status + payment allocations + AR/cash + balanced journal + audit/outbox; show receipt after commit |
| Receive & Post Purchase | Approved vendor, receipt qty/IMEIs, unique bill ref, cost/terms | Goods receipt + stock + device IDs + AP/payment + journal; no duplicate receive |
| Approve Transfer | Correct source/dest, pending proposal, available stock | Status + reservation + approval; notify dispatch; no destination stock yet |
| Dispatch Transfer | Approved/reserved, scanned items exact | Source→transit + challan + audit |
| Receive Transfer | Eligible in-transit rows/IMEIs | Transit→destination/quality state; update partial receipt; discrepancy if needed |
| Submit Stock Count | Valid count scope, snapshot reconciliation | Store count and variance; queue approval, don't directly adjust |
| Approve Adjustment | Valid discrepancy, reason, approval, current state | Compensating movements and value journal where needed |
| Process Return | Original invoice, unreturned qty/IMEI, inspection, approval/refund | Return + stock disposition + credit/refund liability + reversal posting; payment if authorized |
| Collect Payment | Customer invoices and eligible amount/method | Receipt + allocations + AR and cash/bank journal |
| Pay Supplier | Eligible bills and approved source account | Payment, allocations, AP and bank/cash journal |
| Post Expense | Valid category/amount, branch and approval | Expense + appropriate payment/payable journal |
| Close Register | Owned open session, actual count, variance policy | Freeze shift, calculate variance, journal if approved, report |
| Close Day | All register state checked; unresolved exceptions visible | Save reviewed branch day summary; optional lock per policy |
| Bulk Update Prices | Product/branch selection, preview, approved prices/effective date | Versioned price records, audit, notify branch cache invalidation |
| Generate Payroll | Approved period/inputs, no existing posted run | Draft preview then authorized posting and payable journal if enabled |
| View Branch / IMEI | Permission and scope | Drilldown to exact branch or device, no mutation |
| Export Report | Valid filters, permission, field scope | Export job/file, audit; don't mutate accounting |
| Print Invoice / Challan | Existing posted document or correct draft label | Browser print; repeat safe; posting stays committed |
| Request Backup | Owner/operator permission, no duplicate active job | Durable backup job, progress/shutdown-safe retries, verification; not restore |

### 7.1 Detailed checkout transaction algorithm (mandatory pattern)

1. POS prepares server-priced review quote with cart version, device IDs, branch/register, customer, discount/approval and payment breakdown. Client generates high-entropy idempotency key and preserves it for retries of identical payload.
2. POST /api/v1/sales/checkout with key and validated payload. Authenticate user, enforce org/branch/register and sales.create. Canonical hash includes normalized request body and operation/scope.
3. Start DB transaction with suitable isolation and acquire rows in deterministic order (idempotency entry, financial period, register, device and inventory rows; document sequence as required). Do not rely on an in-memory mutex. Re-evaluate latest availability, reservations, device status, quote/price and policy. Protect credit limit and receipt allocations from race as applicable.
4. If same key already succeeded with identical hash, return stored committed sale ID/result; different hash → 409 conflict. Concurrent in-progress same key waits safely or returns operation status; no second mutation. Record final result in same commit; manage expiry without allowing repeated posting when document reference exists.
5. Compute decimal totals server-side: line quantity × unit price, allocated discounts, configured tax, payable, applied payments, change and credit; validate money precision/rounding and permission. Reject stale amount or approval without changing anything.
6. Create document and unique invoice sequence; store line snapshots including selected device/variant, price, tax, discount, carrying cost and quantity. Create inventory issue/state transitions and reservation consumption. For quantities update only if remaining available >= request; for serialized conditional update AVAILABLE/authorized reserved → SOLD and verify affected rows.
7. Create payments/allocations, cash shift movements and AR; create balanced journal entries (sale/revenue/tax, COGS/inventory, payment/receivable as chosen consistent accounting model). Audit and outbox event inserted.
8. Validate balanced amounts and no negative balances/invalid state; commit transaction. On any business failure rollback ALL changes; return structured error including cart line requiring correction. Retry only recognized transient serialization/deadlock errors with limited backoff and same operation id; no external payment/print/email inside DB transaction.
9. Return 201 sale response, invoice ID/number and amounts. Retrieve invoice from committed DB; refetch affected dashboard/list queries, display success. Print/digital file generation and notification use post-commit processing; failure does not undo sale. If browser timed out, check operation status/retry same key and show existing invoice.
10. Automated tests inject failures after stock issue and after journal creation; no partially committed record or outbox notification. Concurrent two requests for same device/last qty: at most one succeeds.

Use same pattern for receiving, dispatch/receipt, returns, collection, supplier payments, adjustments and other posting commands. External bank/wallet integration (not included) would require explicit provider idempotency, verified webhook and reconciliation saga, not an imaginary ACID guarantee over third-party systems.

## 8. PostgreSQL implementation design

This is a logical schema contract, not a complete copy-paste Prisma schema. Agent must translate it into a reviewed ERD, field-level data dictionary, Prisma schema and versioned SQL migrations. Preserve normalization, constraints and relationships. No JSON blob as replacement for structured monetary/stock records. Use JSON only for bounded snapshots, metadata and audit diffs where justified.

### 8.1 Conventions and types

- Tables snake_case; TypeScript models camelCase via Prisma mappings. UUID primary keys; UUID references; human numbers separate. All business-owned tables contain org_id or an enforceable parent relationship. Branch data contains branch_id/location_id and enforce relational consistency via composite keys/FKs or equivalent tested constraints. Cross-org references impossible even with malicious input. Shared customers/variants scoped to org.
- UTC TIMESTAMPTZ for events (created_at, posted_at, updated_at), local DATE for effective business dates and due dates, explicit timezone conversion. All posted docs store source event date and business date. Date range query uses [start inclusive, end exclusive) in Asia/Karachi converted to UTC.
- Money NUMERIC(18,2) for posted PKR amounts, higher precision NUMERIC(20,6) for weighted cost/tax rate calculations as needed. TypeScript Decimal library/Prisma Decimal; REST money as decimal strings, no IEEE floating point for monetary truth. Store currency and rounding rules; serialize numbers consistently. Quantity integer for count-based items; if fractional units ever supported explicitly define precision and UOM (serialized always 1).
- Enums/lookup constraints for known states/roles/tracking/movement types. NOT NULL, CHECK positive qty/no negative balances, UNIQUE required identity and document constraints, FK constraints, status transition service/DB checks. No informal number fields updated manually.
- Created/updated actor where useful; version integer for optimistic concurrency editable drafts/settings; posted docs immutable. Soft archive master records with historical use; no cascading deletion of posted business history. Use explicit migrations, not prisma db push in live environments.
- Document numbering per org, branch, document type and fiscal year or explicit series; sequence table serialized or DB sequence; emitted number unique; gaps allowed and explainable by policy. No deriving ID from count(*) + 1.
- Index org/branch/date/status, FK fields, normalized IMEI/SKU/barcode, invoice/order no, customer phone, due date, source document refs, journal account+date, stock movement location+variant+date, reservation expiry. Use query plans for actual workload; avoid needless indexes on high-write tables.

### 8.2 Logical entity dictionary

PK id UUID implicit below unless composite mapping. Common org_id/branch_id, audit metadata as appropriate. Each row lists essential fields/relationships; agent may add fields with documented reason.

| Table/entity | Essential fields and relationships |
|---|---|
| organizations | legal/display_name, base_currency, timezone, status, profile settings |
| branches | org_id, code UNIQUE per org, name, contact/address, manager_user_id nullable, status, invoice_prefix |
| locations | org_id, branch_id nullable HQ, code, type BRANCH/WAREHOUSE/TRANSIT, parent_location_id (rack/bin), status |
| users | org_id, unique login normalized, email optional, password_hash, status, MFA config (protected), last_login_at |
| roles, permissions | role scoped to org, code/name; permission immutable key; role_permissions map role→permission |
| user_roles, user_branches | user↔role, user↔branch/location scope, effective dates/status; no cross-org mapping |
| sessions, auth_tokens | user, refresh_token_hash, expires, revoked, rotated_from, password-reset token hash/type/used_at; restricted |
| categories, brands | org, normalized name unique within appropriate scope, parent_id for category, status |
| products | org, brand_id, category_id, name/model/description, tracking_type, UOM, warranty_default, tax_category_id, status |
| product_variants | product_id, sku unique org, RAM/storage/color/condition attributes, status |
| barcode_aliases | variant_id, normalized barcode UNIQUE org; barcode type |
| product_images | product/variant_id, attachment_id, sort_order/alt |
| price_books, price_entries | scope org/branch, variant_id, price type retail/wholesale/minimum, amount, currency, effective_from/to, version; no ambiguous overlaps |
| reorder_rules | location_id, variant_id, reorder_qty, target_qty, active |
| device_units | variant_id, current_location_id or transit, status, condition, grade, battery health, pta_status/source/checked_at, received_at, acquisition_cost, source receipt line, warranty attributes |
| device_identifiers | device_id, namespace (IMEI, manufacturer serial), normalized_value, display_value; UNIQUE org+namespace+normalized_value; primary flag; prevent duplicate slot |
| device_status_history | device_id, from/to state/location, source_document, actor, occurred_at |
| inventory_balances | location, variant, state, quantity, carrying_value where needed, version; UNIQUE location+variant+state; nonnegative |
| inventory_cost_pools / lots | variant, cost pool/location, received_qty/remaining_qty or average cost and total carrying cost, acquired_date, source receipt, version; follow chosen costing method |
| stock_movements, stock_movement_lines | event type, unique source+event, actor/book date, from/to location/state, variant_id, device_id nullable for quantity, qty, unit_cost, total_cost, source line, reversal_of; immutable |
| stock_reservations | scope/location, variant, device nullable, qty, source_type/id, expires_at, status, owner/session; unique active reservation of unit; explicit consume/release |
| stock_counts, stock_count_lines | location, cutoff timestamp, status, creator, count mode, expected/observed qty, device scan, expected version, variance, resolution |
| stock_adjustments, adjustment_lines | count link optional, location, variant/device, qty_delta, disposition/reason, valued amount, approval_id, status, posted movement |
| transfers, transfer_lines | doc_no, source/dest location, requested_by, status, request/approval/dispatch/receive times, requested/reserved/dispatched/received qty; device association |
| transfer_shipments, shipment_lines | transfer_id, dispatch ref/challan, dispatched devices/qty and carrying value, transit location, dispatched_at |
| transfer_receipts, transfer_receipt_lines | transfer/shipment_line refs, receiving user/location, received qty/device, condition, remaining, receipt ref; cumulative receive <= dispatch |
| transfer_discrepancies | transfer/receipt, type, qty/device, evidence, state, approval/resolution |
| suppliers, supplier_branch_links | org, name/contact/status, terms, branch association, restricted payment info |
| purchase_requests, purchase_request_lines | branch, request_no, supplier(optional), requested_by, variant/qty, needed_at, approval/status |
| purchase_orders, purchase_order_lines | supplier, branch/location, doc_no, order date, expected delivery, variant, qty, quoted unit cost, discount/tax, terms, status |
| goods_receipts, goods_receipt_lines | PO ref, location, ref/doc_no, date, variant/qty/actual/provisional cost, quality state; receipt_devices link identified units |
| purchase_bills, purchase_bill_lines | supplier, branch, supplier_invoice_ref unique per supplier, doc_no, invoice/due dates, line receipt refs, qty, costs, tax/discount/landed cost, posted total/status |
| purchase_returns, purchase_return_lines | original receipt/bill line, device/qty, disposition/reason, amount/cost, approved status, vendor credit/debit doc |
| customers | org, name, normalized phone, contact optional, credit limit/approved status; avoid collecting unnecessary sensitive fields |
| customer_branch_links | customer, branch, allowed interaction/ownership mapping where relevant |
| sales_drafts, sales_draft_lines | branch/register/user/customer, cart version, state/held expiry, variant/device/qty, quote info; mutable until checkout |
| sales, sale_lines | branch, register/session, customer nullable, cashier/salesperson, doc_no, sale/business date, gross/discount/tax/net total, source quote/version, status; line variant/device, qty, price/discount/tax/total, unit/total carrying cost, snapshots |
| sale_returns, sale_return_lines | original sale/line, return_no, branch, reason/condition, qty/device, original discount/tax/cost allocated, approval, stock disposition, amount, refund liability, posted state |
| payment_methods, financial_accounts | configured type/cash/bank/wallet/card, allowed branch/account, active; account linkage to GL and restricted references |
| payments | org, branch, receipt/ref number, payer_type/id where applicable, direction, amount, currency, method, source_account, register/session optional, provider/reference/settlement status, source document, posted/reversed status |
| payment_allocations | payment_id, sale/bill/expense/receivable/payable document and allocation amount; enforce direction and outstanding; separate typed allocation models or constrained polymorphic reference |
| credit_notes, payable_receivable_documents | original invoice/return/source, party, branch, due_date, original amount, allocations, derived open amount, type/status; no mutable balance without ledger reconciliation |
| cash_registers, cash_sessions | branch/register, cashier, opened_at/closed_at, opening_float, expected/actual closing, variance, approval/status |
| cash_movements, cash_transfers | session/account, type, amount/direction, source document/payment, source/destination, approval/ref/reconciliation, immutable |
| bank_statements, bank_statement_lines, bank_reconciliations | account, source file/hash, statement date/reference, debit/credit, match to posted payment, matching/approved status |
| expense_categories, expenses | category→GL account, branch, payee, date, description, reference, amount/tax, payment state, approval, attachment, linked payable/payment |
| expense_budgets, recurring_expense_rules | branch/category/period, approved budget; recurring template, schedule, draft generation key |
| ledger_accounts, financial_periods | org, code/name/type/parent/control/postable; period date range/status/lock metadata |
| journal_entries, journal_lines | org, doc_no, period, source_type/source_id/event key UNIQUE; business date/status, posted_at/actor/reversal_of; lines account, branch/cost center, debit/credit, currency, party/device/document dimensions |
| accounting_mappings, tax_rules | effective-dated event→GL account rules, configurable tax category/rate/inclusive flag, approval/version |
| opening_batches, opening_lines | controlled cutoff, approved balances, device/lot and subledger links, posted journal/movement, validation report |
| approval_rules, approval_requests, approval_actions | rule org/scope/type/limit/eligible role, payload_hash/version/value, creator/status/expiry, approver decision timestamp/reason |
| audit_events, status_histories | org/branch, actor, action/entity/reference, safe changes/reason, time/request_id; append-only |
| notifications, notification_reads | recipient/scope/type/priority/source/created_at, read_at; preferences |
| outbox_events, job_runs | event type, payload minimal, source/created_at/dedup key, retry/lease/status/last safe error; job type/result |
| idempotency_records | org/branch, caller/endpoint/key UNIQUE under documented namespace, payload_hash, status, result_reference, created/expires; prevent duplicate business source beyond TTL |
| document_sequences | org/branch/type/series, next_value; unique series |
| attachments | org, branch, private object_key, media_type, size/checksum, uploader, purpose/access policy, safe scan status |
| settings, feature_flags | scope, typed key/value, version/effective date, updated_by, enabled; protect secrets in secret store instead |
| report_exports, backup_runs | requested scope/filters, format, status, private result pointer, verified checksum/time, retention |
| optional used_device_inspections, buybacks, refurbishments | device/customer, inspection/grade/offer, photos, approval, receipt/payment; cost events |
| optional exchanges | linked buyback + sale + clearing payment, approval/status |
| optional installment_plans, installment_schedules, installment_allocations | customer/sale, terms version, principal/down payment/fees where approved, dates, amount, allocations and status |
| optional repair_jobs, repair_parts, repair_events, repair_estimates | branch/customer/device ref, condition/complaint, technician, state, approvals, parts movement, cost and charges/payment |
| optional warranties, warranty_claims | sale_line/device, terms version/start/end, claim/ref/replacement/decision/cost, status |
| optional employees, employee_assignments, shifts, attendance, leaves | user optional, code, branch/date assignments, shift/check-in/out/leaves and reviewed corrections |
| optional payroll_periods, payroll_runs, payroll_lines, commission_rules, commission_events | approved inputs and salary/commission/totals/advances, payment/payable refs, version/status |

Logical ERD relationships:
- organization 1→many branches, users, catalog, accounts; branch 1→many locations, users via mapping, sale docs, purchase docs, registers.
- product 1→many variants; variant 1→many devices and quantity pools; device 1→many identifiers/history; location+variant+state 1 balance projection.
- purchase order 1→many receipts; receipt line 1→many devices or qty cost entries; receipts matched to bill lines (split matching supported).
- transfer 1→many lines and shipments, shipment 1→many receipts; serialized lines reference existing device; sale 1→many lines/payments via allocation, sale line 1→many partial returns constrained by qty.
- party 1→many receivable/payable docs; payments many↔many via allocations; source document 1→many posting events/journal lines/movement events; journal 1→many lines; account 1→many journal lines.
- approval request points to versioned operation, audit and outbox every source event; reports read projections with links to source.

### 8.3 Hard invariants and concurrency controls

Enforce with DB constraints and transactional services; unit tests alone insufficient:
- Unique device identifier includes normalized IMEI across slots and branches; state/device availability guarded by transactional conditional update/row lock. Device has exactly one physical/state location or sold ownership reference at a time.
- Serialized inventory count equals device statuses/locations; accessories available/reserved/in transit nonnegative; posted movements sum to projection. Transfer receipt cumulative qty <= dispatch; sale return cumulative qty <= sold; payment allocation <= eligible open value; stock adjustment cannot create negative balance.
- Every posted journal balanced, valid financial period, no deleting/editing posted record. Implement posting function/transaction validation and restricted DB roles; use deferred trigger/constraint where justified to prevent unbalanced committed journal; test direct integrity violations. Control accounts linked to operational subledgers.
- Uniqueness for source document posting, invoice numbers, vendor bill, import row/batch, payment reference per method if verified unique, approval consumption and idempotency. No two open cash sessions per register (partial unique index).
- Transactions around stock/cash/ledger; lock resources consistently; avoid long-running network calls inside transactions. Outbox for external actions. After partial external operation, reconcile via a durable state machine, not pretend rollback.
- Maintain a reconciliation job comparing inventory/movements/device counts, inventory GL, open AR/AP and journal posting sums; surface discrepancies, do not auto-fix. Record run time and integrity results. Include automated reconciliation in CI fixtures and production scheduled checks.
- Use least-privileged DB app user, separate migration/backup role; no direct write access for users/admin web. Consider PostgreSQL RLS as defense in depth only with correct transaction-scoped tenant context and tested pooling; application scope enforcement non-negotiable.

---

## 9. API contract (versioned and typed)

Base /api/v1, JSON, versioned OpenAPI, pagination/filtering. For protected operations derive org/user from session. Active branch may be passed from authorized UI context but check membership, action and record ownership at server; never trust arbitrary branch_id from body/query. All list and export endpoints share ACL-filtered query builder. Scope record lookup with org+branch instead of fetching first then trusting frontend. Return 404 for inaccessible IDs when appropriate to prevent enumeration, 403 for forbidden actions. No credentials/PII in URL or logs.

### 9.1 REST patterns

- GET collection ?page=1&pageSize=25&q=...&branchId=...&status=...&from=...&to=...&sort=... (allowlisted fields); response {data:[...],meta:{page,pageSize,total},requestId}.
- GET /:id returns detail with only permitted fields. POST create draft or safe entity, PATCH draft/master with version/If-Match; DELETE only explicitly safe unreferenced draft with permission/audit (normally archive).
- Use action endpoints for controlled transitions; no PATCH arbitrary status on financial/stock docs.
- POST posting endpoints require Idempotency-Key header and relevant version/approval; apply transaction and store result.
- Standard error {error:{code,message,fields?,details?},requestId}. 400 malformed, 401 unauthenticated, 403 forbidden, 404 hidden/not found, 409 conflict/stock/stale/idempotency/locked state, 422 validation/business rule, 429 rate limit, 500 generic safe error. Do not leak SQL/stack traces in browser.
- Money fields decimal strings and quantities integers; timestamps ISO UTC, local business dates YYYY-MM-DD. Validate max input lengths, quantity/amount bounds, allowlisted sort and export filters. File uploads size/type allowlist and content verification.
- Document example request/response, permission, business exceptions, idempotency, status codes and source relations for all endpoints in OpenAPI; generate typed client contract and contract tests.

### 9.2 Required resource groups and commands

Convention: each resource offers permission-appropriate list, detail and draft/master create/update; action suffixes below are POST unless stated otherwise. Do not implement generic CRUD for posted journal/stock ledger.

| Resource | Commands / purpose |
|---|---|
| /auth | login, refresh, logout, forgot-password, reset-password, mfa/setup, mfa/verify; GET me, sessions; revoke |
| /users /roles /permissions | invite/create, role/branch assignment, disable, revoke-sessions; read permission catalogue |
| /branches /locations | CRUD master, assign-manager, activate/deactivate; GET branches/:id/overview |
| /brands /categories /products /variants /barcodes | catalog and variant editing; GET search; archive; POST label generation |
| /pricing | GET effective; preview-bulk, approve/request, apply-bulk |
| /devices | GET lookup?identifier=..., detail and history; controlled transitions via source documents only |
| /inventory | GET balances, availability, valuation, movements, aging; never direct quantity patch |
| /stock-reservations | reserve/release/consume via authorized owning operation; GET status |
| /stock-counts /stock-adjustments | save-count, submit, request-approval, approve/post, reverse where allowed |
| /transfers | request, approve, reserve, dispatch, receive, reconcile-discrepancy, close, cancel; GET challan |
| /suppliers | master, branch ledger, aging; no arbitrary balance updates |
| /purchase-requests /purchase-orders | submit, approve/reject, cancel |
| /goods-receipts | preview, post, inspect; receive exact rows |
| /purchase-bills | match-receipt, post, receive-and-post shortcut, request-payment; purchase-returns request/inspect/post |
| /customers | master/lookup, permitted history/ledger/aging, merge authorized |
| /pos | GET search/availability; carts create/update/hold/resume, quote/review, discount-request |
| /sales | checkout, GET detail/invoice, reprint marker; posted invoice no PATCH |
| /sale-returns | eligibility GET, preview, request, inspect, approve, post, refund |
| /payments | collect-customer, pay-supplier, refund, allocate, reverse; GET receipt |
| /cash-registers /cash-sessions | open, movement/drop, preview-close, close, approve-variance; cash-transfers request/dispatch/receive |
| /financial-accounts /bank-statements | bank/wallet master, statements import, match, finalize reconciliation |
| /expenses /expense-categories /budgets | submit, approve/post, pay, reverse |
| /accounts /journals /periods | chart, manual journal draft/approve/post/reverse, lock/reopen; GET ledgers, trial balance, statements |
| /opening-batches | import-preview, validate, approve/post; GET reconciliation |
| /approvals | own/all scoped list, approve, reject, revise/cancel, execute |
| /audit /exceptions | read filtered audit; acknowledge, resolve exception |
| /dashboard | GET summary, trends, branch-performance, recent-activity; aggregate by allowed scope |
| /reports /exports | GET report types and data; POST create export, GET export status/download authorized |
| /notifications | list, mark-read/mark-all-read, preferences |
| /settings /feature-flags | read/update with typed validation and audit |
| /jobs /backups | status, request-backup, safe retry; no public live-restore endpoint |
| /health | live (minimal, no details), ready (restricted details) |
| /used-devices /buybacks /exchanges | optional inspect, approve, purchase, quality-check, exchange checkout |
| /installments | optional preview, approve, create linked sale, collect, reschedule, GET schedule |
| /repairs /warranties | optional intake, estimate, approve, assign, issue parts, state transition, invoice/deliver, claim/replacement |
| /employees /attendance /payroll | optional assignment, attendance correction, preview/payroll approve/post/pay |

Example checkout request (development only):
```http
POST /api/v1/sales/checkout
Idempotency-Key: unique-key-per-checkout-attempt
Content-Type: application/json
```
```json
{
  "branchId": "<authorized-branch-uuid>",
  "registerSessionId": "<open-register-session-uuid>",
  "quoteId": "<review-quote-id>",
  "cartVersion": 4,
  "customerId": null,
  "items": [
    {"variantId": "<phone-variant-uuid>", "deviceId": "<device-uuid>", "quantity": 1},
    {"variantId": "<case-variant-uuid>", "quantity": 2}
  ],
  "payments": [
    {"method": "CASH", "appliedAmount": "120000.00", "tenderedAmount": "120000.00"}
  ],
  "approvalId": null
}
```
The quote, exact IDs, item availability and sum are validated on backend; example amount is illustrative, dependent on configured product prices. Successful response includes saleId, invoiceNo, total/tax/discount/paid/due as decimal strings, invoice URL or render data, commit time, requestId. Conflict code DEVICE_UNAVAILABLE, PRICE_CHANGED, DISCOUNT_APPROVAL_REQUIRED, REGISTER_CLOSED, INSUFFICIENT_STOCK, PERIOD_LOCKED or IDEMPOTENCY_CONFLICT with safe correction. Never accept client cost/profit/ledger or status as authoritative.

---

## 10. PWA and mobile app experience

- Installable manifest with approved business name/short name, icons (including maskable), start_url login/role redirect, display standalone, theme/background colors, scope. HTTPS except local development. Guide Android/browser and iOS Add to Home Screen; install prompt only when supported. PWA is not Play Store/App Store package; no native app deliverable.
- Service worker versioned app-shell/static assets, offline fallback with connectivity banner, no automatic caching of protected API/customer/financial responses. Clear session-scoped cache and client state on logout, role/branch switch, permission revoke; don't store document images, financial reports, refresh tokens or full stock/IMEI in IndexedDB. Optional limited low-risk catalog cache only after documented data classification and explicit policy.
- If disconnected: readable offline status, pending form draft may be memory/local safe data if authorized, all posting/mutations blocked; never display success for uncommitted transaction. When back online refetch quote/availability and explicitly submit. Handle app update prompts only when unsaved work safe; no force refresh during checkout.
- Mobile quick actions and camera barcode scanning only with user permission, manual fallback, no background camera; permission refusal handled. Test on physical Android/iPhone target devices, including camera/print browser limitations. Camera OCR/PTA integrations not promised.
- Responsive test grid at required widths, landscape tablet POS, safe insets, app bar/bottom nav and accessible tap targets. Test desktop browser with USB scanner and actual printer model.

---

## 11. Security, privacy, reliability and operational requirements

### 11.1 Threats and control requirements

- HTTPS everywhere outside local, secure headers (CSP, HSTS once deployment validated, anti-framing), strict origin/CORS, CSRF protection when cookies used, safe sanitization, no raw SQL interpolation, validation, uploads restricted/private, no arbitrary redirect URLs. Password hashing Argon2id with reviewed parameters, refresh rotation/revoke, owner MFA, rate limits, lockout strategy without abuse; secrets in environment/secret manager, never Git, logs or frontend bundle.
- Enforce org/branch and action permission on **every** endpoint including GET reports, export downloads, file access, sockets, IDs, notification source and background jobs. Redact fields. Cross-branch availability safe projection only. Object storage private, signed/authorized download with short expiry; attachment serving content validation, size/virus scanning strategy. Restrict access to payroll, customer identity docs, costs, bank details. Data minimization, retention/legal policy and access audit.
- Do not store full payment card numbers, PIN/CVV, online banking passwords, activation lock credentials or plaintext passwords. Record masked/reference-only payment confirmation. No live external integration until provider credentials and acceptance tests validated. Validate actual applicable local law/tax/identity retention and employee attendance requirements before production; exact policies owner/legal/accountant decisions.
- Privacy-safe structured logs with request ID, user/branch ID, endpoint, latency and error code; avoid customer phone, complete IMEI in routine logs, secrets, sensitive request bodies. Tamper-resistant audit and least-privileged DB/backup roles, restricted operator actions. Audit changes to roles, scopes, prices, money and stock.
- Use dependency and secret scanning, patching and vulnerability review; run security negative tests and external review for production. Do not deploy demo passwords/data or open Swagger/database to public network.

### 11.2 Reliability and capacity

Initial design target (validate with owner before launch, not measured claims): 10 branches; 50 concurrent active users, 100,000 catalog/serialized history records and 1 million movement/journal lines over growth; common list/lookup p95 under 500 ms server-side and checkout p95 under 2 seconds excluding printer/payment verification in a representative staging load test. Bound export sizes and run jobs async; indexes and pagination; query instrumentation and N+1 elimination; no unbounded history requests. Support adding branches without code changes. Define production sizing from observed load and actual network. Restore/uptime goals proposed: daily encrypted backup + point-in-time recovery where supported, RPO target <= 15 minutes with continuous WAL/managed service, RTO target <= 4 hours after validated restore drill. Confirm budget and operational goals, state measured RPO/RTO rather than promise target. Monitor CPU/memory/storage, DB connections/errors/locks, queue lag, backup health and security events. Health/readiness checks and graceful shutdown (stop new work, complete or rollback in-flight operations).

### 11.3 Backup and recovery

Encrypted off-instance DB backup; object storage retention/versioning; backup metadata/checksum, schedule and alerts. Separate backup access. Automated isolated restore drill: restore DB/schema + attachments, verify login on isolated environment, counts, ledger balance, device uniqueness and sample invoice/stock/GL reconciliation. Use real sanitized test data. Document actual steps and time. Retention proposal daily 30 days + weekly 12 weeks, confirm budget/privacy policy. Recovery operator uses latest verified backup/WAL, restores to separate instance first, reconciles transactions after recovery point, switch only after approved validation. Never destructive restore to live via unreviewed browser button.

---

## 12. One-command setup and deployment contract

"Single-click install" means reproducible scripts that perform supported setup after prerequisites and configuration, not magic installation of production credentials, payment subscriptions, hosting or hardware. Provide scripts with meaningful logs; exit nonzero on error; no silent partial success. Existing repo/service must not be overwritten/deleted without backup and explicit permission.

### 12.1 Local dev and optional demo

Prerequisites documented and tested: compatible Node LTS, pnpm (pinned), Docker/Compose, Git, free ports, environment file. Agent builds:
- `scripts/setup.ps1` for Windows; `scripts/setup.sh` Linux/macOS. Check versions, Docker running, workspace path, required env key existence, install frozen dependencies, initialize dev service with Docker, wait for PostgreSQL readiness, apply development migrations, seed initial dev organization/10 fictional branches and roles only when `--demo` explicitly provided, generate secure local admin onboarding instructions, start dev server. Re-running safe, does not destroy existing data or reset credentials.
- A `docker compose up --build -d` dev profile after env configured, with DB healthcheck, migration/init service (idempotent), API/web, optional worker/storage. Use named volumes and do not delete volume on restart. Expose only web/API ports needed; restrict DB access. Provide `docker compose ps`, logs, health verification and stop commands.
- Required root scripts: `pnpm install --frozen-lockfile`, `pnpm dev`, `pnpm db:migrate`, `pnpm db:seed:demo`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:integration`, `pnpm test:e2e`, `pnpm build`, `pnpm verify` (all appropriate checks, no fake echo). Document actual commands and working directory after testing on supported OS. Separate test DB/instance, destructive reset only local/test with explicit safeguards.
- `.env.example` placeholders for DATABASE_URL, app origin, port, secret/session keys, storage adapter, environment, log level, optional Redis, notification/email config. Generate secrets securely and keep .env ignored. No real credentials in example, URLs in web variables only public config.

Example commands after repo is implemented:
```powershell
.\scripts\setup.ps1 -Demo
```
```bash
bash scripts/setup.sh --demo
# or configured container-first setup:
docker compose up --build -d
```
These are required future deliverables of the coding agent; this specification itself does not contain executable ERP code.

### 12.2 Staging and production

Separate dev/test/staging/prod databases, storage buckets, credentials and domains. CI on PR: frozen install, lint, typecheck, unit/integration real DB, migration test new and upgrade schema, E2E critical flows, build, scan dependencies/secrets, upload test reports. Staging deploy immutable image built from verified commit; smoke tests and restore validation, QA and owner acceptance. Production deploy explicitly approved, backup verified, migrations reviewed and backwards-compatible when possible, rollout plan, HTTPS/domain and secure secrets, monitor readiness and logs. For irreversible schema migration backup/forward-fix plan; rollback app only if schema compatible. No agent auto-deploy to live shops or live payment systems. Operator runbook for create owner securely, add branch/register/user, set prices, hardware, backup/restore, incident response, token revoke, maintenance, reconcile and contact support.

---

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

## 14. Agent execution protocol (persistent task state)

### 14.1 Before coding

1. Inspect current repository, package files, existing database/schema, instructions and git status. If blank create folder structure; if existing preserve working behavior and user changes. Read all of this file. If instructions conflict with existing code, document issue and ask for consequential choices.
2. Create `AGENTS.md` summarizing mandatory rules and linking this master specification; retain original complete spec unchanged as baseline. Create docs listed in section 2.3, ERD (Mermaid plus table dictionary), permission matrix (action-level), OpenAPI design, UI screen-to-endpoint inventory, planned ledger mapping, test cases.
3. Use `docs/TASKS.md` as persistent backlog. Each item ID e.g. P05-M05-004, dependency, scope, acceptance criteria, estimated complexity, status NOT_STARTED/IN_PROGRESS/BLOCKED/REVIEW/PASSED and evidence. `docs/PROGRESS.md` records current phase, completed verified items, tests/commands/outcome/commit, known issues, next task, pending business input; update after each meaningful slice.
4. Record assumptions and decisions in `docs/DECISIONS.md`: ID/date/topic, chosen option, rationale, scope, reversible or blocking, owner approval status, impact and follow-up. Do not silently make live-money, tax, payroll, sensitive identity, destructive or security policy decisions. Ask only necessary business clarifications; progress with configurable reversible dev defaults where safe and label them.

### 14.2 Per-module implementation loop

- Read the master module, acceptance and dependencies; create exact implementation tasks (not just screen names).
- Define schema changes/migration/indexes and test rollback/upgrade; implement domain services, transaction boundaries and constraints; implement endpoint/DTO/authorization/errors/OpenAPI; create frontend with real query/mutation and workflow; integrate permissions/ACL/mobile styles; add event and audit/report hooks; add unit/integration/E2E tests; document.
- Run lint, typecheck, relevant tests, build and regression. Fix failures; do not mark passed if test skipped or mocked away. Test real persistence and reload. On critical transaction run failure-injection and concurrency. If environment cannot run Docker/browser/hardware, report exact limitation and mark those gates pending.
- Review UI on desktop/mobile by screenshots/browser where available; fix overflow/truncated labels, keyboard navigation, undefined errors and broken controls. Never use fake charts/placeholder CRUD as complete. No invented external credentials or data.
- Update PROGRESS/TASKS/DECISIONS, docs and changelog; commit logical changes when authorized local git is available (do not force-push/deploy). Show working demo steps, evidence and next phase. Avoid irrelevant extra features or framework migration.
- If agent context resets, next session reads AGENTS.md, this specification, ROADMAP/TASKS/PROGRESS/DECISIONS, git diff/log and actual tests. Resume first unfinished dependency-ready task. Never assume prior "done" without verification.

### 14.3 Definition of Done for each requirement

Database schema/migrations applied + constraint checks; server business logic and transaction tests; API documented; real UI integrated with loading/empty/error/confirmation and mobile view; permissions tested including direct API; audit/movement/journal/notifications as applicable; print/report if required; no unsupported dummy behavior; automated tests pass; manual evidence for hardware/screen; docs and progress current; known limitations explicitly listed and approved for launch. If no access to prerequisites, state BLOCKED, not DONE. Critical business workflow cannot be accepted with unverified money/stock integrity.

---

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

## 16. Data migration and branch rollout

1. Collect existing spreadsheets/POS data only with permission: catalog/variants/IMEI, quantities/costs/location, outstanding AR/AP by document, bank/cash, chart/opening trial balance, employees, suppliers/customers. Use secure staging access and sanitized test copies. Map fields and deduplicate (phone/IMEI/SKU), detect missing costs, invalid state, duplicate IDs and inconsistent totals; never invent opening cost/balance.
2. Provide repeatable Excel/CSV templates for catalog, branch stock, individual device IDs, parties/open balances; download sample, upload preview, validation error report by row, confirm valid batch only, dedup/hash batch, approval and audit. No hidden partial imports. Correct errors then re-preview, either atomic valid batch or explicitly documented partial processing.
3. Select cutover date/time, freeze old transactions during physical count, compare branch-by-branch expected vs actual. Reconcile opening stock carrying values, AR/AP and cash/bank to accountant-approved opening GL. Preserve old history read-only or import with explicit reconciliation; never load opening and historical same movements twice.
4. Set production owner MFA, branches/register/users, scoped permissions, invoice prefix/receipt format, price lists, approval limits, bank accounts and backup. Verify printers/scanners/networks and mobile devices; train branch cashier, manager and accountant with sandbox business scenarios.
5. Pilot one representative branch for full operating cycle (purchase, sale, return, credit collection, transfer, expense, close). Record daily reconciliation with old process until owner/accountant approve cutover; parallel recording only in explicitly separate systems to avoid duplicate financial posting. Resolve P0/P1; don't expose pilot data in other branch.
6. Roll out remaining branches in controlled waves (e.g. 2, 3, 4 only as capacity allows). For each, user access test, stock count/opening, cash reconciliation, sample invoice, transfer and report verification, owner sign-off. Maintain support contact and incident rollback plan. If outage, use owner-approved manual continuity record; reconcile/import with unique refs after system online, never automatically finalize unverified offline POS.
7. After launch daily exception/reconciliation review, weekly backup/restore evidence as scheduled, monthly accounting close and patch/security check. Record release version and conduct post-launch review.

---

## 17. Owner decision register (confirm before respective live workflows)

Agent can build configurable defaults in development so work continues, but cannot claim these settings approved. Do not block all implementation waiting for noncritical decisions.

| ID | Decision required | Provisional development assumption / why |
|---|---|---|
| D01 | Legal company name, branch details/locations and whether single legal entity | One company, 10 fictitious branches; separate branch dimension |
| D02 | Central warehouse or direct branch receiving? | Location model supports both; warehouse flag off until confirmed |
| D03 | Which used/exchange, installment, repair, warranty, HR/payroll modules are required at launch? | Build enabled-by-config capabilities; UAT and activate only approved |
| D04 | Products/tracking and IMEI/serial validation standards; PTA verification procedure | Serialized phones, quantity accessories; declared/unverified PTA until real evidence |
| D05 | Actual permissions per role, owner/manager approval amounts, who can view cost/profit | Default deny sensitive cost/finance, no self-approval high-risk; thresholds config |
| D06 | Cash/credit/discount policies, due terms, cross-branch returns, refund methods | Named approved customer for credit, original branch return by default, confirm limits |
| D07 | Chart of accounts, tax invoices/rates, costing method, landed cost, HQ allocations, fiscal year | Illustrative accountant-review mapping, PKR 2-decimal, actual device cost + proposed weighted average accessories; no statutory assumption |
| D08 | Opening balances, existing system data and cutoff | Fictional seed only; production imports controlled and reconciled |
| D09 | Cash session scheduling, float handover, variance tolerance, bank/cash transfer/reconciliation | One open session per register, require approved variance policy |
| D10 | Cash, bank/wallet/card payment methods, receipt verification | Manual payment recording + reference; no live gateway or auto confirmation |
| D11 | Printer/scanner/mobile models and receipt layout | Browser 58/80mm+A4; USB keyboard scanner, test real devices |
| D12 | Internet quality, hosting/domain/storage/budget and disaster recovery targets | Online-first PWA, no offline financial posting; validate infrastructure/targets |
| D13 | Data collection/retention, use of CNIC, document/photos, staff/payroll/financing obligations | Collect minimum; no identity copies or biometric default; local qualified review |
| D14 | Company branding, UI language/receipt bilingual needs | English UI, PKR, Karachi timezone; localize-ready; confirm Urdu support/RTL if wanted |
| D15 | Numbering, invoice/credit note templates, exports/legal reporting | Configurable per branch/series; accountant verifies required fields and sequence |
| D16 | Actual uptime, access revocation, monitoring, support operator, deployment authority | Staging first, owner approval before live deploy; tested backup and restore required |

---

## 18. Final handover package and acceptance checklist

The agent must hand over a Git repository with actual working source code, not screenshots only, plus the following. Owner retains code and documented access; secrets are transferred securely outside source.

- [ ] React PWA with Admin Portal + Branch Portal only, one role-based login, installable mobile app-style view and complete responsive pages.
- [ ] NestJS API, PostgreSQL + Prisma migrations, test data seeding and reviewed diagram/data dictionary.
- [ ] All core modules M01–M17 with real UI/API/DB, enabled EXT modules E01–E06, explicit feature flags and exclusion list.
- [ ] One centralized database, strict branch access with negative tests and scoped exports/docs/sockets; no branch can read others' finance/private records.
- [ ] Inventory/IMEI movements, stock counts/transfers and valuation reconciled; no duplicate device or negative stock; payments, accounting, AR/AP, cash, returns and reports reconciled.
- [ ] Single-click commands, idempotency, concurrent checkout, atomic rollback and actual invoice/challan/receipt print tested.
- [ ] Accountants approve postings, tax rules, costing and opening balances; production seeds and default passwords absent.
- [ ] Source repository lockfile, .env.example, scripts, Docker, CI, API docs, role matrix, master specification, operation manual, deployment and restore runbook, training quick guide, changelog.
- [ ] Automated verification logs: lint/typecheck/build/unit/integration/E2E and regression pass; security and load results; no critical unverified defects; actual print/mobile test evidence.
- [ ] Backups encrypted and restore proven in isolated environment, monitoring/alerts, migration and rollback plans, HTTPS/secret handling and restricted DB.
- [ ] Actual staged deployment demonstration, pilot branch UAT, controlled other nine branch rollout with per-branch reconciliation, explicit owner approval before live use.
- [ ] Final completion report requirement IDs vs implementation file/path, test ID and evidence, missing/blocked items, release version, deployment instructions and future work. No claims of complete support for integrations not tested.

### Final instruction to the AI coding agent

Build this as a real business system using the agreed stack and scope. Work in dependency order, preserve a persistent progress record, implement domain rules before decorating screens, and never misrepresent a mock/demo or a partial module as production-ready. Treat money, stock, IMEI identity, access and audit as integrity-critical. Ask for owner/accountant decisions when a live policy is unspecified, continue safe nonblocking work in development, and require approval at production boundaries.

**The result is not "a website with dashboard cards". It is a verified two-portal multi-branch ERP, using the same data for every branch operation and owner report, with a mobile-app-like PWA.**
