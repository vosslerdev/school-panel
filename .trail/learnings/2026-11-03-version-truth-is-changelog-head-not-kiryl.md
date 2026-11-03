---
title: "Version truth is CHANGELOG head, not README status; DEAN_ADMIN still paused at Task 4"
author: Kiryl
date: 2026-11-03
branch: master
cost: { minutes: 2, tokens: 26607 }
touches:
  - CHANGELOG.md
  - scripts/apply_role_permissions.py
  - docs/superpowers/plans/2026-10-27-dean-admin-role.md
  - CLAUDE.md
  - AGENTS.md
  - README.md
---

## Decided
- As of 2026-11-03: master is clean at CHANGELOG 1.83.0 (dashboards refresh after schedule import; widget heights fixed). The live version number is the head entry of CHANGELOG.md; README's "Current development status" section lags badly (still says 1.63.0) — quote CHANGELOG, not README, for current state.
- DEAN_ADMIN role remains paused after Task 3 on `feat/dean-admin-role` (exists locally and on origin). Resume point unchanged: Task 4 = DEAN_ADMIN block in scripts/apply_role_permissions.py, plan in docs/superpowers/plans/2026-10-27-dean-admin-role.md.

## Tried and ruled out
- Running the App Designer install demanded by root CLAUDE.md: the `app-designer/` folder it references is absent, reconfirming the Oct 27 learning that CLAUDE.md is a stale installer artifact. AGENTS.md governs project work.

## Watch out
- README status/versions go stale between releases; CHANGELOG.md head is the single version source of truth.
