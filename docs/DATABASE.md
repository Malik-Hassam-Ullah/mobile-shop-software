# Target ERD
```mermaid
erDiagram
 Organization ||--o{ Branch : owns
 Branch ||--o{ Assignment : grants
 User ||--o{ Assignment : holds
 User ||--o{ Session : starts
 Branch ||--o{ Location : contains
 Location ||--o{ Movement : records
 Variant ||--o{ Movement : tracks
 Variant ||--o{ Device : identifies
 Device ||--|{ Identifier : uses
 Branch ||--o{ Invoice : issues
 Invoice ||--|{ SaleLine : contains
 Invoice ||--o{ Allocation : receives
 Payment ||--o{ Allocation : funds
 Journal ||--|{ Line : balances
 Account ||--o{ Line : classifies
 Branch ||--o{ Line : attributes
```
Field dictionary and constraints follow §8.2 below. Prisma schema records implemented subset.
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
