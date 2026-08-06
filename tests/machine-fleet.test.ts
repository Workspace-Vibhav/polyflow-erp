import assert from "node:assert/strict";
import test from "node:test";
import { buildMachineFleetModel } from "../lib/machine-fleet";

const days = [1, 2, 3, 4, 5, 6, 7].map((day) => new Date(Date.UTC(2026, 7, day)));

test("normalizes seven days and ranks severe machine exceptions first", () => {
  const model = buildMachineFleetModel([
    {
      id: "m1",
      code: "M-01",
      name: "Masterbatch",
      status: "RUNNING",
      dailyStatuses: [
        { date: days[0], status: "RUNNING" },
        { date: days[2], status: "BREAKDOWN" },
      ],
      actualTon: 41,
      targetTon: 54,
    },
    {
      id: "m2",
      code: "M-02",
      name: "Compounding",
      status: "STOPPED",
      dailyStatuses: [],
      actualTon: 10,
      targetTon: 40,
    },
  ], days);

  assert.equal(model.machines[0].days.length, 7);
  assert.equal(model.machines[0].days[0].status, "RUNNING");
  assert.equal(model.machines[0].days[1].status, "RUNNING");
  assert.equal(model.machines[0].days[2].status, "BREAKDOWN");
  assert.equal(model.machines[1].days[0].status, "IDLE");
  assert.equal(model.machines[0].attainmentPct, 75.9);
  assert.deepEqual(model.exceptions.map((machine) => machine.code), ["M-01", "M-02"]);
});
