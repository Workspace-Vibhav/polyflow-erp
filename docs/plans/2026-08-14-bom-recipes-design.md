# BOM & Recipes Workspace Design

**Date:** 2026-08-14
**Status:** Implemented as a frontend prototype
**Approach:** Dedicated BOM workspace before MRP

## Problem Statement

Production planners need to maintain multiple BOM formulations for every polymer grade, alter the material used on each BOM row, understand the resulting cost and margin immediately, compare versions, and approve exactly one formulation for downstream MRP.

## Design

### Architecture

Add a native React workspace at `/bom` and place **BOM & Recipes** between Sales planning and MRP & supply. This iteration uses realistic seeded grade, recipe, material, inventory, and plan data in browser memory. Approval demonstrates the intended single-Active-version contract without writing to the database or changing MRP.

### Components

- Grade rail: lists active grades, sales target context, active BOM version, and formulation status.
- Version toolbar: switches versions and supports duplicating the current version to create a safe editable alternative.
- BOM editor: displays the complete recipe as rows; every row contains the material dropdown, quantity per ton, percentage, rate, and calculated cost contribution.
- Decision summary: shows composition total, cost/kg, batch cost, projected sales value, gross margin, availability signals, and validation warnings.
- Version comparison: compares all versions for the selected grade against the active baseline.
- Approval action: marks one valid version Active and makes every other version for the grade Draft.

### Data Flow

1. Initialize grades, recipe versions, materials, inventory, and plan targets from `lib/bom-demo.ts`.
2. Select a grade and version locally.
3. Material and quantity edits update the selected recipe line in local React state.
4. Pure client-side calculations update cost, composition and margin immediately from seeded material rates.
5. Duplicate creates an independent Draft recipe and copies every BOM line.
6. Approval validates the composition and switches the selected version to Active for the current preview session.
7. Reset preview restores the original seeded scenario.

### Error Handling

- A version cannot be approved unless it has at least one BOM line and totals 1,000 kg per ton (100%) within rounding tolerance.
- Duplicate material selections are rejected within the same recipe.
- Missing or invalid quantities are shown inline and are not saved.
- Invalid local actions retain the current UI state and display a clear status message.
- Empty grades and recipes provide actions to create the first version rather than a blank panel.

### Responsive and Accessibility

- Desktop uses a grade rail and main editor; smaller screens stack them vertically.
- BOM tables scroll horizontally rather than compressing form controls below usable widths.
- Native buttons, labels, selects and inputs preserve keyboard navigation and visible focus.
- Cost and risk states use text and icons in addition to color.
- Dynamic save and approval feedback uses an `aria-live` status region.

### Testing Strategy

- Unit-test composition, cost, margin, target-material and approval validation calculations.
- Unit-test navigation placement.
- Type-check and production-build the native page.
- Browser-smoke-test grade selection, version switching, inline material changes, duplication and approval.

## Decisions Made

- BOM version editing is a dedicated workflow, not part of the MRP execution screen.
- Material selection lives directly inside each BOM row.
- Versions are independent after duplication.
- One Active version per grade demonstrates the intended downstream MRP contract.
- This iteration is intentionally frontend-only; persistence and MRP integration are deferred.

## Non-Goals

- Formal multi-user approval chains and electronic signatures.
- Effective-date scheduling across future plan periods.
- Laboratory specification simulation or automatic recipe optimization.
- Vendor quotation editing inside the BOM workspace.

## Next Steps

Execute `docs/plans/2026-08-14-bom-recipes.md` using test-first implementation.
