---
title: "Orientation: nm is a university attendance system; docs are the source of truth"
author: Kiryl
date: 2026-10-27
branch: master
cost: { minutes: 1, tokens: 16787 }
touches:
  - README.md
  - CHANGELOG.md
  - AGENTS.md
  - CLAUDE.md
  - docs/backlog/006-smoke-tests.md
  - START HERE.txt
---

## Decided
- nm = attendance tracking for a university (corporate email domain @vsu.by). Monorepo: `web/` (Next.js 15 + React 19 admin/teacher panel, BFF pattern — browser only hits Next route handlers, never GraphQL directly), `mobile/` (Expo teacher client, Ed25519 device binding, signed /api/teacher calls), `nhost/` (Postgres + Hasura for metadata only + Constellation 0.7.1 for client GraphQL), `scripts/` (Python ops: deploy_stand.py one-shot stand deploy, seed_demo_data.py, metadata apply/export).
- Fastest orientation path: `trail map` + README.md + head of CHANGELOG.md. AGENTS.md (41k) is the deep rules doc; don't read it whole for an overview.
- Sources of truth: DB schema = nhost/migrations; table permissions = nhost/metadata; project rules and dated "owner decision" entries = AGENTS.md + CHANGELOG.md. Roles ADMIN/TEACHER only — students have no accounts (owner decision 2026-10-15).
- All docs and user communication are in Russian.

## Tried and ruled out
- Root CLAUDE.md is a stale App Designer installer artifact (dated Oct 3); the `app-designer/` folder it references no longer exists. Ignore it for project work — AGENTS.md governs.

## Watch out
- No automated tests in web/ (lint + typecheck only); smoke tests are only a backlog draft (docs/backlog/006-smoke-tests.md).
- Owner decisions are dated and treated as binding — check CHANGELOG/AGENTS.md before reversing anything (e.g. login codes removal, no student logins).
