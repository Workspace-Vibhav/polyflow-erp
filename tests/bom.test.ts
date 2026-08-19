import assert from "node:assert/strict";
import test from "node:test";

import {
  calculateBomMetrics,
  calculateMaterialRequirement,
  getNextBomVersion,
  validateBomForApproval,
} from "../lib/bom";
import { applyBomDemoAction, createSeededBomWorkspace } from "../lib/bom-demo";

test("calculates weighted BOM material cost per kilogram", () => {
  const metrics = calculateBomMetrics({
    sellingPricePerKg: 120,
    targetTon: 50,
    lines: [
      { qtyPerTonKg: 800, ratePerKg: 94 },
      { qtyPerTonKg: 150, ratePerKg: 37 },
      { qtyPerTonKg: 50, ratePerKg: 180 },
    ],
  });

  assert.equal(metrics.costPerKg, 89.75);
});

test("derives composition and sales-target economics from a BOM version", () => {
  const metrics = calculateBomMetrics({
    sellingPricePerKg: 120,
    targetTon: 50,
    lines: [
      { qtyPerTonKg: 800, ratePerKg: 94 },
      { qtyPerTonKg: 150, ratePerKg: 37 },
      { qtyPerTonKg: 50, ratePerKg: 180 },
    ],
  });

  assert.equal(metrics.compositionKgPerTon, 1000);
  assert.equal(metrics.compositionPct, 100);
  assert.equal(metrics.costPerTon, 89_750);
  assert.equal(metrics.targetCost, 4_487_500);
  assert.equal(metrics.targetSalesValue, 6_000_000);
  assert.equal(Math.round(metrics.grossMarginPct * 100) / 100, 25.21);
});

test("rejects approval when a BOM does not total one production ton", () => {
  const result = validateBomForApproval([
    { materialId: "rm-1", qtyPerTonKg: 700 },
    { materialId: "rm-2", qtyPerTonKg: 250 },
  ]);

  assert.equal(result.valid, false);
  assert.deepEqual(result.errors, ["BOM composition must total 1,000 kg per ton; current total is 950 kg."]);
});

test("rejects approval when the same material appears twice", () => {
  const result = validateBomForApproval([
    { materialId: "rm-1", qtyPerTonKg: 800 },
    { materialId: "rm-1", qtyPerTonKg: 200 },
  ]);

  assert.equal(result.valid, false);
  assert.deepEqual(result.errors, ["Each material can appear only once in a BOM version."]);
});

test("rejects approval for an empty BOM version", () => {
  const result = validateBomForApproval([]);

  assert.equal(result.valid, false);
  assert.equal(result.errors[0], "Add at least one material before approving this BOM version.");
});

test("creates the next sequential BOM version without changing earlier versions", () => {
  assert.deepEqual(getNextBomVersion(["V1", "V3", "Trial"]), {
    version: "V4",
    sequence: 4,
  });
});

test("calculates target material requirement and inventory shortfall for a BOM row", () => {
  assert.deepEqual(calculateMaterialRequirement({
    qtyPerTonKg: 150,
    targetTon: 50,
    inventoryKg: 5_000,
  }), {
    requiredKg: 7_500,
    shortfallKg: 2_500,
    coveragePct: 66.66666666666666,
  });
});

test("seeds grades with independent BOM versions and material rows", () => {
  const workspace = createSeededBomWorkspace();
  const g1 = workspace.grades.find((grade) => grade.code === "G1");

  assert.ok(g1);
  assert.ok(g1.recipes.length >= 3);
  assert.equal(g1.recipes.filter((recipe) => recipe.status === "Active").length, 1);
  assert.ok(g1.recipes.every((recipe) => recipe.lines.every((line) => line.material.id === line.materialId)));
  assert.ok(workspace.materials.length >= 8);
  assert.equal(workspace.targetTonByGrade[g1.id], 35);
});

test("duplicates a seeded BOM as the next independent draft version", () => {
  const workspace = createSeededBomWorkspace();
  const before = workspace.grades.find((grade) => grade.code === "G1")!;
  const result = applyBomDemoAction(workspace, {
    action: "duplicateVersion",
    recipeId: before.recipes[1].id,
  });
  const after = result.data.grades.find((grade) => grade.code === "G1")!;

  assert.equal(after.recipes[0].version, "V4");
  assert.equal(after.recipes[0].status, "Draft");
  assert.equal(after.recipes[0].lines.length, before.recipes[1].lines.length);
  assert.notEqual(after.recipes[0].lines[0].id, before.recipes[1].lines[0].id);
  assert.equal(before.recipes.length, 3);
  assert.equal(result.selectedRecipeId, after.recipes[0].id);
});

test("approves one BOM version and demotes the previous baseline", () => {
  const workspace = createSeededBomWorkspace();
  const g1 = workspace.grades.find((grade) => grade.code === "G1")!;
  const draft = g1.recipes.find((recipe) => recipe.status === "Draft")!;
  const result = applyBomDemoAction(workspace, { action: "approveVersion", recipeId: draft.id });
  const recipes = result.data.grades.find((grade) => grade.code === "G1")!.recipes;

  assert.equal(recipes.filter((recipe) => recipe.status === "Active").length, 1);
  assert.equal(recipes.find((recipe) => recipe.id === draft.id)?.status, "Active");
});
