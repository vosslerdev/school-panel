---
title: DEAN_ADMIN (ADR-001) paused after Task 3 — how to resume
author: Kiryl
date: 2026-10-27
branch: feat/dean-admin-role
cost: { minutes: 83, tokens: 218286 }
touches:
  - CHANGELOG.md
  - nhost/migrations/1794000000000_dean_admin_role/down.sql
  - web/package.json
  - web/app/api/auth/login/route.ts
  - web/lib/session.ts
  - web/lib/jwt.ts
  - nhost/metadata/databases/default/tables/class.yaml
  - nhost/metadata/databases/default/tables/study_group.yaml
  - nhost/migrations/1794000000000_dean_admin_role/up.sql
  - scripts/apply_relationships.py
---

## Decided
- Branch `feat/dean-admin-role` (base e582352 = origin/master). ADR `docs/adr/001-dean-admin-role.md`, plan `docs/superpowers/plans/2026-10-27-dean-admin-role.md` (13 tasks, subagent-driven: implementer → spec review → quality review per task).
- Done and committed (Tasks 1-3): migration 1794000000000 (app_user.deanery_id, study_group.deanery_id nullable, role CHECK + DEAN_ADMIN⇔deanery chk), relationships study_group.deanery + class.teacher in metadata; jwt.ts Role + x-hasura-deanery-id claim with canonical fail-closed parsing; session.ts + login route carry deaneryId. CHANGELOG 1.61.0 written, version bumped.

## Tried and ruled out
- BFF-side scoping and Postgres RLS — rejected in ADR-001 (scope belongs in Hasura permissions).

## Watch out
- Next: Task 4 (DEAN_ADMIN block in scripts/apply_role_permissions.py — full code in the plan), then 5-13. Role is NOT yet usable: no permissions, no UI gates, no way to create the account.
- Task 6 must sweep beyond the plan's files: Record<Role,...> in SidebarNav.tsx:116, UserMenu.tsx:22, people-primitives.tsx:12, lib/users.ts:164, AllUsersList.tsx:203, and the ROLES array in app/(panel)/(admin)/admin/users/page.tsx:8 (silently omits DEAN_ADMIN, no type error). Wire revokeAllSessions when role/deanery of an account changes (like change-password does).
- Known state: `pnpm --dir web typecheck` shows exactly 5 collateral errors from the missing DEAN_ADMIN variants above — expected until Task 6/8.
- import-apply.ts and entities teacher-creation run via gqlAdmin (admin secret) — permissions won't scope them; BFF checks are planned (Tasks 7-8).
- An external `git checkout master` happened once mid-task (owner's other session?); repaired, master stays at e582352.
