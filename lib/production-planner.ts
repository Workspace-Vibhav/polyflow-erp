import { addDays, startOfDay } from "@/lib/simple-date";
import { prisma } from "@/lib/db";

export async function generateProductionPlan(salesPlanId: string) {
  const salesPlan = await prisma.salesPlan.findUnique({
    where: { id: salesPlanId },
    include: {
      lines: { include: { grade: true }, orderBy: { deliveryDate: "asc" } },
    },
  });
  if (!salesPlan) throw new Error("Sales plan not found");

  const machines = await prisma.machine.findMany({
    where: { status: "RUNNING" },
    include: { capabilities: true },
  });
  if (!machines.length) throw new Error("No running machines available");

  const [fgLots, latestMrp] = await Promise.all([
    prisma.inventoryLot.findMany({ where: { itemType: "FINISHED_GOODS" } }),
    prisma.mrpRun.findFirst({ orderBy: { runAt: "desc" }, include: { lines: { where: { netRequiredKg: { gt: 0 } }, include: { material: true } } } }),
  ]);
  const materialRisks = new Map<string, string[]>();
  for (const line of latestMrp?.lines || []) {
    try {
      const details = JSON.parse(line.detailsJson) as Array<{ gradeCode: string }>;
      for (const detail of details) {
        const current = materialRisks.get(detail.gradeCode) || [];
        if (!current.includes(line.material.code)) current.push(line.material.code);
        materialRisks.set(detail.gradeCode, current);
      }
    } catch {
      // A malformed historical details record should not block plan generation.
    }
  }
  const fgStock = new Map<string, number>();
  for (const lot of fgLots) if (lot.gradeCode) fgStock.set(lot.gradeCode, (fgStock.get(lot.gradeCode) || 0) + lot.quantityKg / 1000);

  const demand = new Map<string, {
    gradeId: string;
    gradeCode: string;
    gradeName: string;
    productFamily: string;
    colorName: string;
    colorSequence: number;
    quantityTon: number;
    dueDate: Date;
    lossNormPct: number;
  }>();
  for (const line of salesPlan.lines) {
    const current = demand.get(line.gradeId);
    if (!current) {
      demand.set(line.gradeId, {
        gradeId: line.gradeId,
        gradeCode: line.grade.code,
        gradeName: line.grade.name,
        productFamily: line.grade.productFamily,
        colorName: line.grade.colorName,
        colorSequence: line.grade.colorSequence,
        quantityTon: line.quantityTon,
        dueDate: line.deliveryDate,
        lossNormPct: line.grade.lossNormPct,
      });
    } else {
      current.quantityTon += line.quantityTon;
      if (line.deliveryDate < current.dueDate) current.dueDate = line.deliveryDate;
    }
  }

  for (const item of demand.values()) {
    const stock = fgStock.get(item.gradeCode) || 0;
    item.quantityTon = Math.max(0, item.quantityTon - stock);
  }

  const monthStart = startOfDay(new Date(`${salesPlan.month}-01T00:00:00`));
  const allocation = new Map<string, number>();
  const machineLastRun = new Map<string, {
    productFamily: string;
    colorSequence: number;
    colorName: string;
    gradeId: string;
  }>();
  const planLines: Array<{
    date: Date;
    machineId: string;
    gradeId: string;
    plannedQtyTon: number;
    expectedInputKg: number;
    sequenceNo: number;
    riskReason?: string;
  }> = [];

  let sequenceNo = 1;
  const sortedDemand = [...demand.values()].sort((a, b) =>
    a.dueDate.getTime() - b.dueDate.getTime()
    || a.productFamily.localeCompare(b.productFamily)
    || a.colorSequence - b.colorSequence
    || a.gradeCode.localeCompare(b.gradeCode)
  );

  for (const item of sortedDemand) {
    let remaining = item.quantityTon;
    const compatible = machines.filter((machine) => machine.capabilities.some((cap) => cap.gradeId === item.gradeId));
    const pool = compatible.length ? compatible : machines;
    let cursor = new Date(monthStart);
    const due = startOfDay(item.dueDate);

    while (remaining > 0.0001 && cursor <= due) {
      const rankedPool = [...pool].sort((left, right) => {
        const leftLast = machineLastRun.get(left.id);
        const rightLast = machineLastRun.get(right.id);
        const transitionScore = (last: typeof leftLast) => {
          if (!last) return 0;
          if (last.gradeId === item.gradeId) return -4;
          if (last.productFamily !== item.productFamily) return 8;
          if (item.colorSequence < last.colorSequence) return 6;
          return Math.abs(item.colorSequence - last.colorSequence);
        };
        return transitionScore(leftLast) - transitionScore(rightLast);
      });

      for (const machine of rankedPool) {
        const capability = machine.capabilities.find((cap) => cap.gradeId === item.gradeId);
        const effectiveCapacity = machine.capacityTonPerDay * ((capability?.efficiencyPct || 85) / 100);
        const key = `${cursor.toISOString().slice(0, 10)}:${machine.id}`;
        const used = allocation.get(key) || 0;
        const lastRun = machineLastRun.get(machine.id);
        const hasTransition = Boolean(lastRun && lastRun.gradeId !== item.gradeId);
        const changeoverTon = hasTransition
          ? machine.capacityTonPerDay * (machine.changeoverHours / 24)
          : 0;
        const available = Math.max(0, effectiveCapacity - used - changeoverTon);
        if (available <= 0) continue;
        const quantity = Math.min(remaining, available);
        const riskNotes: string[] = [];
        if (!compatible.length) riskNotes.push("No certified machine capability; fallback allocation used");
        if (hasTransition && lastRun) {
          const direction = item.colorSequence >= lastRun.colorSequence ? "light-to-dark sequence" : "reverse colour sequence";
          riskNotes.push(`${machine.changeoverHours.toFixed(1)}h changeover from ${lastRun.colorName} to ${item.colorName} (${direction})`);
          if (item.productFamily !== lastRun.productFamily) {
            riskNotes.push(`Product-family change ${lastRun.productFamily} → ${item.productFamily}`);
          }
        }
        const shortages = materialRisks.get(item.gradeCode) || [];
        if (shortages.length) riskNotes.push(`Material shortage pending: ${shortages.join(", ")}`);
        planLines.push({
          date: new Date(cursor),
          machineId: machine.id,
          gradeId: item.gradeId,
          plannedQtyTon: quantity,
          expectedInputKg: (quantity * 1000) / (1 - item.lossNormPct / 100),
          sequenceNo: sequenceNo++,
          riskReason: riskNotes.length ? riskNotes.join(" · ") : undefined,
        });
        allocation.set(key, used + changeoverTon + quantity);
        machineLastRun.set(machine.id, {
          productFamily: item.productFamily,
          colorSequence: item.colorSequence,
          colorName: item.colorName,
          gradeId: item.gradeId,
        });
        remaining -= quantity;
        if (remaining <= 0.0001) break;
      }
      cursor = addDays(cursor, 1);
    }

    if (remaining > 0.0001) {
      const machine = pool[0];
      planLines.push({
        date: addDays(due, 1),
        machineId: machine.id,
        gradeId: item.gradeId,
        plannedQtyTon: remaining,
        expectedInputKg: (remaining * 1000) / (1 - item.lossNormPct / 100),
        sequenceNo: sequenceNo++,
        riskReason: `Capacity shortfall: ${remaining.toFixed(2)} ton scheduled after delivery date; manual rescheduling required`,
      });
    }
  }

  return prisma.productionPlan.create({
    data: {
      salesPlanId,
      name: `${salesPlan.month} AI-assisted production plan`,
      notes: "Generated by earliest-due-date scheduling with grade capability, product-family grouping, light-to-dark colour sequencing, changeover-time charging, daily capacity, material-risk, finished-goods, and loss-norm constraints.",
      lines: { create: planLines },
    },
    include: { lines: { include: { machine: true, grade: true }, orderBy: [{ date: "asc" }, { sequenceNo: "asc" }] }, salesPlan: true },
  });
}
