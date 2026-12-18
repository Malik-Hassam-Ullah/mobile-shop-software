Development only. No public deployment. See README.md for implemented commands. Docker smoke test remains pending.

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

