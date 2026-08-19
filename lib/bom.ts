export type BomCalculationLine = {
  qtyPerTonKg: number;
  ratePerKg: number;
};

export type BomCalculationInput = {
  sellingPricePerKg: number;
  targetTon: number;
  lines: BomCalculationLine[];
};

export function calculateBomMetrics(input: BomCalculationInput) {
  const compositionKgPerTon = input.lines.reduce(
    (total, line) => total + line.qtyPerTonKg,
    0,
  );
  const materialCostPerTon = input.lines.reduce(
    (total, line) => total + line.qtyPerTonKg * line.ratePerKg,
    0,
  );
  const costPerKg = materialCostPerTon / 1000;
  const targetKg = input.targetTon * 1000;
  const targetSalesValue = targetKg * input.sellingPricePerKg;

  return {
    compositionKgPerTon,
    compositionPct: compositionKgPerTon / 10,
    costPerKg,
    costPerTon: materialCostPerTon,
    targetCost: input.targetTon * materialCostPerTon,
    targetSalesValue,
    grossMarginPct: targetSalesValue > 0
      ? ((targetSalesValue - input.targetTon * materialCostPerTon) / targetSalesValue) * 100
      : 0,
  };
}

export function validateBomForApproval(
  lines: Array<{ materialId: string; qtyPerTonKg: number }>,
) {
  if (lines.length === 0) {
    return {
      valid: false,
      errors: ["Add at least one material before approving this BOM version."],
    };
  }

  const totalKg = lines.reduce((total, line) => total + line.qtyPerTonKg, 0);
  const errors: string[] = [];

  if (Math.abs(totalKg - 1000) > 0.01) {
    errors.push(`BOM composition must total 1,000 kg per ton; current total is ${totalKg.toLocaleString("en-IN")} kg.`);
  }

  if (new Set(lines.map((line) => line.materialId)).size !== lines.length) {
    errors.push("Each material can appear only once in a BOM version.");
  }

  return { valid: errors.length === 0, errors };
}

export function getNextBomVersion(versions: string[]) {
  const sequence = versions.reduce((highest, version) => {
    const match = /^V(\d+)$/i.exec(version.trim());
    return match ? Math.max(highest, Number(match[1])) : highest;
  }, 0) + 1;

  return { version: `V${sequence}`, sequence };
}

export function calculateMaterialRequirement(input: {
  qtyPerTonKg: number;
  targetTon: number;
  inventoryKg: number;
}) {
  const requiredKg = input.qtyPerTonKg * input.targetTon;

  return {
    requiredKg,
    shortfallKg: Math.max(requiredKg - input.inventoryKg, 0),
    coveragePct: requiredKg > 0
      ? Math.min(100, (input.inventoryKg / requiredKg) * 100)
      : 100,
  };
}
