# Replace Dashboard Machine Fleet Section

**Goal:** Replace the current dashboard machine-card grid with the supplied HTML reference’s full machine-fleet section: radial seven-day wheel, status legend, weekly attainment bars, and the right-side guidance/exception rail.

**Architecture:** Keep `app/(erp)/dashboard/page.tsx` responsible for Prisma queries and server-side aggregation. Add a presentational `MachineFleetWheel` component that receives normalized machine data and renders the wheel/rail. Do not copy the standalone HTML document wrapper, global `<style>` block, embedded/static sample values, or screenshot content.

**Approach:** Use the reference HTML as a visual/geometry reference, then translate the section into React/TypeScript using the project’s existing Tailwind/card styles and live Prisma data. This preserves the ERP behavior while avoiding a static `dangerouslySetInnerHTML` fragment.

## Alternatives considered

### Recommended: React component with live data
- **Files:** Create `components/machine-fleet-wheel.tsx`; modify `app/(erp)/dashboard/page.tsx`; add a focused pure-data helper/test if needed.
- **Pros:** Matches the supplied design, stays data-driven, remains maintainable and accessible, and keeps the section isolated.
- **Cons:** Requires translating the static SVG geometry into generated JSX.
- **Effort:** 4 tasks.
- **Risk:** Medium; visual geometry and responsive sizing need careful verification.

### Static HTML/SVG injection
- **Files:** Modify `app/(erp)/dashboard/page.tsx` or add an HTML fragment.
- **Pros:** Fastest visual match.
- **Cons:** Copies static M-01–M-14 values, bypasses React data, complicates accessibility and responsive behavior, and would require `dangerouslySetInnerHTML` or duplicated markup.
- **Effort:** 2 tasks.
- **Risk:** High for an ERP dashboard because displayed numbers could become stale.

### Add a charting library
- **Files:** Add a chart dependency and create a chart adapter/component.
- **Pros:** More built-in interaction primitives.
- **Cons:** Adds dependency weight and makes the custom wheel/label/rail design harder to match exactly.
- **Effort:** 5+ tasks.
- **Risk:** Medium-high.

## Scope and acceptance criteria

- Replace only the current `Machine Fleet` section; preserve KPI cards, trend charts, aging panels, and audit activity below it.
- Render one spoke per live machine, seven status dots per spoke, and a tip bar showing actual versus target attainment.
- Use existing `machines`, `dailyStatuses`, active production targets, and recorded output; do not hardcode the HTML sample values.
- Preserve the reference structure: section header/legend, wheel card, “Read the wheel” guidance card, and “Drag on the week” exception card.
- Generate exception rows from the lowest-attainment or most-severe machine conditions rather than fixed M-13/M-03/M-09 entries.
- Keep the wheel readable on desktop and usable on smaller screens by scaling/scrolling the SVG and stacking the right rail below the chart.
- Provide semantic headings, an SVG accessible name, `<title>` descriptions for machine/day marks, visible status text in the legend/rail, and a non-color-only explanation of status.
- Do not include the pasted HTML’s document-level CSS or screenshot/static content.

## Tasks

### Task 1: Define and test the normalized wheel model

**Files:**
- Create: `C:/Users/vibha/Downloads/polyflow-erp-main/polyflow-erp-main/lib/machine-fleet.ts`
- Test: `C:/Users/vibha/Downloads/polyflow-erp-main/polyflow-erp-main/tests/machine-fleet.test.ts`
- Modify: `C:/Users/vibha/Downloads/polyflow-erp-main/polyflow-erp-main/package.json` only if a test script is needed.

**Steps:**
1. Add one failing test for seven-day status normalization and attainment/exception ordering.
2. Run the test and confirm it fails for the missing helper behavior.
3. Implement the minimal pure helper.
4. Run the focused test and confirm it passes.

**Verification:** `npm test` or the project’s added focused test command.

### Task 2: Build the React machine-fleet wheel

**Files:**
- Create: `C:/Users/vibha/Downloads/polyflow-erp-main/polyflow-erp-main/components/machine-fleet-wheel.tsx`

**Steps:**
1. Render the reference-inspired header, legend, generated radial SVG, guidance rail, and exception rail.
2. Use Tailwind/project tokens for cards and layout; keep geometry/data logic out of the page component.
3. Add responsive sizing and accessibility labels/titles.
4. Run the focused test/typecheck after the component change.

**Verification:** `npm run typecheck`.

### Task 3: Integrate the live dashboard data

**Files:**
- Modify: `C:/Users/vibha/Downloads/polyflow-erp-main/polyflow-erp-main/app/(erp)/dashboard/page.tsx`

**Steps:**
1. Replace the existing machine-card section with `MachineFleetWheel`.
2. Pass the existing machine statuses, active targets, and actual output through the normalized model.
3. Remove only obsolete machine-grid markup/imports; leave the rest of the dashboard unchanged.
4. Run typecheck and build.

**Verification:** `npm run typecheck` and `npm run build`.

### Task 4: Visual and runtime verification

**Files:** No additional source files.

**Steps:**
1. Load `/dashboard` with the seeded admin session.
2. Verify the wheel has all configured machines, seven status points per machine, correct target/actual values, and dynamic exception rows.
3. Verify the section stacks correctly at narrow widths and that the remaining dashboard sections still render.

**Verification:** Live smoke check of `http://localhost:3000/dashboard`, plus `npm run typecheck` and `npm run build`.
