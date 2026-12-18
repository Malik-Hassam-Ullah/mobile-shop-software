# Mobile Shop ERP

Development only. Read [current verification](docs/PROGRESS.md) and the [contract](docs/MASTER_SPECIFICATION.md) before using this repository. Never load actual shop data or expose development servers publicly.

[Walk through a cash sale, return, collection, transfer and register close](docs/SHOP_GUIDE.md).

## Local PostgreSQL 18 on Windows

Use Node 24.12, pnpm 11.25.0 and PostgreSQL 18 installed in Program Files. From PowerShell 7 in this folder, with ports 55483, 5173 and 31583 free, run `./scripts/setup.ps1 -Native -Demo`. Omit -Demo for an empty system. Equivalent manual steps follow.

```powershell
./scripts/local-test.ps1
pnpm install --frozen-lockfile
pnpm generate
pnpm db:migrate
pnpm db:seed:demo
pnpm dev
```

The first script starts a separate loopback cluster under .local/pg and creates erp_dev and erp_test. It preserves any existing .env. Verify .env targets these databases. To stop this cluster use `& 'C:\Program Files\PostgreSQL\18\bin\pg_ctl.exe' stop -D .local/pg` after exiting the app.

Visit http://127.0.0.1:5173 and enter the generated password in .local/demo.txt with one of these combinations.

| Branch | Role | Email or username |
|---|---|---|
| All branches | Administrator (Owner) | owner@demo.example or owner |
| B01 · Demo Shop 1 | Branch Manager | b01@demo.example or b01 |
| B02 through B10 | Branch Manager | Matching b02 through b10 |

The owner can also select one shop to restrict the session to that branch. Sign out to switch. After upgrading, run the explicit demo seed once to add missing fictional email addresses to existing demo accounts. Previous sessions require a new sign-in.
 Check the ten branches as owner, open a branch, reload, sign out and compare with b01. No real customer or account information is required. Check /api/v1/health/ready and /api/docs-json via the same origin.

## Compose alternative (validation pending)

Use a clean checkout with Docker Compose v2. Copy .env.example to .env and replace all CHANGE_ME occurrences locally with the same random 32-byte hex value. Use PowerShell 7 `./scripts/setup.ps1 -Demo` or `bash scripts/setup.sh --demo`. Omit the demo flag for a blank database. The setup scripts run Postgres on port 55484 and start the development app on the host. Alternatively run `docker compose up --build -d` to start everything without demo data. Inspect with `docker compose ps` and `docker compose logs`. Stop using `docker compose stop`. Preserve volumes.

## Verification

Stop the dev app first. The integration suite migrates a dedicated local erp_test and rotates fictional fixture passwords. E2E runs in erp_test, reuses the fictional demo password for test logins and requires the local developer demo seed and Edge or `pnpm exec playwright install chromium`. Use `pnpm verify`. The Windows local cluster additionally supports `./scripts/db-check.ps1` to apply SQL and test constraints inside a rolled-back schema.

No production onboarding or live posting is enabled. See docs/DECISIONS.md before advancing to a pilot.




