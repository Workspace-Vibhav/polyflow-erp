import assert from "node:assert/strict";
import test from "node:test";
import { getActivityActionLabel, getActivityInitials } from "../components/recent-control-activity";

test("control activity labels keep the reference action vocabulary", () => {
  assert.equal(getActivityActionLabel("LOGIN"), "Login");
  assert.equal(getActivityActionLabel("RUN_MRP"), "Generate");
  assert.equal(getActivityActionLabel("APPROVE"), "Approve");
});

test("control activity initials use the first letters of a user name", () => {
  assert.equal(getActivityInitials("System Administrator"), "SA");
  assert.equal(getActivityInitials("Ramesh Kumar"), "RK");
  assert.equal(getActivityInitials("System"), "S");
});
