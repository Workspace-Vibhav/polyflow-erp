import assert from "node:assert/strict";
import test from "node:test";

import {
  FINANCIAL_AGE_BANDS,
  INVENTORY_AGE_BANDS,
  summarizeAgingBands,
} from "../lib/dashboard-aging";

test("summarizes inventory and financial rows into the reference aging bands", () => {
  const inventory = [
    { ageDays: 12, amount: 120 },
    { ageDays: 42, amount: 90 },
    { ageDays: 214, amount: 22 },
  ];
  const financial = [
    { ageDays: -14, amount: 100 },
    { ageDays: 17, amount: 80 },
    { ageDays: 205, amount: 50 },
  ];

  assert.deepEqual(
    summarizeAgingBands(inventory, INVENTORY_AGE_BANDS, (row) => row.amount).map(({ label, count, total }) => [label, count, total]),
    [
      ["≤ 30 days", 1, 120],
      ["31–60 days", 1, 90],
      ["61–90 days", 0, 0],
      ["91–120 days", 0, 0],
      ["121–180 days", 0, 0],
      ["> 180 days", 1, 22],
    ],
  );

  assert.deepEqual(
    summarizeAgingBands(financial, FINANCIAL_AGE_BANDS, (row) => row.amount).map(({ label, count, total }) => [label, count, total]),
    [
      ["Not yet due", 1, 100],
      ["≤ 30 days", 1, 80],
      ["31–60 days", 0, 0],
      ["61–90 days", 0, 0],
      ["91–120 days", 0, 0],
      ["121–180 days", 0, 0],
      ["> 180 days", 1, 50],
    ],
  );
});
