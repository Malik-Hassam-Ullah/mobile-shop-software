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
Owner branches.read all organization, manager branches.read assigned only. All other actions require explicit grants.

Login context must match the current role and an active assigned branch. A user with branches.all may choose a single active branch in the organization or company access. Selecting a single branch also restricts an owner. Refresh and protected reads recheck assignment, active status and role ID. Permission changes apply on each read. Pre-login options include branch codes, names and role labels only.
