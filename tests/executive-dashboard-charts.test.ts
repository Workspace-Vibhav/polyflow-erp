import assert from "node:assert/strict";
import test from "node:test";
import { getLatestAttainment, type ComparisonPoint } from "../components/executive-dashboard-charts";

test("latest attainment is calculated from the newest comparison point", () => {
  const points: ComparisonPoint[] = [
    { label: "Aug 1", target: 0, actual: 0 },
    { label: "Aug 26", target: 95, actual: 19.8 },
  ];

  assert.equal(Math.round(getLatestAttainment(points) * 10) / 10, 20.8);
});

test("latest attainment is zero when no target is available", () => {
  assert.equal(getLatestAttainment([{ label: "Aug 26", target: 0, actual: 12 }]), 0);
  assert.equal(getLatestAttainment([]), 0);
});
