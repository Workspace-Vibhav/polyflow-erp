import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { audit } from "@/lib/audit";

const schema = z.object({
  lotId: z.string().min(1),
  quantityKg: z.coerce.number().finite().refine((value) => Math.abs(value) > 0.0001, "Adjustment cannot be zero"),
  reason: z.string().trim().min(3).max(500),
});

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!["ADMIN", "STORE", "MANAGEMENT"].includes(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid adjustment" }, { status: 400 });
  }
  try {
    const result = await prisma.$transaction(async (tx) => {
      const lot = await tx.inventoryLot.findUnique({ where: { id: parsed.data.lotId } });
      if (!lot) throw new Error("Inventory lot not found");
      if (lot.quantityKg + parsed.data.quantityKg < -0.001) throw new Error("Adjustment would make stock negative");
      const updated = await tx.inventoryLot.update({
        where: { id: lot.id },
        data: { quantityKg: { increment: parsed.data.quantityKg } },
      });
      const movement = await tx.inventoryMovement.create({
        data: {
          inventoryLotId: lot.id,
          movementType: parsed.data.quantityKg > 0 ? "ADJUSTMENT_IN" : "ADJUSTMENT_OUT",
          quantityKg: Math.abs(parsed.data.quantityKg),
          referenceType: "PhysicalCount",
          reason: parsed.data.reason,
        },
      });
      return { lot: updated, movement };
    });
    await audit({
      userId: user.id,
      action: "ADJUST_INVENTORY",
      entityType: "InventoryLot",
      entityId: result.lot.id,
      summary: `${parsed.data.quantityKg > 0 ? "+" : ""}${parsed.data.quantityKg} kg: ${parsed.data.reason}`,
    });
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Adjustment failed" }, { status: 409 });
  }
}
