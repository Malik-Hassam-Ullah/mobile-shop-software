Current routes under /api/v1 are GET health/live, health/ready, auth/me, branches, branches/:id and POST auth/login, auth/refresh, auth/logout. Supply Origin matching APP_ORIGIN and X-ERP header value 1 for writes. GET auth/options exposes only active branch names and codes and role names for the single business. POST auth/login requires branch (code or *), role (exact name), login (username or email) and password. Only branches.all can request *. Invalid assignments return the same 401 as incorrect credentials. GET auth/me includes branch (code or null for company). Login options never grant authorization. Use cookies for subsequent requests. Branch filters support q, branchId, page and pageSize. All additional resources below are planned.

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



## Retail slice
GET /api/v1/retail provides an authenticated snapshot for the selected scope including the catalog, balances, devices, permitted documents, register sessions and ledger. Cost and accounting fields are permission gated. The pilot must replace whole-scope reads with bounded projections.
POST /api/v1/retail takes Idempotency-Key (UUID) and an action defined in packages/contracts/retail.ts. Payload branchId must match the session or be an active shop in the owner organization. POST returns the result id. A replay returns the same result. A changed payload returns 409. No command is queued offline. GET and POST /api/v1/access and POST /api/v1/auth/password use packages/contracts/access.ts. Company-level administration requires unrestricted admin access. A password change revokes all sessions.
