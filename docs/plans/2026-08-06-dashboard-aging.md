# Dashboard Aging Workbench Implementation Plan

**Goal:** Replace the dashboard’s two simple aging cards with the supplied interactive Inventory Ageing and Financial Ageing workbench while keeping the rows and totals live.

**Architecture:** Keep Prisma access and server-side normalization in `app/(erp)/dashboard/page.tsx`. Add a pure aging-band helper for deterministic bucket grouping, and add a client presentation component for tabs, view toggles, bucket selection, summaries, and scrollable tables. The component will receive normalized inventory, debtor, and purchase-order rows; it will not contain database calls or copied sample data.

**Approach:** Translate the attached HTML structure and visual tokens into scoped React/Tailwind markup. Use the existing inventory lots and customer-credit models, and represent creditor data from open/partially received purchase orders because the schema has no separate supplier-invoice model. This preserves the requested UI while keeping the dashboard truthful to the current data model.

## Alternatives considered

### Recommended: Live React workbench with normalized rows

- **Pros:** Preserves interactivity and accessibility, uses live ERP data, keeps the page server/client boundary clear, and is testable without rendering the whole dashboard.
- **Cons:** Requires a new client component and an explicit creditor mapping from purchase orders.
- **Risk:** Medium; the visual surface is broader than the existing cards.

### Static HTML/CSS copy

- **Pros:** Fast visual duplication.
- **Cons:** Includes sample inventory/financial values, duplicates document-level CSS, and cannot stay synchronized with ERP data.
- **Risk:** High.

### Reuse the existing `AgingBreakdown`

- **Pros:** Minimal code changes.
- **Cons:** It cannot represent tabs, row tables, value/quantity toggles, or bucket selection without overloading the simple chart component.
- **Risk:** Medium-high for maintainability.

## Tasks

### Task 1: Define and test aging-band grouping

**Files:**
- Create: `C:/Users/vibha/Downloads/polyflow-erp-main/polyflow-erp-main/lib/dashboard-aging.ts`
- Test: `C:/Users/vibha/Downloads/polyflow-erp-main/polyflow-erp-main/tests/dashboard-aging.test.ts`

**Steps:**
1. Write one failing test for the reference inventory and financial age bands.
2. Run `npm test` and confirm the missing helper causes the expected failure.
3. Implement the minimal band definitions and summary helper.
4. Run the full test suite.

**Verification:** `npm test`

### Task 2: Build the aging workbench component

**Files:**
- Create: `C:/Users/vibha/Downloads/polyflow-erp-main/polyflow-erp-main/components/executive-dashboard-aging.tsx`

**Steps:**
1. Render the two reference-inspired cards with accessible headings, pills, tabs, chips, view toggles, age-band meters, summaries, and inline tables.
2. Add client state for inventory type, financial type, metric toggles, and selected bands.
3. Keep empty states and responsive horizontal scrolling for dense bucket/table content.
4. Run the full test suite and typecheck.

**Verification:** `npm test` and `npm run typecheck`

### Task 3: Normalize live data and integrate the component

**Files:**
- Modify: `C:/Users/vibha/Downloads/polyflow-erp-main/polyflow-erp-main/app/(erp)/dashboard/page.tsx`

**Steps:**
1. Expand inventory selection with material/rack/value fields and include active grades for finished-goods valuation.
2. Include all open customer credits and open/partially received purchase orders for financial rows.
3. Replace the existing `AgingBreakdown` grid with `ExecutiveDashboardAging` and remove obsolete aging aggregation/imports.
4. Preserve trend charts, the machine fleet, and audit activity below it.

**Verification:** `npm run typecheck` and `npm run build`

### Task 4: Browser/runtime verification

**Files:** No additional source files.

**Steps:**
1. Load `/dashboard` and verify both cards render with live totals and rows.
2. Verify tabs, metric toggles, and bucket filtering update the visible summaries/table without navigation.
3. Verify no console errors and the cards stack responsively.

**Verification:** Browser smoke check plus `npm test`, `npm run typecheck`, and `npm run build`.
