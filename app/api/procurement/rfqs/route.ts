import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { audit } from "@/lib/audit";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!['ADMIN', 'PROCUREMENT', 'PLANNING', 'MANAGEMENT'].includes(user.role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const [rfqs, purchaseOrders, mous, mrpRun, materials, vendors] = await Promise.all([
    prisma.rfq.findMany({ include: { material: true, vendors: { include: { vendor: true } }, quotations: { include: { vendor: true } }, purchaseOrders: true }, orderBy: { createdAt: "desc" } }),
    prisma.purchaseOrder.findMany({ include: { vendor: true, mou: true, lines: { include: { material: true } }, goodsReceipts: { select: { id: true, number: true, gateEntryAt: true } } }, orderBy: { orderDate: "desc" } }),
    prisma.procurementMou.findMany({ include: { vendor: true, material: true }, orderBy: { createdAt: "desc" } }),
    prisma.mrpRun.findFirst({ orderBy: { runAt: "desc" }, include: { lines: { include: { material: true }, where: { netRequiredKg: { gt: 0 } }, orderBy: { netRequiredKg: "desc" } } } }),
    prisma.material.findMany({ orderBy: { code: "asc" } }),
    prisma.vendor.findMany({ where: { approved: true }, include: { materials: { where: { approved: true }, select: { materialId: true, lastRate: true } } }, orderBy: { name: "asc" } }),
  ]);
  return NextResponse.json({ rfqs, purchaseOrders, mous, mrpRun, materials, vendors });
}

const schema = z.object({ materialId: z.string(), quantityKg: z.coerce.number().positive(), requiredBy: z.string(), vendorIds: z.array(z.string()).min(1), notes: z.string().optional() });
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!['ADMIN', 'PROCUREMENT', 'PLANNING', 'MANAGEMENT'].includes(user.role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid RFQ" }, { status: 400 });
  const sequence = (await prisma.rfq.count()) + 1;
  const number = `RFQ-${new Date().getFullYear()}-${String(sequence).padStart(4, "0")}`;
  const rfq = await prisma.rfq.create({ data: { number, materialId: parsed.data.materialId, quantityKg: parsed.data.quantityKg, requiredBy: new Date(`${parsed.data.requiredBy}T00:00:00`), status: "SENT", notes: parsed.data.notes, vendors: { create: parsed.data.vendorIds.map((vendorId) => ({ vendorId, sentAt: new Date() })) } }, include: { material: true, vendors: { include: { vendor: true } } } });
  await audit({ userId: user.id, action: "CREATE_RFQ", entityType: "Rfq", entityId: rfq.id, summary: `Raised ${number} for ${rfq.quantityKg} kg ${rfq.material.code}` });
  return NextResponse.json(rfq);
}
