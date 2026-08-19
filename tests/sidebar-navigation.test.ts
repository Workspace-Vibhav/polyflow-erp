import assert from "node:assert/strict";
import test from "node:test";

import {
  getSidebarItem,
  SIDEBAR_ITEMS,
  SIDEBAR_SECTIONS,
  isSidebarItemActive,
} from "../lib/sidebar-navigation";

test("sidebar exposes the ERP navigation links", () => {
  assert.deepEqual(
    SIDEBAR_ITEMS.map(({ href, label }) => [href, label]),
    [
      ["/dashboard", "Dashboard"],
      ["/bom", "BOM workspace"],
      ["/sales-planning", "Sales planning"],
      ["/mrp", "MRP & supply"],
      ["/production-planning", "Production planning"],
      ["/procurement", "Procurement"],
      ["/receiving", "Receiving & aging"],
      ["/factory-inventory", "Factory inventory"],
      ["/production-execution", "Production entry"],
      ["/machine-dashboard", "Machines"],
      ["/inventory", "Inventory ledger"],
      ["/inventory-visualization", "Warehouse racks"],
      ["/reports", "Reports"],
      ["/integrations", "Integrations"],
      ["/email-outbox", "Email outbox"],
      ["/settings", "Settings"],
    ],
  );
  assert.equal(SIDEBAR_ITEMS.length, 16);
  assert.equal(new Set(SIDEBAR_ITEMS.map((item) => item.href)).size, 16);
  assert.deepEqual(SIDEBAR_SECTIONS.map((section) => section.label), [
    "Overview",
    "Formulation",
    "Planning",
    "Operations",
    "Inventory",
    "Insights & system",
  ]);
});

test("sidebar active state supports nested routes without matching unrelated paths", () => {
  assert.equal(isSidebarItemActive("/dashboard", "/dashboard"), true);
  assert.equal(
    isSidebarItemActive("/machine-dashboard/settings", "/machine-dashboard"),
    true,
  );
  assert.equal(isSidebarItemActive("/settings", "/reports"), false);
  assert.equal(getSidebarItem("/inventory-visualization")?.label, "Warehouse racks");
});
