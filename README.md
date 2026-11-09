# Attendance Management System

A web and mobile system for managing university class attendance. Teachers maintain their schedules and mark attendance, while administrators manage academic data, access, imports, and reports. Students have academic profiles but no user accounts.

This README is a developer guide to the current repository: architecture, local setup, roles, main workflows, and verification commands.

## Features

### Teachers

- Personal dashboard, calendar, class planning, and schedule.
- Attendance marks: present, late, or absent.
- Subject management and read-only absence reports by subject and group.
- Reports across all academic groups and all student absences, including other teachers' classes.
- Curator tools for assigned groups: add, edit, archive, and restore students.
- Read-only archive of graduated groups with each student's full absence history.
- Profile, colleagues, reminders, knowledge base, and support tickets.
- Excel/CSV report export and printable attendance registers.

### Administrators

- CRUD for teachers, students, groups, disciplines, classes, departments, and deaneries, with search, filters, and pagination.
- Excel schedule import with preview, validation, duplicate detection, and creation of missing groups, disciplines, and teachers.
- Class editing and teacher substitution with a mandatory reason.
- Access keys, account management, mobile device binding, audit log, and support alerts.
- Group graduation and student archiving without deleting attendance history.
- Configurable dashboards, service health, PostgreSQL metrics, and error widgets.

### Mobile application

- Teacher schedule focused on the current or next class.
- Attendance register for a selected class.
- Subject and student absence reports.
- Teacher profile editing and secure device unbinding.

## Architecture

- **Web:** Next.js 15 App Router, React 19, TypeScript, Tailwind CSS 4, shadcn/ui.
- **BFF:** Next.js route handlers in `web/app/api`. The browser calls the BFF rather than GraphQL directly, so server secrets never reach client code.
- **GraphQL:** Nhost Constellation 0.7.1 serves application traffic at `/v1/graphql`.
- **Metadata:** Hasura manages tables, relationships, and role permissions. Hasura is not the application API.
- **Database:** PostgreSQL 18, with versioned migrations in `nhost/migrations`.
- **Mobile:** Expo 57, React Native, React Navigation, and Expo SecureStore.
- **Identity:** Local email/password and teacher access-key authentication, with optional Zitadel OIDC SSO.
- **Files:** RustFS S3-compatible storage for avatars, with a local filesystem fallback.
- **Realtime:** Server-sent events from the BFF (`GET /api/tickets/stream`) deliver instant support-ticket updates; there is no separate realtime service (ADR-003).

```text
Browser ── cookies/JWT ──> Next.js BFF ── Bearer JWT ──> Constellation ──> PostgreSQL
Browser <── SSE (ticket events) ── Next.js BFF
Mobile  ── Ed25519 + nonce ──> Next.js BFF ── scoped request ──> Constellation

Hasura ── authors metadata and permissions ──> shared PostgreSQL metadata
Zitadel ── optional OIDC identity ──> Next.js BFF
RustFS ── avatar objects ──> Next.js avatar route
```

Authorization is enforced primarily by Hasura role permissions in Constellation. Mobile requests use server credentials only after the BFF verifies the device signature and derives the teacher scope from the device binding.

## Repository layout

- `web/` — web client, BFF routes, server-side business logic, and UI components.
- `mobile/` — Expo teacher application.
- `nhost/migrations/` — PostgreSQL migrations with `up.sql` and `down.sql`.
- `nhost/metadata/` — tracked tables, relationships, and role permissions.
- `scripts/` — deployment, metadata, permissions, user creation, and demo-data scripts.
- `docs/adr/` — architecture decision records.
- `docs/backlog/` — known follow-up tasks prepared as GitHub issues.
- `samples/` — sample schedule workbook for import testing.
- `AGENTS.md` — project requirements, constraints, and development rules.
- `CHANGELOG.md` — release history and current changes.

## Requirements

- Docker with Docker Compose.
- Node.js 22 and pnpm 11 for the web client, matching CI.
- npm and Node.js for the mobile client.
- Python 3 for deployment and metadata scripts.
- Expo Go, an iOS simulator, or an Android emulator for mobile development.

## Local setup

1. Create local environment files:

   ```bash
   cp .env.example .env
   cp web/.env.example web/.env.local
   ```

   Keep `JWT_SECRET` identical in both files. Set `GRAPHQL_ADMIN_SECRET` in `web/.env.local` to the same value as `NHOST_ADMIN_SECRET` in the root `.env`. Replace development secrets before deploying anywhere shared.

