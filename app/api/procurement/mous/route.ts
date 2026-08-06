import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { audit } from "@/lib/audit";

const allowedRoles = ["ADMIN", "PROCUREMENT", "MANAGEMENT"];

const schema = z.object({
  vendorId: z.string().min(1),
  materialId: z.string().min(1),
  annualQuantityKg: z.coerce.number().positive(),
  ratePerKg: z.coerce.number().positive(),
  startDate: z.string().min(1),
  endDate: z.string().min(1),
  notes: z.string().trim().max(1000).optional(),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!allowedRoles.includes(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const mous = await prisma.procurementMou.findMany({
    include: {
      vendor: true,
      material: true,
      purchaseOrders: {
        select: { id: true, number: true, status: true, orderDate: true, totalAmount: true },
        orderBy: { orderDate: "desc" },
      },
    },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ mous });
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
      { error: parsed.error.issues[0]?.message || "Invalid MOU" },
      { status: 400 },
    );
  }

  const startDate = new Date(`${parsed.data.startDate}T00:00:00`);
  const endDate = new Date(`${parsed.data.endDate}T23:59:59.999`);
  if (endDate < startDate) {
    return NextResponse.json({ error: "End date must be on or after start date." }, { status: 400 });
  }

  const vendorMaterial = await prisma.vendorMaterial.findUnique({
    where: {
      vendorId_materialId: {
        vendorId: parsed.data.vendorId,
        materialId: parsed.data.materialId,
      },
    },
    include: { vendor: true, material: true },
  });
  if (!vendorMaterial?.approved || !vendorMaterial.vendor.approved) {
    return NextResponse.json(
      { error: "Select an approved vendor-material combination." },
      { status: 409 },
    );
  }

  const sequence = (await prisma.procurementMou.count()) + 1;
  const number = `MOU-${new Date().getFullYear()}-${String(sequence).padStart(4, "0")}`;
  const mou = await prisma.procurementMou.create({
    data: {
      number,
      vendorId: parsed.data.vendorId,
      materialId: parsed.data.materialId,
      annualQuantityKg: parsed.data.annualQuantityKg,
      ratePerKg: parsed.data.ratePerKg,
      startDate,
      endDate,
      notes: parsed.data.notes || undefined,
    },
    include: { vendor: true, material: true },
  });

  await audit({
    userId: user.id,
    action: "CREATE_PROCUREMENT_MOU",
    entityType: "ProcurementMou",
    entityId: mou.id,
    summary: `Created ${mou.number} for ${mou.annualQuantityKg} kg ${mou.material.code}`,
  });
  return NextResponse.json(mou);
}
