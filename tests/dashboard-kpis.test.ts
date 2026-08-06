import assert from "node:assert/strict";
import test from "node:test";

import { buildDashboardKpis } from "../lib/dashboard-kpis";

test("builds the four live dashboard KPIs from the reference content", () => {
  const kpis = buildDashboardKpis({
    salesTon: 95,
    salesPlanName: "August 2026 Master Sales Plan",
    netPurchaseTon: 64.48,
    estimatedCost: 6415990,
    rawMaterialTon: 31.8,
    activeLots: 7,
    monthlyOutputTon: 0,
    periodLabel: "Aug 26",
    abnormalCount: 0,
  });

  assert.deepEqual(kpis, [
    {
      key: "frozen-demand",
      label: "Frozen sales demand",
      value: "95",
      unit: "T",
      subtitle: "August 2026 Master Sales Plan",
      tone: "blue",
    },
    {
      key: "mrp-purchase",
      label: "MRP net purchase",
      value: "64.48",
      unit: "T",
      subtitle: "Estimated ₹64,15,990",
      tone: "amber",
    },
    {
      key: "raw-stock",
      label: "Raw material stock",
      value: "31.8",
      unit: "T",
      subtitle: "7 active lots",
      tone: "teal",
    },
    {
      key: "monthly-output",
      label: "Monthly output",
      value: "0",
      unit: "T",
      subtitle: "Aug 26 · 0 abnormal-loss records",
      tone: "coral",
      badge: "No entries",
    },
  ]);
});
