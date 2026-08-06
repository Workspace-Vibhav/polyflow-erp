# Figma Sidebar Implementation Plan

## Goal

Match the visible ERP sidebar to Figma node `5472:45502`: nine text-only navigation links, Inter-style typography, 32px vertical spacing, Dashboard as the active dark item, and muted gray inactive items.

## Scope

- Keep the existing routes and active-link behavior.
- Keep the logout action available at the bottom of the sidebar.
- Show only the nine links represented by the Figma sidebar frame:
  Dashboard, Sales Planning, MRP & Others, Production, Procurement, Receiving & GRN, Production Entry, 14-Machine Dashboard, and Reports.
- Keep extra application routes reachable by direct URL but remove them from the visible navigation.
- Update the desktop content margin to match the narrower light sidebar.

## Implementation

1. Add a small navigation configuration/helper with tests for the exact labels, paths, and nested active-route matching.
2. Replace the grouped/icon sidebar markup with a light, text-only navigation list based on the Figma measurements and colors.
3. Update the ERP layout’s desktop left margin to match the new sidebar width.
4. Run the navigation tests, typecheck, and production build.

## Verification

- Confirm the visible navigation has exactly nine links and no group headings or icons.
- Confirm Dashboard is active at `/dashboard` and nested routes remain active under their parent.
- Confirm logout remains wired to `/api/auth/logout` and redirects to `/login`.
- Confirm the project builds successfully.
