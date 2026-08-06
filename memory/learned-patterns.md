# Learned Patterns
<!-- Updated by self-learning skill -->
<!-- Last updated: 2026-08-06 -->

## Naming Conventions
TypeScript files use kebab-case names; React components and exported functions use PascalCase/camelCase. Prisma models use PascalCase and fields use camelCase.

## Code Organization
Next.js App Router pages live under `app/`, ERP pages are grouped under `app/(erp)/`, API handlers under `app/api/`, and reusable UI under `components/`.

## Error Handling
API handlers validate request bodies with Zod and return JSON error responses with HTTP status codes. Authenticated pages rely on cookie session helpers and route protection.

## Testing Approach
No automated test files or test script were found in the initial project scan. The package exposes type-check and build validation scripts.

## Dashboard Reference Review — 2026-08-06
The supplied reference image represents a different dashboard composition than the current implementation: KPI cards remain comparable, but the reference centers a radial seven-day machine-fleet visualization with a right-side insight rail, while the current page renders machine cards followed by trend, aging, and audit sections. Treat the supplied image as the dashboard visual target unless the user says otherwise.
