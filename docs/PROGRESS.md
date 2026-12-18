# 2026-12-18 verification

P00 documented. P01 local Windows development path verified. Docker Desktop and docker CLI unavailable, so Compose setup, Linux, fresh clean clone and CI still require evidence. P02 and P03 partial. P04 onward pending.

- Node 24.12, pnpm 11.25, PostgreSQL 18 on loopback port 55483. Separate erp_dev and erp_test. No live database.
- pnpm install --offline --frozen-lockfile passed from local cache. Registry timeout recovered. Fixed Swagger 12 peer conflict with 11.4.8. pnpm peers check reported no issues. Two deprecated transitive packages reported during install. Dependency security review pending.
- scripts/db-check.ps1 applied both migrations under rollback. Rejected cross-org scope, duplicate branch, audit deletion, locked period, unbalanced posting and posted update. Balanced sample accepted. SQL constraints are only the first part of T20.
- pnpm verify passed locally including generation, ESLint, strict TypeScript, 1 Jest unit, 1 Vitest unit, 3 real PostgreSQL integration tests, build and 5 Edge viewport tests. Vite emitted use-client directive warnings from dependencies. Resolved initial port collision by moving API to 31583 and excluded generated dist from lint.
- Owner sees ten shops. B01 and B02 managers see their own shop. Other branch detail returns 404 and filtered list is empty. Invalid login, missing origin, disabled user, logout, stale token replay and permission withdrawal covered. No refresh attempts after logout. Screenshots saved locally to test-results for 360/390/768/1024/1440 widths. Actual phone and printer verification pending.
- ./scripts/setup.ps1 -Native -Demo rerun preserved existing organization, no pending migrations, readiness ok and login returned HTTP 200 on 127.0.0.1 port 5173. Stop app before rerunning browser tests.
- Next P02-M02-002 session listing and revocation. Validate Compose on Docker host when available. D01–D16 pending before relevant live policies. No production deployment, transaction entry, stock, billing or accounting UI available.

## Branch and role sign-in
Migration 003 applied locally, explicit demo seed preserved existing organization and passwords and added fictional email aliases. pnpm verify passed with 2 unit tests, 5 PostgreSQL API tests, 5 Edge tests (360, 390, 768, 1024, 1440), lint, types and build. Tested denial of wrong branch and role, owner scoping after refresh, password toggle and both login identifiers. Screenshots under test-results/portal-portal-at-*/login.png are local. Sign in again after migration. MFA and recovery remain pending.
