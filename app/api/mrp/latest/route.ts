import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

const DAY_MS = 86_400_000;

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!['ADMIN', 'PLANNING', 'PROCUREMENT', 'MANAGEMENT'].includes(user.role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const [runs, plans, rawMaterialLots, materials] = await Promise.all([
    prisma.mrpRun.findMany({
      orderBy: { runAt: "desc" },
      take: 10,
      include: {
        salesPlan: {
          include: {
            lines: { include: { grade: true } },
            materialSubstitutions: { include: { originalMaterial: true, alternativeMaterial: true } },
          },
        },
        lines: { include: { material: true }, orderBy: { netRequiredKg: "desc" } },
      },
    }),
    prisma.salesPlan.findMany({
      where: { status: { in: ["FROZEN", "APPROVED"] } },
      orderBy: { createdAt: "desc" },
      include: {
        lines: true,
        materialSubstitutions: { include: { originalMaterial: true, alternativeMaterial: true } },
      },
    }),
    prisma.inventoryLot.findMany({
      where: { itemType: "RAW_MATERIAL", materialId: { not: null }, quantityKg: { gt: 0 } },
      select: { materialId: true, quantityKg: true, receivedAt: true },
    }),
    prisma.material.findMany({
      where: { active: true },
      select: { id: true, code: true, name: true, baseRatePerKg: true, substitutionGroup: true },
    }),
  ]);

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const inventoryAgingByMaterial: Record<string, {
    quantityKg: number;
    oldestDays: number;
    weightedAverageDays: number;
    buckets: { upTo30: number; days31To60: number; days61To90: number; over90: number };
  }> = {};

  for (const lot of rawMaterialLots) {
    if (!lot.materialId) continue;
    const ageDays = Math.max(0, Math.floor((today.getTime() - lot.receivedAt.getTime()) / DAY_MS));
    const current = inventoryAgingByMaterial[lot.materialId] || {
      quantityKg: 0,
      oldestDays: 0,
      weightedAverageDays: 0,
      buckets: { upTo30: 0, days31To60: 0, days61To90: 0, over90: 0 },
    };
    const weightedAgeTotal = current.weightedAverageDays * current.quantityKg + ageDays * lot.quantityKg;
    current.quantityKg += lot.quantityKg;
    current.weightedAverageDays = current.quantityKg ? weightedAgeTotal / current.quantityKg : 0;
    current.oldestDays = Math.max(current.oldestDays, ageDays);
    if (ageDays <= 30) current.buckets.upTo30 += lot.quantityKg;
    else if (ageDays <= 60) current.buckets.days31To60 += lot.quantityKg;
    else if (ageDays <= 90) current.buckets.days61To90 += lot.quantityKg;
    else current.buckets.over90 += lot.quantityKg;
    inventoryAgingByMaterial[lot.materialId] = current;
  }

  const alternativeOptionsByMaterial: Record<string, Array<{
    materialId: string;
    code: string;
    name: string;
    ratePerKg: number;
    savingsPerKg: number;
  }>> = {};
  for (const material of materials) {
    if (!material.substitutionGroup) continue;
    alternativeOptionsByMaterial[material.id] = materials
      .filter((candidate) => candidate.id !== material.id && candidate.substitutionGroup === material.substitutionGroup)
      .sort((a, b) => a.baseRatePerKg - b.baseRatePerKg)
      .map((candidate) => ({
        materialId: candidate.id,
        code: candidate.code,
        name: candidate.name,
        ratePerKg: candidate.baseRatePerKg,
        savingsPerKg: material.baseRatePerKg - candidate.baseRatePerKg,
      }));
  }

  return NextResponse.json({ runs, plans, inventoryAgingByMaterial, alternativeOptionsByMaterial });
}
