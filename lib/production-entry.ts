import { prisma } from "@/lib/db";

export type ProductionEntryInput = {
  date: string;
  shift: "A" | "B" | "C";
  machineId: string;
  gradeId: string;
  inputKg: number;
  outputKg: number;
  bagCount: number;
  bagWeightKg: number;
  supervisor: string;
  notes?: string;
  source?: "MANUAL" | "SENSOR" | "CAMERA";
  externalRef?: string;
};

type ExistingEntry = {
  id: string;
  date: Date;
  shift: string;
  machineId: string;
  gradeId: string;
  inputKg: number;
  outputKg: number;
  bagCount: number;
  bagWeightKg: number;
  source: string;
};

function nearlyEqual(left: number, right: number) {
  return Math.abs(left - right) < 0.001;
}

function assertIdempotent(existing: ExistingEntry, input: ProductionEntryInput) {
  const samePayload = existing.date.toISOString().slice(0, 10) === input.date
    && existing.shift === input.shift
    && existing.machineId === input.machineId
    && existing.gradeId === input.gradeId
    && nearlyEqual(existing.inputKg, input.inputKg)
    && nearlyEqual(existing.outputKg, input.outputKg)
    && existing.bagCount === input.bagCount
    && nearlyEqual(existing.bagWeightKg, input.bagWeightKg)
    && existing.source === (input.source || "MANUAL");
  if (!samePayload) {
    throw new Error(`externalRef ${input.externalRef} has already been used for a different production event`);
  }
}

function isUniqueConstraintError(error: unknown) {
  return Boolean(
    error
    && typeof error === "object"
    && "code" in error
    && error.code === "P2002",
  );
}

