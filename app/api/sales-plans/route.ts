import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { audit } from "@/lib/audit";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!['ADMIN', 'SALES', 'PLANNING', 'MANAGEMENT'].includes(user.role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const [plans, grades, finishedGoodsLots] = await Promise.all([
    prisma.salesPlan.findMany({ orderBy: { createdAt: "desc" }, include: { lines: { include: { grade: true }, orderBy: { deliveryDate: "asc" } }, createdBy: { select: { name: true } } } }),
    prisma.grade.findMany({ where: { active: true }, orderBy: { code: "asc" } }),
    prisma.inventoryLot.findMany({
      where: { itemType: "FINISHED_GOODS", gradeCode: { not: null } },
      select: { gradeCode: true, quantityKg: true },
    }),
  ]);
  const fgInventoryByGrade = finishedGoodsLots.reduce<Record<string, number>>((inventory, lot) => {
    if (lot.gradeCode) inventory[lot.gradeCode] = (inventory[lot.gradeCode] || 0) + lot.quantityKg;
    return inventory;
  }, {});
  return NextResponse.json({ plans, grades, fgInventoryByGrade });
}

const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("createPlan"), month: z.string().regex(/^\d{4}-\d{2}$/), name: z.string().min(3) }),
  z.object({ action: z.literal("addLine"), salesPlanId: z.string(), salesperson: z.string().min(2), gradeId: z.string(), quantityTon: z.coerce.number().positive(), deliveryDate: z.string(), customerRegion: z.string().optional(), customerName: z.string().optional(), notes: z.string().optional() }),
  z.object({ action: z.literal("freeze"), salesPlanId: z.string() }),
  z.object({ action: z.literal("reopen"), salesPlanId: z.string() }),
  z.object({ action: z.literal("deleteLine"), lineId: z.string() }),
]);

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!['ADMIN', 'SALES', 'PLANNING', 'MANAGEMENT'].includes(user.role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const parsed = actionSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid request" }, { status: 400 });
  const input = parsed.data;
  try {
    if (input.action === "createPlan") {
      const plan = await prisma.salesPlan.create({ data: { month: input.month, name: input.name, createdById: user.id } });
      await audit({ userId: user.id, action: "CREATE", entityType: "SalesPlan", entityId: plan.id, summary: `Created ${plan.name}` });
      return NextResponse.json(plan);
    }
    if (input.action === "addLine") {
      const plan = await prisma.salesPlan.findUnique({ where: { id: input.salesPlanId } });
      if (!plan || plan.status !== "DRAFT") return NextResponse.json({ error: "Only draft plans can be edited." }, { status: 409 });
      const line = await prisma.salesPlanLine.create({ data: { salesPlanId: input.salesPlanId, salesperson: input.salesperson, gradeId: input.gradeId, quantityTon: input.quantityTon, deliveryDate: new Date(`${input.deliveryDate}T00:00:00`), customerRegion: input.customerRegion, customerName: input.customerName, notes: input.notes } });
      await audit({ userId: user.id, action: "ADD_LINE", entityType: "SalesPlan", entityId: plan.id, summary: `Added ${input.quantityTon} ton sales target` });
      return NextResponse.json(line);
    }
    if (input.action === "deleteLine") {
      const line = await prisma.salesPlanLine.findUnique({ where: { id: input.lineId }, include: { salesPlan: true } });
      if (!line || line.salesPlan.status !== "DRAFT") return NextResponse.json({ error: "Only draft plan lines can be deleted." }, { status: 409 });
      await prisma.salesPlanLine.delete({ where: { id: input.lineId } });
      await audit({ userId: user.id, action: "DELETE_LINE", entityType: "SalesPlan", entityId: line.salesPlanId, summary: `Removed a ${line.quantityTon} ton target` });
      return NextResponse.json({ ok: true });
    }
    const status = input.action === "freeze" ? "FROZEN" : "DRAFT";
    const plan = await prisma.salesPlan.update({ where: { id: input.salesPlanId }, data: { status, frozenAt: status === "FROZEN" ? new Date() : null } });
    await audit({ userId: user.id, action: input.action.toUpperCase(), entityType: "SalesPlan", entityId: plan.id, summary: `${input.action === "freeze" ? "Froze" : "Reopened"} ${plan.name}` });
    return NextResponse.json(plan);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Operation failed" }, { status: 500 });
  }
}