2. Start the backend services:

   ```bash
   docker compose up -d
   ```

3. Apply migrations, metadata, relationships, and permissions. To include demo data, omit `--no-seed`; the seed script will ask for a shared demo password:

   ```bash
   python3 scripts/deploy_stand.py --no-seed
   ```

4. Install dependencies and enable the pre-commit checks:

   ```bash
   pnpm --dir web install
   bash scripts/setup_hooks.sh
   ```

5. If you used `--no-seed`, create an administrator. The script prompts for a password:

   ```bash
   python3 scripts/create_user.py --email admin --role ADMIN
   ```

6. Start the web client:

   ```bash
   pnpm --dir web dev
   ```

   Open `http://localhost:3000`.

### Local services

| Service | Address | Purpose |
| --- | --- | --- |
| Web client | `http://localhost:3000` | UI and BFF |
| Constellation | `http://localhost:8000` | Application GraphQL API and playground |
| Hasura | `http://localhost:8080` | Metadata console only |
| PostgreSQL | `localhost:5432` | Application and metadata database |
| Zitadel | `http://localhost:8099` | Optional OIDC provider and console |
| RustFS API | `http://localhost:9000` | S3-compatible object storage |
| RustFS console | `http://localhost:9001` | Storage administration |

Do not run `nhost up`: the project intentionally uses the smaller Docker Compose stack instead of the full Nhost development platform.

## Mobile development

Install dependencies and start Expo, pointing the application at the web BFF:

```bash
cd mobile
npm install
EXPO_PUBLIC_API_URL=http://<LAN-IP>:3000 npx expo start
```

- For a physical device, use the computer's LAN IP on the same network.
- For an Android emulator, use `http://10.0.2.2:<web-port>`.
- `mobile/src/config.ts` falls back to `http://localhost:3100` when `EXPO_PUBLIC_API_URL` is not set, so set the variable explicitly if the web client uses another port.
- Port `8081` is reserved for Expo/Metro; backend services must not occupy it.

To bind a device, an administrator creates an invitation on `/admin/devices` and gives the teacher the six-digit code. The application generates an Ed25519 key pair, stores the private key in the operating system's secure storage, and sends only the public key to the server. The invitation is single-use and expires after 15 minutes.

Every subsequent mobile request includes a timestamp and a random nonce in the signed payload. The BFF accepts a five-minute timestamp window and stores nonce hashes temporarily to reject replayed requests.

## Roles and authentication

| Role | Access |
| --- | --- |
| `ADMIN` | Global administration and access to teacher workspaces. The system allows at most five global administrator accounts. |
| `TEACHER` | Web and mobile teacher workflows. Reads all groups and absence reports required by the specification; writes only within assigned classes, subjects, profile, and curated groups. |
| `DEAN_ADMIN` | Full administration within one deanery: academic data, own profile, users, alerts, audit, devices, access keys, and accounts. Cannot create global administrators or access other deaneries. |
| Students | No login, email, password, or `STUDENT` role. Student profiles are managed by administrators and curators. |

### Web sessions

- The BFF issues a 15-minute HS256 access JWT and an opaque refresh token.
- Both tokens are stored in HTTP-only cookies.
- Only the SHA-256 hash of a refresh token is stored in the database.
- Refresh tokens rotate on every renewal, and sessions can be revoked.
- Passwords use scrypt; login and binding endpoints have brute-force limits.

### Teacher access keys

Teachers can sign in with an access key instead of a password:

- Administrators issue keys on `/access-keys`; new teacher accounts receive an initial key automatically.
- A key is displayed once, stored only as a SHA-256 hash, and remains valid for 30 days.
- Reissuing or revoking a key invalidates the previous one.
- A key grants only the `TEACHER` role.
- Teachers can set or change their own password in their profile.

The default account email domain is `@vsu.by`. Account-creation forms append it when only a mailbox name is entered; an explicitly supplied domain is preserved. The login page always requires the full email address.

### Zitadel SSO

SSO is optional and appears on the login page only when the `ZITADEL_*` web environment variables are configured. Register a confidential web application in Zitadel with authorization code flow, PKCE S256, and the redirect URI from `web/.env.local`.

SSO matches users by exact email against an existing application account; it does not create accounts automatically. Local passwords and teacher access keys remain available. Zitadel RP-initiated logout is still in the backlog.

## Main web routes

