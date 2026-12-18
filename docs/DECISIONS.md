# 2026-12-18 • all provisional, pending owner review before live use. EXT off.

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

D17 2026-12-18. Reversible development choice. Native Windows PostgreSQL 18 runs in .local/pg at port 55483 because Docker unavailable. API 31583 avoids occupied 3100. Development cookies are HTTP-only, SameSite Strict, loopback only by design. Do not expose this development system. Production remains blocked pending TLS, MFA, restricted database roles and security review.
D18 2026-12-18. Owner requested separate commits per changed project file and ongoing pushes to GitHub main. Local secrets, logs and runtime data excluded.

D19 2026-12-18. Demo-only decisions. Use branch weighted average accessories, actual-cost devices, one drawer per branch, one product per purchase bill, cash and owner-authorized named credit only. Only the owner can register a full inspected return. No automated tax, discounts, penalties, variance posting or external integration. Owner and accountant review still required for live policies.
