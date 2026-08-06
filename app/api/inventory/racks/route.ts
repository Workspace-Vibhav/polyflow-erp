import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

const managingRoles = ["ADMIN", "STORE", "MANAGEMENT"];

function lotAgeDays(receivedAt: Date) {
  return Math.max(0, Math.floor((Date.now() - receivedAt.getTime()) / 86_400_000));
}

function withSlotMetrics<
  T extends {
    maxCapacityKg: number;
    lots: Array<{ quantityKg: number; receivedAt: Date }>;
  },
>(slot: T) {
  const lots = slot.lots.map((lot) => ({ ...lot, ageDays: lotAgeDays(lot.receivedAt) }));
  const occupiedKg = lots.reduce((sum, lot) => sum + Math.max(0, lot.quantityKg), 0);
  const availableKg = Math.max(0, slot.maxCapacityKg - occupiedKg);
  const utilizationPct =
    slot.maxCapacityKg > 0 ? Math.min(100, (occupiedKg / slot.maxCapacityKg) * 100) : 0;
  return { ...slot, lots, occupiedKg, availableKg, utilizationPct };
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [rackRecords, unassignedRecords] = await Promise.all([
    prisma.warehouseRack.findMany({
      include: {
        slots: {
          include: {
            lots: {
              where: { quantityKg: { gt: 0 } },
              include: { material: true },
              orderBy: [{ itemType: "asc" }, { itemName: "asc" }],
            },
          },
          orderBy: [{ levelNo: "desc" }, { bayNo: "asc" }],
        },
      },
      orderBy: [{ zone: "asc" }, { aisle: "asc" }, { code: "asc" }],
    }),
    prisma.inventoryLot.findMany({
      where: { rackSlotId: null, quantityKg: { gt: 0 } },
      include: { material: true },
      orderBy: [{ itemType: "asc" }, { itemName: "asc" }],
    }),
  ]);

  const racks = rackRecords.map((rack) => ({
    ...rack,
    slots: rack.slots.map(withSlotMetrics),
  }));
  const unassignedLots = unassignedRecords.map((lot) => ({
    ...lot,
    ageDays: lotAgeDays(lot.receivedAt),
  }));

  return NextResponse.json({
    racks,
    unassignedLots,
    canManage: managingRoles.includes(user.role),
  });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!managingRoles.includes(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const inventoryLotId =
    typeof body.inventoryLotId === "string"
      ? body.inventoryLotId.trim()
      : typeof body.lotId === "string"
        ? body.lotId.trim()
        : "";
  const rackSlotValue = body.rackSlotId !== undefined ? body.rackSlotId : body.slotId;
  const rackSlotId =
    rackSlotValue === null || rackSlotValue === ""
      ? null
      : typeof rackSlotValue === "string"
        ? rackSlotValue.trim()
        : undefined;

  if (!inventoryLotId) {
    return NextResponse.json({ error: "inventoryLotId is required" }, { status: 400 });
  }
  if (rackSlotId === undefined) {
    return NextResponse.json(
      { error: "rackSlotId is required; use null to remove a rack assignment" },
      { status: 400 },
    );
  }

  try {
    const updatedLot = await prisma.$transaction(async (tx) => {
      const lot = await tx.inventoryLot.findUnique({ where: { id: inventoryLotId } });
      if (!lot) throw new Error("LOT_NOT_FOUND");

      if (rackSlotId === null) {
        const updated = await tx.inventoryLot.update({
          where: { id: lot.id },
          data: { rackSlotId: null, location: "UNASSIGNED" },
          include: { material: true, rackSlot: { include: { rack: true } } },
        });
        await tx.auditLog.create({
          data: {
            userId: user.id,
            action: "UNASSIGN_RACK_SLOT",
            entityType: "InventoryLot",
            entityId: lot.id,
            summary: `Removed ${lot.itemName} (${lot.batchLot}) from its rack slot`,
            metadata: JSON.stringify({ previousRackSlotId: lot.rackSlotId }),
          },
        });
        return updated;
      }

      const slot = await tx.rackSlot.findUnique({
        where: { id: rackSlotId },
        include: {
          rack: true,
          lots: {
            where: { quantityKg: { gt: 0 }, id: { not: lot.id } },
            select: { quantityKg: true },
          },
        },
      });
      if (!slot) throw new Error("SLOT_NOT_FOUND");

      const occupiedByOtherLots = slot.lots.reduce((sum, item) => sum + item.quantityKg, 0);
      if (occupiedByOtherLots + Math.max(0, lot.quantityKg) > slot.maxCapacityKg) {
        throw new Error("SLOT_CAPACITY_EXCEEDED");
      }

      const updated = await tx.inventoryLot.update({
        where: { id: lot.id },
        data: {
          rackSlotId: slot.id,
          location: `${slot.rack.code} / ${slot.code}`,
        },
        include: { material: true, rackSlot: { include: { rack: true } } },
      });
      await tx.auditLog.create({
        data: {
          userId: user.id,
          action: lot.rackSlotId ? "MOVE_RACK_SLOT" : "ASSIGN_RACK_SLOT",
          entityType: "InventoryLot",
          entityId: lot.id,
          summary: `${lot.rackSlotId ? "Moved" : "Assigned"} ${lot.itemName} (${lot.batchLot}) to ${slot.code}`,
          metadata: JSON.stringify({
            previousRackSlotId: lot.rackSlotId,
            rackSlotId: slot.id,
            rackCode: slot.rack.code,
          }),
        },
      });
      return updated;
    });

    return NextResponse.json({
      lot: { ...updatedLot, ageDays: lotAgeDays(updatedLot.receivedAt) },
    });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "LOT_NOT_FOUND") {
        return NextResponse.json({ error: "Inventory lot not found" }, { status: 404 });
      }
      if (error.message === "SLOT_NOT_FOUND") {
        return NextResponse.json({ error: "Rack slot not found" }, { status: 404 });
      }
      if (error.message === "SLOT_CAPACITY_EXCEEDED") {
        return NextResponse.json(
          { error: "The selected rack slot does not have enough available capacity" },
          { status: 409 },
        );
      }
    }
    return NextResponse.json({ error: "Unable to update rack assignment" }, { status: 500 });
  }
}
