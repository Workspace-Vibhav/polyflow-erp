import assert from "node:assert/strict";
import test from "node:test";

import { SIDEBAR_ITEMS, isSidebarItemActive } from "../lib/sidebar-navigation";

test("sidebar exposes the ERP navigation links", () => {
  assert.deepEqual(
    SIDEBAR_ITEMS.map(({ href, label }) => [href, label]),
    [
      ["/dashboard", "Dashboard"],
      ["/sales-planning", "Sales Planning"],
      ["/mrp", "MRP & Others"],
      ["/production-planning", "Production"],
      ["/procurement", "Procurement"],
      ["/receiving", "Inventory Aging"],
      ["/factory-inventory", "Factory Inventory"],
      ["/production-execution", "Production Entry"],
      ["/machine-dashboard", "14-Machine Dashboard"],
      ["/reports", "Reports"],
    ],
  );
});

test("sidebar active state supports nested routes without matching unrelated paths", () => {
  assert.equal(isSidebarItemActive("/dashboard", "/dashboard"), true);
  assert.equal(
    isSidebarItemActive("/machine-dashboard/settings", "/machine-dashboard"),
    true,
  );
  assert.equal(isSidebarItemActive("/settings", "/reports"), false);
});
