# Dashboard performance charts

## Goal

Update the Production Performance and Sales Performance cards on `/dashboard` to match the supplied HTML reference while keeping their values sourced from the existing live dashboard queries.

## Implementation

- Keep `TrendComparisonChart` as the shared component so production and sales retain one consistent responsive layout.
- Add a small pure attainment helper with tests for the latest point and zero-target cases.
- Match the reference card spacing, title pill, info affordance, attainment treatment, legend, five-step grid, SVG labels, dashed target line, teal actual line, and latest-point annotations.
- Preserve the existing empty-state behavior and accessible SVG labels.
- Load DM Sans from the root layout and use it throughout the shell, dashboard cards, SVG labels, and sidebar.
- Replace the dashboard audit table with the live `RecentControlActivity` component: filters, day groups, action chips, repeated-login collapse, and the audit-log footer.

## Verification

- Run the chart unit tests, full test suite, TypeScript check, and production build.
- Smoke the dashboard in the in-app browser and inspect the two chart cards at the responsive dashboard width.
