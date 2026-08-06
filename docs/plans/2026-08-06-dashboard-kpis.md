# Dashboard KPI Strip Implementation Plan

**Goal:** Rebuild the top dashboard KPI area to match the supplied HTML reference while keeping all four values and subtitles live from the existing Prisma aggregation.

**Architecture:** Keep data aggregation in `app/(erp)/dashboard/page.tsx`. Add a small pure KPI view-model helper for testable labels/value formatting, and a dedicated presentational component for the reference panel, cards, icon washes, badge, typography, and responsive grid. Leave the reusable MRP `StatCard` component unchanged.

**Approach:** Translate the supplied HTML/CSS into scoped React/Tailwind markup. This is the recommended approach because it preserves live ERP data, avoids copying a standalone document/global CSS block, and limits the visual change to the dashboard KPI strip.

## Alternatives considered

### Recommended: Dedicated live-data KPI component

- **Pros:** Exact visual scope, testable data contract, no effect on other `StatCard` consumers.
- **Cons:** Adds one small component and view-model helper.
- **Risk:** Low; existing dashboard queries already provide all required values.

### Extend the shared `StatCard`

- **Pros:** Fewer files.
- **Cons:** The pasted reference changes the surrounding panel/header as well as card styling, and MRP cards could be unintentionally restyled.
- **Risk:** Medium due to cross-page visual regressions.

### Paste the standalone HTML/CSS

- **Pros:** Fast initial copy.
- **Cons:** Static values, duplicated global styles, and no React/data integration.
- **Risk:** High for a live ERP dashboard.

## Tasks

### Task 1: Define and test the KPI view model

**Files:**
- Create: `C:/Users/vibha/Downloads/polyflow-erp-main/polyflow-erp-main/lib/dashboard-kpis.ts`
- Test: `C:/Users/vibha/Downloads/polyflow-erp-main/polyflow-erp-main/tests/dashboard-kpis.test.ts`

**Steps:**
1. Write a failing test for the four exact labels, units, subtitles, and the zero-output badge.
2. Run `npm test` and confirm it fails because the helper is missing.
3. Implement the minimal helper and run the full test suite.

**Verification:** `npm test`

### Task 2: Build and integrate the KPI presentation

**Files:**
- Create: `C:/Users/vibha/Downloads/polyflow-erp-main/polyflow-erp-main/components/executive-dashboard-kpis.tsx`
- Modify: `C:/Users/vibha/Downloads/polyflow-erp-main/polyflow-erp-main/app/(erp)/dashboard/page.tsx`

**Steps:**
1. Render the reference panel header, four responsive cards, icon washes, labels, values, subtitles, and conditional monthly-output badge.
2. Keep semantic section/header/article markup and retain live values from the dashboard page.
3. Replace only the existing dashboard `PageHeader` plus KPI grid; leave the machine fleet and lower sections unchanged.

**Verification:** `npm test` and `npm run typecheck`

### Task 3: Production validation

**Files:** No additional source files.

**Steps:**
1. Run the full test suite, TypeScript check, and production build after the final change.
2. Review the changed files for accidental static/sample content or shared-card regressions.

**Verification:** `npm test`, `npm run typecheck`, and `npm run build`
