# Decisions Log
<!-- Updated by self-learning skill -->
<!-- Last updated: 2026-08-06 -->

## 2026-08-06: Local database bootstrap fallback
**Decision:** Keep the existing Prisma/SQLite configuration and bootstrap the local schema from Prisma-generated SQL because `prisma db push` returned a blank schema-engine error on Windows.
**Context:** `prisma validate`, `prisma generate`, and the schema-engine executable worked, but `db push` failed with both Prisma 6.19.3 and an isolated Prisma 6.12.0 CLI invocation.
**Rationale:** This preserved the project schema without changing application code; the seeded login and authenticated dashboard then worked.
**Alternatives considered:** Relative vs absolute SQLite paths, different Prisma CLI version, and running Next.js without database initialization.

## 2026-08-14: Dedicated BOM & Recipes workflow
**Decision:** Add a native BOM & Recipes workspace before MRP in the planning navigation.
**Context:** Planners need multiple formulations per polymer grade, row-level material substitution, live cost comparison, and explicit version approval.
**Rationale:** Recipe authoring is master-data work, while MRP is an execution calculation. Keeping them separate preserves clarity. The first iteration is a seeded frontend prototype; persistence and actual MRP consumption are deferred.
**Alternatives considered:** Editing recipes inside MRP and using a static embedded HTML workspace.
