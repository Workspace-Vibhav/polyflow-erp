import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { audit } from "@/lib/audit";

const allowedRoles = ["ADMIN", "PROCUREMENT", "STORE", "MANAGEMENT"];
const lineSchema = z.object({
  purchaseOrderLineId: z.string().min(1),
  quantityKg: z.coerce.number().positive(),
  batchLot: z.string().trim().min(1).max(100),
});
const schema = z.object({
  purchaseOrderId: z.string().min(1),
  gateEntryAt: z.string().optional(),
  vehicleNumber: z.string().trim().max(50).optional(),
  invoiceNumber: z.string().trim().max(100).optional(),
  receivedBy: z.string().trim().min(1).max(100),
  location: z.string().trim().min(1).max(100).default("Raw Material Store"),
  lines: z.array(lineSchema).min(1),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!allowedRoles.includes(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const [purchaseOrders, goodsReceipts] = await Promise.all([
    prisma.purchaseOrder.findMany({
      where: { status: { in: ["OPEN", "PARTIALLY_RECEIVED"] } },
      include: {
        vendor: true,
        mou: { select: { number: true } },
        lines: { include: { material: true }, orderBy: { id: "asc" } },
      },
      orderBy: [{ expectedDate: "asc" }, { orderDate: "asc" }],
    }),
    prisma.goodsReceiptNote.findMany({
      include: {
        vendor: true,
        purchaseOrder: { select: { number: true } },
        lines: { include: { material: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
  ]);
  return NextResponse.json({ purchaseOrders, goodsReceipts });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!allowedRoles.includes(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid goods receipt" },
      { status: 400 },
    );
  }
  const duplicateLine = parsed.data.lines.find(
    (line, index, lines) =>
      lines.findIndex((candidate) => candidate.purchaseOrderLineId === line.purchaseOrderLineId) !==
      index,
  );
  if (duplicateLine) {
    return NextResponse.json(
      { error: "Each purchase order line can appear only once per GRN." },
      { status: 400 },
    );
  }

  const grnCount = (await prisma.goodsReceiptNote.count()) + 1;
  const grnNumber = `GRN-${new Date().getFullYear()}-${String(grnCount).padStart(4, "0")}`;

  try {
    const result = await prisma.$transaction(async (tx) => {
      const po = await tx.purchaseOrder.findUnique({
        where: { id: parsed.data.purchaseOrderId },
        include: { lines: { include: { material: true } }, vendor: true },
      });
      if (!po || po.status === "CLOSED" || po.status === "CANCELLED") {
        throw new Error("Purchase order is not open for receipt.");
      }

      const poLines = new Map(po.lines.map((line) => [line.id, line]));
      for (const receiptLine of parsed.data.lines) {
        const poLine = poLines.get(receiptLine.purchaseOrderLineId);
        if (!poLine) throw new Error("A receipt line does not belong to this purchase order.");
        const remaining = poLine.quantityKg - poLine.receivedKg;
        if (receiptLine.quantityKg > remaining + 0.001) {
          throw new Error(
            `${poLine.material.code} receipt exceeds the ${remaining.toFixed(2)} kg open balance.`,
          );
        }
      }

      const gateEntryAt = parsed.data.gateEntryAt
        ? new Date(parsed.data.gateEntryAt)
        : new Date();
      if (Number.isNaN(gateEntryAt.getTime())) throw new Error("Invalid gate entry date.");
      const grn = await tx.goodsReceiptNote.create({
        data: {
          number: grnNumber,
          purchaseOrderId: po.id,
          vendorId: po.vendorId,
          gateEntryAt,
          vehicleNumber: parsed.data.vehicleNumber || undefined,
          invoiceNumber: parsed.data.invoiceNumber || undefined,
          receivedBy: parsed.data.receivedBy,
        },
      });

      for (const receiptLine of parsed.data.lines) {
        const poLine = poLines.get(receiptLine.purchaseOrderLineId)!;
        const lot = await tx.inventoryLot.create({
          data: {
            itemType: "RAW_MATERIAL",
            materialId: poLine.materialId,
            itemName: poLine.material.name,
            location: parsed.data.location,
            quantityKg: receiptLine.quantityKg,
            batchLot: receiptLine.batchLot,
            receivedAt: gateEntryAt,
            notes: `Received on ${grn.number} against ${po.number} from ${po.vendor.name}`,
          },
        });
        await tx.goodsReceiptLine.create({
          data: {
            goodsReceiptNoteId: grn.id,
            purchaseOrderLineId: poLine.id,
            materialId: poLine.materialId,
            inventoryLotId: lot.id,
            quantityKg: receiptLine.quantityKg,
            batchLot: receiptLine.batchLot,
          },
        });
        await tx.inventoryMovement.create({
          data: {
            inventoryLotId: lot.id,
            movementType: "RECEIPT",
            quantityKg: receiptLine.quantityKg,
            referenceType: "GoodsReceiptNote",
            referenceId: grn.id,
            reason: `Posted ${grn.number} against ${po.number}`,
          },
        });
        await tx.purchaseOrderLine.update({
          where: { id: poLine.id },
          data: { receivedKg: { increment: receiptLine.quantityKg } },
        });
      }

      const refreshedLines = await tx.purchaseOrderLine.findMany({
        where: { purchaseOrderId: po.id },
      });
      const closed = refreshedLines.every(
        (line) => line.receivedKg >= line.quantityKg - 0.001,
      );
      const updatedPo = await tx.purchaseOrder.update({
        where: { id: po.id },
        data: { status: closed ? "CLOSED" : "PARTIALLY_RECEIVED" },
      });
      const postedGrn = await tx.goodsReceiptNote.findUnique({
        where: { id: grn.id },
        include: {
          vendor: true,
          purchaseOrder: { select: { number: true } },
          lines: { include: { material: true, inventoryLot: true } },
        },
      });
      return { purchaseOrder: updatedPo, goodsReceipt: postedGrn };
    });

    const totalReceived = parsed.data.lines.reduce((sum, line) => sum + line.quantityKg, 0);
    await audit({
      userId: user.id,
      action: "POST_GOODS_RECEIPT",
      entityType: "GoodsReceiptNote",
      entityId: result.goodsReceipt?.id,
      summary: `Posted ${grnNumber}: ${totalReceived.toFixed(2)} kg received`,
    });
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Goods receipt failed" },
      { status: 409 },
    );
  }
}
