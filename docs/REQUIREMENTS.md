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
