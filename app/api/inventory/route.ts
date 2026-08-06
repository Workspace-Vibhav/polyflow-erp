import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

const agingBuckets = [
  { bucket: "0-30 days", maxDays: 30 },
  { bucket: "31-60 days", maxDays: 60 },
  { bucket: "61-90 days", maxDays: 90 },
  { bucket: "91-120 days", maxDays: 120 },
  { bucket: "121-180 days", maxDays: 180 },
  { bucket: "More than 180 days", maxDays: Number.POSITIVE_INFINITY },
] as const;

function lotAgeDays(receivedAt: Date) {
  return Math.max(0, Math.floor((Date.now() - receivedAt.getTime()) / 86_400_000));
}

function ageBucket(ageDays: number) {
  return agingBuckets.find(({ maxDays }) => ageDays <= maxDays)!.bucket;
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [inventoryLots, materials, grades, movements] = await Promise.all([
    prisma.inventoryLot.findMany({
      include: {
        material: true,
        rackSlot: {
          include: { rack: true },
        },
      },
      orderBy: [{ itemType: "asc" }, { itemName: "asc" }],
    }),
    prisma.material.findMany({ where: { active: true }, orderBy: { code: "asc" } }),
    prisma.grade.findMany({ where: { active: true }, orderBy: { code: "asc" } }),
    prisma.inventoryMovement.findMany({ include: { inventoryLot: true }, orderBy: { createdAt: "desc" }, take: 30 }),
  ]);

  const lots = inventoryLots.map((lot) => {
    const ageDays = lotAgeDays(lot.receivedAt);
    return { ...lot, ageDays, ageBucket: ageBucket(ageDays) };
  });

  const itemTypes = ["RAW_MATERIAL", "WIP", "FINISHED_GOODS"] as const;
  const aging = Object.fromEntries(
    itemTypes.map((itemType) => [
      itemType,
      agingBuckets.map(({ bucket }) => {
        const matchingLots = lots.filter(
          (lot) => lot.itemType === itemType && lot.quantityKg > 0 && lot.ageBucket === bucket,
        );
        return {
          bucket,
          quantityKg: matchingLots.reduce((sum, lot) => sum + lot.quantityKg, 0),
          lotCount: matchingLots.length,
        };
      }),
    ]),
  );

  const currentStock = Object.fromEntries(
    itemTypes.map((itemType) => {
      const matchingLots = lots.filter((lot) => lot.itemType === itemType && lot.quantityKg > 0);
      return [
        itemType,
        {
          quantityKg: matchingLots.reduce((sum, lot) => sum + lot.quantityKg, 0),
          lotCount: matchingLots.length,
          assignedQuantityKg: matchingLots
            .filter((lot) => Boolean(lot.rackSlotId))
            .reduce((sum, lot) => sum + lot.quantityKg, 0),
          unassignedQuantityKg: matchingLots
            .filter((lot) => !lot.rackSlotId)
            .reduce((sum, lot) => sum + lot.quantityKg, 0),
        },
      ];
    }),
  );

  return NextResponse.json({ lots, materials, grades, movements, aging, currentStock });
}
