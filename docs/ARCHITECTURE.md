Node 24.12, pnpm 11.25, Nest 11, Prisma 7, PostgreSQL 18 and React 19. Root dependencies, four workspace packages, Vite same-origin development proxy. See pnpm-lock.yaml for resolved versions.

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

