# Copy-paste kickoff prompt for the AI coding agent

Attach or copy the accompanying master specification into the project as `docs/MASTER_SPECIFICATION.md`. Then paste the following prompt into your coding agent (Codex, Cursor, Claude Code or similar).

---

You are my senior full-stack architect, developer, database engineer, QA and DevOps agent. I need a real production-grade mobile retail ERP for my 10 physical mobile shops.

Read **docs/MASTER_SPECIFICATION.md** in full before implementing anything. That file is the canonical requirements and acceptance contract. If it is not available, stop and ask me to attach it. Do not substitute a generic inventory dashboard.

MANDATORY: one centralized PostgreSQL database with Prisma, NestJS/Node.js TypeScript backend, one React.js + Vite TypeScript frontend with two permission-based layouts (Admin Portal for all branches; Branch Portal for each assigned branch), responsive mobile and installable PWA. No Next.js, customer app, separate staff app, e-commerce, or standalone native apps. All branch users use the same Branch Portal with permissions.

Build every CORE module and enabled EXT module in the specification. Start by inspecting the repository and preserving existing work. Create AGENTS.md, documentation, schema/ERD, permission matrix, financial posting plan, API contracts, task breakdown, decisions and verification strategy. Record pending owner decisions with safe reversible dev defaults; ask me before real-money policy, irreversible data changes, credentials, sensitive-document requirements or production deployment.

Then IMPLEMENT, not merely plan: complete phases P00–P15 in dependency order. Begin with engineering foundation, authentication/branch isolation and accounting posting foundation; then catalog/IMEI, inventory/transfers, purchases, POS/sales/returns, cash/accounts, approvals/reports, optional business workflows, mobile PWA, testing and deployment preparation. Do not stop after creating a demo UI. Continue until the next test/approval/environment blocker; if any human decision is required, state it clearly and work on safe nonblocking tasks.

Each module must have real migrations, DB constraints, transactional services, typed validated endpoints, secure branch-level/action-level authorization, functional React screens, mobile layouts, loading/error feedback, audit, integration tests and real persistence. All financial/stock commands must be atomic and idempotent. Use real PostgreSQL in integration tests. Never fake working buttons, charts, ledger or integrations, and never remove failing tests to get a green result.

Maintain docs/TASKS.md, docs/PROGRESS.md, docs/DECISIONS.md and docs/CHANGELOG.md throughout. After each coherent milestone, run lint, typecheck, unit/integration/E2E tests and build; fix errors, record commands/results, evidence, remaining issues and next tasks. Make logical local commits if repository instructions allow. Do not deploy to production or modify live business data without explicit approval.

Create working Windows/Linux setup scripts and Docker Compose so I can start the development system with one documented command after prerequisites/config. Include fictional demo data only through explicit demo seed, a secure production onboarding flow, backup/restore runbook, and staging/pilot rollout plan. Require real printer/mobile tests and accountant review before go-live.

First response: summarize the scope, inspect the workspace, write the persistent plan and decision register, identify only blocking questions, and begin implementing P01 rather than giving me another generic roadmap. Continue using the master specification as acceptance criteria.

---

## Resume prompt for the next agent session

Read AGENTS.md, docs/MASTER_SPECIFICATION.md, docs/ROADMAP.md, docs/TASKS.md, docs/PROGRESS.md and docs/DECISIONS.md. Inspect actual git status and tests, verify the last milestone, then implement the next unfinished dependency-ready task. Do not recreate existing work, mark skipped tests passed, or deploy live. Keep documentation updated. At the end show tested deliverables, blocked decisions, failures and next exact task.

## Owner's practical instructions (Roman Urdu)

1. Dono files agent ko dein. Master report repo mein save karwa dein.
2. Upar kickoff prompt paste karein. Agent ko repo par code likhne, local database/test chalane aur browser preview dikhane ka access dein.
3. Har phase ke baad working demo aur test evidence check karein. Agent session band ho jaye to resume prompt paste karein.
4. Accountant se costing, tax, opening balances aur financial reports verify karwa lein. Production deployment pehle ek branch mein pilot karein.
5. Single-click setup aur billing **software ban jane ke baad** actual tested functions honge. In documentation files ko dene se software automatically install nahi ho jata.
