import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { sendPurchaseOrderEmail } from "@/lib/email";

const schema = z.object({
  mode: z.enum(["RFQ", "AD_HOC", "MOU"]).optional(),
  rfqId: z.string().optional(),
  mouId: z.string().optional(),
  vendorId: z.string().optional(),
  materialId: z.string().optional(),
  quantityKg: z.coerce.number().positive().optional(),
  ratePerKg: z.coerce.number().positive().optional(),
  expectedDate: z.string().optional(),
  notes: z.string().trim().max(1000).optional(),
});

const poInclude = {
  vendor: true,
  lines: { include: { material: true } },
  mou: { include: { material: true } },
} as const;

async function nextPoNumber() {
  const count = (await prisma.purchaseOrder.count()) + 1;
  return `PO-${new Date().getFullYear()}-${String(count).padStart(4, "0")}`;
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!["ADMIN", "PROCUREMENT", "MANAGEMENT"].includes(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid purchase order" },
      { status: 400 },
    );
  }
  const input = parsed.data;
  const mode = input.mode || (input.rfqId ? "RFQ" : "AD_HOC");

  try {
    if (mode === "RFQ") {
      if (!input.rfqId) {
        return NextResponse.json({ error: "RFQ is required." }, { status: 400 });
      }
      const rfq = await prisma.rfq.findUnique({
        where: { id: input.rfqId },
        include: {
          material: true,
          quotations: {
            include: { vendor: true },
            orderBy: [{ ratePerKg: "asc" }, { leadTimeDays: "asc" }],
          },
        },
      });
      if (!rfq || !rfq.quotations.length) {
        return NextResponse.json(
          { error: "Quotations are required before awarding." },
          { status: 409 },
        );
      }
      if (rfq.status === "AWARDED" || rfq.status === "CLOSED") {
        return NextResponse.json({ error: "This RFQ has already been awarded." }, { status: 409 });
      }

      const totalAvailability = rfq.quotations.reduce(
        (sum, quote) => sum + quote.availableKg,
        0,
      );
      if (totalAvailability + 0.001 < rfq.quantityKg) {
        return NextResponse.json(
          {
            error: `${(rfq.quantityKg - totalAvailability).toFixed(0)} kg remains uncovered by vendor availability.`,
          },
          { status: 409 },
        );
      }

      let remaining = rfq.quantityKg;
      const created = [];
      for (const quote of rfq.quotations) {
        if (remaining <= 0.001) break;
        const quantity = Math.min(remaining, quote.availableKg);
        if (quantity <= 0) continue;
        const po = await prisma.purchaseOrder.create({
          data: {
            number: await nextPoNumber(),
            rfqId: rfq.id,
            vendorId: quote.vendorId,
            expectedDate: new Date(Date.now() + quote.leadTimeDays * 86_400_000),
            totalAmount: quantity * quote.ratePerKg,
            procurementMode: "AD_HOC",
            notes:
              input.notes ||
              `Auto-awarded from ${rfq.number} using lowest landed-rate sequence`,
            lines: {
              create: {
                materialId: rfq.materialId,
                quantityKg: quantity,
                ratePerKg: quote.ratePerKg,
              },
            },
          },
          include: poInclude,
        });
        await prisma.quotation.update({
          where: { id: quote.id },
          data: { selected: true },
        });
        created.push(po);
        remaining -= quantity;
      }
      await prisma.rfq.update({ where: { id: rfq.id }, data: { status: "AWARDED" } });
      await Promise.allSettled(created.map((po) => sendPurchaseOrderEmail(po)));
      await audit({
        userId: user.id,
        action: "AWARD_RFQ",
        entityType: "Rfq",
        entityId: rfq.id,
        summary: `Created ${created.length} purchase order(s) for ${rfq.number}`,
      });
      return NextResponse.json(created);
    }

    if (!input.quantityKg || !input.expectedDate) {
      return NextResponse.json(
        { error: "Quantity and expected date are required." },
        { status: 400 },
      );
    }
    const expectedDate = new Date(`${input.expectedDate}T00:00:00`);

    if (mode === "MOU") {
      if (!input.mouId) {
        return NextResponse.json({ error: "MOU is required." }, { status: 400 });
      }
      const poNumber = await nextPoNumber();
      const po = await prisma.$transaction(async (tx) => {
        const mou = await tx.procurementMou.findUnique({
          where: { id: input.mouId },
          include: { material: true, vendor: true },
        });
        if (!mou || mou.status !== "ACTIVE") throw new Error("MOU is not active.");
        const now = new Date();
        if (now < mou.startDate || now > mou.endDate) {
          throw new Error("MOU is outside its validity period.");
        }
        const available = mou.annualQuantityKg - mou.releasedQuantityKg;
        if (input.quantityKg! > available + 0.001) {
          throw new Error(`Only ${available.toFixed(0)} kg remains available on ${mou.number}.`);
        }
        const created = await tx.purchaseOrder.create({
          data: {
            number: poNumber,
            vendorId: mou.vendorId,
            expectedDate,
            totalAmount: input.quantityKg! * mou.ratePerKg,
            procurementMode: "MOU",
            mouId: mou.id,
            notes: input.notes || `Release against ${mou.number}`,
            lines: {
              create: {
                materialId: mou.materialId,
                quantityKg: input.quantityKg!,
                ratePerKg: mou.ratePerKg,
              },
            },
          },
          include: poInclude,
        });
        await tx.procurementMou.update({
          where: { id: mou.id },
          data: { releasedQuantityKg: { increment: input.quantityKg! } },
        });
        return created;
      });
      await sendPurchaseOrderEmail(po);
      await audit({
        userId: user.id,
        action: "RELEASE_MOU_PURCHASE_ORDER",
        entityType: "PurchaseOrder",
        entityId: po.id,
        summary: `Created ${po.number} against ${po.mou?.number}`,
      });
      return NextResponse.json(po);
    }

    if (!input.vendorId || !input.materialId || !input.ratePerKg) {
      return NextResponse.json(
        { error: "Vendor, material, quantity, rate, and expected date are required." },
        { status: 400 },
      );
    }
    const vendorMaterial = await prisma.vendorMaterial.findUnique({
      where: {
        vendorId_materialId: {
          vendorId: input.vendorId,
          materialId: input.materialId,
        },
      },
      include: { vendor: true },
    });
    if (!vendorMaterial?.approved || !vendorMaterial.vendor.approved) {
      return NextResponse.json(
        { error: "Select an approved vendor-material combination." },
        { status: 409 },
      );
    }
    const po = await prisma.purchaseOrder.create({
      data: {
        number: await nextPoNumber(),
        vendorId: input.vendorId,
        expectedDate,
        totalAmount: input.quantityKg * input.ratePerKg,
        procurementMode: "AD_HOC",
        notes: input.notes || "Direct ad-hoc purchase order",
        lines: {
          create: {
            materialId: input.materialId,
            quantityKg: input.quantityKg,
            ratePerKg: input.ratePerKg,
          },
        },
      },
      include: poInclude,
    });
    await sendPurchaseOrderEmail(po);
    await audit({
      userId: user.id,
      action: "CREATE_AD_HOC_PURCHASE_ORDER",
      entityType: "PurchaseOrder",
      entityId: po.id,
      summary: `Created direct purchase order ${po.number}`,
    });
    return NextResponse.json(po);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Purchase order creation failed" },
      { status: 409 },
    );
  }
}
