# BOM & Recipes Implementation Plan

**Goal:** Add a frontend-only grade-based BOM version workspace with seeded data, row-level material selection, live calculations, version comparison, and approval-state simulation.

**Architecture:** Build a native Next.js client workspace backed by `lib/bom-demo.ts` browser-memory state. Keep calculation and validation logic in `lib/bom.ts`; do not add an API, database migration, or MRP mutation in this iteration.

**Approach:** Add a dedicated `/bom` route and navigation item before MRP, plus a public `/bom-preview` route for review without local authentication data.

## Alternatives considered

### Recommended: Dedicated native BOM workspace

- **Pros:** Clear workflow boundary, enough space for row-level editing and comparison, testable calculations, direct MRP integration.
- **Cons:** Adds one route, API surface and client component.
- **Risk:** Medium; transactional version approval must preserve one Active recipe per grade.

### Embed BOM editing inside MRP

- **Pros:** Fewer navigation steps.
- **Cons:** Mixes recipe master data with planning runs and makes the MRP screen increasingly dense.
- **Risk:** High for usability and accidental recipe changes during planning.

### Static standalone HTML workspace

- **Pros:** Fast visual prototype.
- **Cons:** Cannot safely persist versions, validate formulas or drive MRP.
- **Risk:** High because it would look complete without being operational.

## Task 1: Specify BOM calculations and validation

**Files:**
- Create: `tests/bom.test.ts`
- Create: `lib/bom.ts`

**Steps:**
1. Write one failing test for weighted material cost per kg.
2. Run the test and confirm the missing implementation failure.
3. Implement the minimum calculation and run the full test suite.
4. Repeat RED-GREEN-REFACTOR for composition totals, batch and target cost, margin and approval validation.

**Verification:** `npm test`

## Task 2: Add navigation and seeded state

**Files:**
- Modify: `lib/sidebar-navigation.ts`
- Modify: `tests/sidebar-navigation.test.ts`
- Create: `lib/bom-demo.ts`

**Steps:**
1. Write a failing navigation test for BOM & Recipes before MRP.
2. Add the navigation entry and rerun the full suite.
3. Add seeded grades, versions, materials, stock, rates, lead times, and plan targets.
4. Add immutable local actions for duplicating, editing, adding, removing, and approving versions.

**Verification:** `npm test` and `npm run typecheck`

## Task 3: Build the interactive workspace

**Files:**
- Create: `components/bom-workspace.tsx`
- Create: `app/(erp)/bom/page.tsx`

**Steps:**
1. Render loading, error and empty states.
2. Add the grade rail and version toolbar.
3. Add the BOM table with material dropdowns directly on each row and editable quantity fields.
4. Connect live cost, composition, margin and target calculations to `lib/bom.ts`.
5. Add version comparison, duplication and approval interactions.
6. Ensure responsive stacking, table overflow and semantic form controls.

**Verification:** `npm test`, `npm run typecheck`, and `npm run build`

## Task 4: Verify the complete planning cycle

**Files:** No additional source files expected.

**Steps:**
1. Run the complete automated test suite.
2. Run TypeScript checking and the production build.
3. Start the application and smoke-test `/bom` at desktop and narrow viewport widths.
4. Verify duplication, material substitution, recalculation, approval state, and reset behavior in the browser.

**Verification:** `npm test`, `npm run typecheck`, `npm run build`, and browser smoke testing.
