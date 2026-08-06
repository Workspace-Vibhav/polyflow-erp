import { prisma } from "@/lib/db";

export async function runMrp(salesPlanId: string) {
  const plan = await prisma.salesPlan.findUnique({
    where: { id: salesPlanId },
    include: {
      lines: { include: { grade: { include: { recipes: { where: { status: "Active" }, include: { lines: { include: { material: true } } }, take: 1 } } } } },
      materialSubstitutions: { include: { originalMaterial: true, alternativeMaterial: true } },
    },
  });
  if (!plan) throw new Error("Sales plan not found");

  const rawLots = await prisma.inventoryLot.findMany({
    where: { itemType: "RAW_MATERIAL" },
  });
  const fgLots = await prisma.inventoryLot.findMany({
    where: { itemType: "FINISHED_GOODS" },
  });

  const rawStock = new Map<string, number>();
  for (const lot of rawLots) {
    if (lot.materialId) rawStock.set(lot.materialId, (rawStock.get(lot.materialId) || 0) + lot.quantityKg);
  }
  const fgStock = new Map<string, number>();
  for (const lot of fgLots) {
    if (lot.gradeCode) fgStock.set(lot.gradeCode, (fgStock.get(lot.gradeCode) || 0) + lot.quantityKg);
  }

  const demandByGrade = new Map<string, { quantityTon: number; gradeCode: string; gradeName: string; firstDeliveryDate: Date }>();
  for (const line of plan.lines) {
    const current = demandByGrade.get(line.gradeId) || {
      quantityTon: 0,
      gradeCode: line.grade.code,
      gradeName: line.grade.name,
      firstDeliveryDate: line.deliveryDate,
    };
    current.quantityTon += line.quantityTon;
    if (line.deliveryDate < current.firstDeliveryDate) current.firstDeliveryDate = line.deliveryDate;
    demandByGrade.set(line.gradeId, current);
  }

  const materialAggregate = new Map<string, {
    material: { id: string; code: string; name: string; baseRatePerKg: number; unit: string; leadTimeDays: number };
    grossRequiredKg: number;
    details: Array<{
      gradeCode: string;
      gradeName: string;
      demandTon: number;
      fgStockUsedTon: number;
      netProductionTon: number;
      firstDeliveryDate: string;
      qtyPerTonKg: number;
      grossKg: number;
      baseRatePerKg: number;
      grossCost: number;
      substitutedFromCode?: string;
      substitutionPct?: number;
    }>;
  }>();

  const processedGrades = new Set<string>();
  for (const line of plan.lines) {
    // Details are computed after grade aggregation, so only process each grade once.
    if (processedGrades.has(line.gradeId)) continue;
    processedGrades.add(line.gradeId);
    const demand = demandByGrade.get(line.gradeId)!;
    const fgAvailableTon = (fgStock.get(demand.gradeCode) || 0) / 1000;
    const fgUsedTon = Math.min(demand.quantityTon, fgAvailableTon);
    const netProductionTon = Math.max(0, demand.quantityTon - fgUsedTon);
    const recipe = line.grade.recipes[0];
    if (!recipe) throw new Error(`No active recipe for grade ${line.grade.code}`);

    for (const recipeLine of recipe.lines) {
      const grossKg = netProductionTon * recipeLine.qtyPerTonKg;
      const existing = materialAggregate.get(recipeLine.materialId) || {
        material: recipeLine.material,
        grossRequiredKg: 0,
        details: [],
      };
      existing.grossRequiredKg += grossKg;
      existing.details.push({
        gradeCode: demand.gradeCode,
        gradeName: demand.gradeName,
        demandTon: demand.quantityTon,
        fgStockUsedTon: fgUsedTon,
        netProductionTon,
        firstDeliveryDate: demand.firstDeliveryDate.toISOString(),
        qtyPerTonKg: recipeLine.qtyPerTonKg,
        grossKg,
        baseRatePerKg: recipeLine.material.baseRatePerKg,
        grossCost: grossKg * recipeLine.material.baseRatePerKg,
      });
      materialAggregate.set(recipeLine.materialId, existing);
    }
  }

  for (const substitution of plan.materialSubstitutions) {
    const original = materialAggregate.get(substitution.originalMaterialId);
    if (!original) continue;
    const allocationRatio = Math.min(1, Math.max(0, substitution.allocationPct / 100));
    if (allocationRatio <= 0) continue;

    const alternative = materialAggregate.get(substitution.alternativeMaterialId) || {
      material: substitution.alternativeMaterial,
      grossRequiredKg: 0,
      details: [],
    };
    const movedGrossKg = original.grossRequiredKg * allocationRatio;
    alternative.grossRequiredKg += movedGrossKg;
    alternative.details.push(...original.details.map((detail) => {
      const grossKg = detail.grossKg * allocationRatio;
      return {
        ...detail,
        qtyPerTonKg: detail.qtyPerTonKg * allocationRatio,
        grossKg,
        baseRatePerKg: substitution.alternativeMaterial.baseRatePerKg,
        grossCost: grossKg * substitution.alternativeMaterial.baseRatePerKg,
        substitutedFromCode: substitution.originalMaterial.code,
        substitutionPct: substitution.allocationPct,
      };
    }));
    original.grossRequiredKg -= movedGrossKg;
    original.details = original.details.map((detail) => {
      const grossKg = detail.grossKg * (1 - allocationRatio);
      return {
        ...detail,
        qtyPerTonKg: detail.qtyPerTonKg * (1 - allocationRatio),
        grossKg,
        grossCost: grossKg * detail.baseRatePerKg,
      };
    });
    materialAggregate.set(substitution.alternativeMaterialId, alternative);
    materialAggregate.set(substitution.originalMaterialId, original);
  }

  const lines = [...materialAggregate.values()].filter((entry) => entry.grossRequiredKg > 0.001).map((entry) => {
    const inventoryKg = rawStock.get(entry.material.id) || 0;
    const netRequiredKg = Math.max(0, entry.grossRequiredKg - inventoryKg);
    return {
      materialId: entry.material.id,
      grossRequiredKg: entry.grossRequiredKg,
      inventoryKg,
      netRequiredKg,
      estimatedCost: netRequiredKg * entry.material.baseRatePerKg,
      detailsJson: JSON.stringify(entry.details),
    };
  });

  return prisma.$transaction(async (tx) => {
    const run = await tx.mrpRun.create({
      data: {
        salesPlanId,
        totalGrossKg: lines.reduce((sum, line) => sum + line.grossRequiredKg, 0),
        totalNetKg: lines.reduce((sum, line) => sum + line.netRequiredKg, 0),
        lines: { create: lines },
      },
      include: { lines: { include: { material: true } }, salesPlan: true },
    });
    return run;
  });
}