- `/` — administration overview.
- `/teachers`, `/students`, `/groups`, `/disciplines`, `/classes` — academic data management.
- `/departments`, `/deaneries` — organizational structure.
- `/admin/import` — Excel schedule import.
- `/workspace`, `/calendar`, `/planning`, `/absences` — teacher dashboard and class workflows.
- `/teacher/subjects`, `/teacher/students`, `/teacher/curator`, `/teacher/archive` — teacher reports, curation, and the graduated-groups archive.
- `/admin/users`, `/access-keys`, `/admin/devices` — accounts and access management.
- `/admin/audit`, `/alerts` — audit log and support alerts.
- `/teacher/profile`, `/help` — personal profile and knowledge base.

## Database and metadata workflow

The preferred way to initialize or repair a local stand is:

```bash
python3 scripts/deploy_stand.py --no-seed
```

To apply a migration manually:

```bash
docker exec -i nm-postgres-1 psql -U postgres -d postgres -v ON_ERROR_STOP=1 \
  < nhost/migrations/<version>/up.sql
```

After changing tables or metadata, restore permissions and relationships, then export metadata while the stack is running:

```bash
python3 scripts/apply_role_permissions.py && python3 scripts/apply_admin_permissions.py \
  && python3 scripts/apply_relationships.py && python3 scripts/export_metadata.py
```

Check that the files match the live Hasura metadata:

```bash
python3 scripts/apply_metadata.py --check
```

Treat `nhost/metadata` as the source of truth. Do not re-track tables casually in the Hasura console: re-tracking can remove role permissions and relationships.

## Demo data

```bash
python3 scripts/seed_demo_data.py --dry-run
python3 scripts/seed_demo_data.py
python3 scripts/seed_demo_data.py --reset
```

The deterministic seed creates deaneries, departments, teachers, groups, students, disciplines, eight weeks of historical classes, two weeks of upcoming classes, and attendance marks. It stops instead of duplicating an existing demo dataset. Useful options include `--students-per-group`, `--weeks`, `--seed`, and `--password`.

## Vercel deployment

The repository includes `web/vercel.json` with the Next.js framework, `pnpm install --frozen-lockfile`, and `pnpm build`. In the Vercel project settings, keep **Root Directory** set to `web` and leave **Include files outside the root directory in the Build Step** enabled: the dashboard reads the current release version from the repository-root `CHANGELOG.md`.

Vercel deployments automatically use the autonomous demo session through the system variable `VERCEL=1`; no local database or application secrets are required for this demo. Demo mutations remain in memory and may reset between serverless invocations. Each push to the connected Git branch triggers a new deployment with the committed version.

## Verification

Run the standard web checks before considering a change complete:

```bash
pnpm --dir web check
pnpm --dir web build
python3 scripts/apply_metadata.py --check
```

For the mobile client:

```bash
cd mobile
npx tsc --noEmit
npx expo lint
```

The pre-commit hook and GitHub Actions run `pnpm check` for the web client. There is currently no automated application test suite; critical API and role scenarios are verified manually. The smoke-test proposal is in `docs/backlog/006-smoke-tests.md`.

## Current development status

- The web package version is `1.96.2`.
- The main teacher and global-administrator workflows are implemented.
- The `DEAN_ADMIN` role is under active implementation on the `feat/dean-admin-role` branch. It includes deanery-scoped academic administration, own profile, users, alerts, audit, devices, access keys, accounts, scoped Excel import, and creation of deanery administrators.
- Deanery assignment on groups is temporarily nullable during migration. The second phase must make it mandatory after existing groups are assigned.
- Demo deanery administrators and the remaining end-to-end rollout checks are tracked in `docs/adr/001-dean-admin-role.md` and `docs/superpowers/plans/2026-10-27-dean-admin-role.md`.
- Additional known work is tracked in `docs/backlog/`: automated smoke tests, database backups, log cleanup, report periods, class archiving, bulk graduation, destructive student deletion, and Zitadel RP-logout.

Constellation 0.7.1 is still alpha software and differs from Hasura in several operators and return shapes. The verified limitations and required query conventions are documented in `AGENTS.md`.

## Project conventions

- Follow the requirements and architectural decisions in `AGENTS.md` and `docs/adr/`.
- Record functional, behavioral, API, schema, configuration, and relevant documentation changes in `CHANGELOG.md`.
- Bump `web/package.json` and the current changelog version for functional changes.
- Run `pnpm --dir web check` after every web change; the configured Git hook and CI enforce it.