export async function recordProductionEntry(input: ProductionEntryInput) {
  const productionDate = new Date(`${input.date}T00:00:00.000Z`);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(input.date)
    || Number.isNaN(productionDate.getTime())
    || productionDate.toISOString().slice(0, 10) !== input.date
  ) {
    throw new Error("Production date must use YYYY-MM-DD format.");
  }
  if (![input.inputKg, input.outputKg, input.bagWeightKg].every(Number.isFinite)) {
    throw new Error("Production quantities must be finite numbers.");
  }
  if (input.inputKg <= 0 || input.outputKg <= 0 || input.bagWeightKg <= 0) {
    throw new Error("Input, output, and bag weight must be greater than zero.");
  }
  if (!Number.isInteger(input.bagCount) || input.bagCount < 0) {
    throw new Error("Bag count must be a non-negative whole number.");
  }
  if (input.externalRef) {
    const existing = await prisma.productionEntry.findUnique({ where: { externalRef: input.externalRef } });
    if (existing) {
      assertIdempotent(existing, input);
      return { entry: existing, duplicate: true };
    }
  }
  if (input.outputKg > input.inputKg) throw new Error("Output cannot exceed material input.");

  try {
    const result = await prisma.$transaction(async (tx) => {
      // Re-check inside the transaction so concurrent device retries do not double-post inventory.
      if (input.externalRef) {
        const existing = await tx.productionEntry.findUnique({ where: { externalRef: input.externalRef } });
        if (existing) {
          assertIdempotent(existing, input);
          return { entry: existing, duplicate: true };
        }
      }

      const [grade, machine] = await Promise.all([
        tx.grade.findUnique({
          where: { id: input.gradeId },
          include: { recipes: { where: { status: "Active" }, take: 1, include: { lines: true } } },
        }),
        tx.machine.findUnique({
          where: { id: input.machineId },
          include: { capabilities: true },
        }),
      ]);
      if (!grade || !grade.recipes[0]) throw new Error("Active grade recipe not found");
      if (!machine || machine.status !== "RUNNING") throw new Error("Selected machine is not available");
      const familyCompatible = machine.productFamily === "BOTH"
        || machine.productFamily === grade.productFamily
        || (machine.productFamily === "PP" && grade.productFamily.startsWith("PP"));
      if (!familyCompatible) {
        throw new Error(`${machine.code} is configured for ${machine.productFamily}, not ${grade.productFamily}`);
      }
      if (!machine.capabilities.some((capability) => capability.gradeId === grade.id)) {
        throw new Error(`${machine.code} is not certified for ${grade.code}`);
      }

      const lossKg = input.inputKg - input.outputKg;
      const lossPct = (lossKg / input.inputKg) * 100;
      const abnormalLoss = lossPct > grade.lossNormPct;
      const entry = await tx.productionEntry.create({
        data: {
          date: productionDate,
          shift: input.shift,
          machineId: input.machineId,
          gradeId: input.gradeId,
          inputKg: input.inputKg,
          outputKg: input.outputKg,
          bagCount: input.bagCount,
          bagWeightKg: input.bagWeightKg,
          lossKg,
          lossPct,
          abnormalLoss,
          supervisor: input.supervisor,
          notes: input.notes,
          source: input.source || "MANUAL",
          externalRef: input.externalRef,
        },
      });
      await tx.machineDailyStatus.upsert({
        where: { machineId_date: { machineId: input.machineId, date: productionDate } },
        update: {
          status: "RUNNING",
          notes: `${input.source || "MANUAL"} production capture received`,
        },
        create: {
          machineId: input.machineId,
          date: productionDate,
          status: "RUNNING",
          notes: `${input.source || "MANUAL"} production capture received`,
        },
      });

      for (const recipeLine of grade.recipes[0].lines) {
        let toConsume = input.inputKg * (recipeLine.percentage / 100);
        const lots = await tx.inventoryLot.findMany({
          where: { itemType: "RAW_MATERIAL", materialId: recipeLine.materialId, quantityKg: { gt: 0 } },
          orderBy: { receivedAt: "asc" },
        });
        const available = lots.reduce((sum, lot) => sum + lot.quantityKg, 0);
        if (available + 0.001 < toConsume) {
          throw new Error(`Insufficient raw material inventory for recipe line (${toConsume.toFixed(1)} kg required, ${available.toFixed(1)} kg available)`);
        }
        for (const lot of lots) {
          if (toConsume <= 0.001) break;
          const quantity = Math.min(lot.quantityKg, toConsume);
          await tx.inventoryLot.update({ where: { id: lot.id }, data: { quantityKg: { decrement: quantity } } });
          await tx.inventoryMovement.create({
            data: {
              inventoryLotId: lot.id,
              movementType: "ISSUE",
              quantityKg: quantity,
              referenceType: "ProductionEntry",
              referenceId: entry.id,
              reason: `${grade.code} production (${input.source || "MANUAL"})`,
            },
          });
          toConsume -= quantity;
        }
      }

      let finishedGoodsLot = await tx.inventoryLot.findFirst({
        where: { itemType: "FINISHED_GOODS", gradeCode: grade.code, location: "FG Store" },
      });
      if (!finishedGoodsLot) {
        finishedGoodsLot = await tx.inventoryLot.create({
          data: {
            itemType: "FINISHED_GOODS",
            gradeCode: grade.code,
            itemName: grade.name,
            location: "FG Store",
            quantityKg: 0,
            batchLot: `FG-${grade.code}-${input.date.replaceAll("-", "")}`,
            notes: "Auto-created by production entry",
          },
        });
      }
      const updatedFinishedGoods = await tx.inventoryLot.update({
        where: { id: finishedGoodsLot.id },
        data: { quantityKg: { increment: input.outputKg } },
      });
      await tx.inventoryMovement.create({
        data: {
          inventoryLotId: updatedFinishedGoods.id,
          movementType: "PRODUCTION_OUTPUT",
          quantityKg: input.outputKg,
          referenceType: "ProductionEntry",
          referenceId: entry.id,
          reason: `${grade.code} production output`,
        },
      });

      let fulfilmentTon = input.outputKg / 1000;
      const openLines = await tx.salesPlanLine.findMany({
        where: { gradeId: input.gradeId, salesPlan: { status: { in: ["FROZEN", "APPROVED"] } } },
        orderBy: { deliveryDate: "asc" },
      });
      for (const line of openLines) {
        if (fulfilmentTon <= 0.0001) break;
        const remainingTon = Math.max(0, line.quantityTon - line.actualTon);
        const allocated = Math.min(remainingTon, fulfilmentTon);
        if (allocated > 0) {
          await tx.salesPlanLine.update({ where: { id: line.id }, data: { actualTon: { increment: allocated } } });
        }
        fulfilmentTon -= allocated;
      }

      const activePlan = await tx.productionPlan.findFirst({
        where: { status: "APPROVED" },
        orderBy: { generatedAt: "desc" },
      });
      if (activePlan) {
        await tx.productionPlan.update({ where: { id: activePlan.id }, data: { status: "IN_PROGRESS" } });
      }
      return { entry, duplicate: false };
    });

    return result;
  } catch (error) {
    // If two retries race, the unique externalRef rolls one transaction back.
    // Return the committed event only when its immutable capture fields match.
    if (input.externalRef && isUniqueConstraintError(error)) {
      const existing = await prisma.productionEntry.findUnique({ where: { externalRef: input.externalRef } });
      if (existing) {
        assertIdempotent(existing, input);
        return { entry: existing, duplicate: true };
      }
    }
    throw error;
  }
}
