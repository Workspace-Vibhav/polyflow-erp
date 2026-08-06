import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { audit } from "@/lib/audit";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!['ADMIN', 'PLANNING', 'PRODUCTION', 'MANAGEMENT'].includes(user.role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const [plans, salesPlans, machines] = await Promise.all([
    prisma.productionPlan.findMany({ orderBy: { generatedAt: "desc" }, take: 10, include: { salesPlan: true, lines: { include: { machine: true, grade: true }, orderBy: [{ date: "asc" }, { sequenceNo: "asc" }] } } }),
    prisma.salesPlan.findMany({ where: { status: { in: ["FROZEN", "APPROVED"] } }, orderBy: { createdAt: "desc" } }),
    prisma.machine.findMany({ orderBy: { code: "asc" } }),
  ]);
  return NextResponse.json({ plans, salesPlans, machines });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!['ADMIN', 'PLANNING', 'PRODUCTION', 'MANAGEMENT'].includes(user.role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const parsed = z.discriminatedUnion("action", [
    z.object({ action: z.literal("approve"), planId: z.string() }),
    z.object({ action: z.literal("updateLine"), lineId: z.string(), date: z.string(), machineId: z.string(), plannedQtyTon: z.coerce.number().positive() }),
  ]).safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid production plan request." }, { status: 400 });
  if (parsed.data.action === "approve") {
    const plan = await prisma.productionPlan.update({ where: { id: parsed.data.planId }, data: { status: "APPROVED", approvedAt: new Date() } });
    await audit({ userId: user.id, action: "APPROVE", entityType: "ProductionPlan", entityId: plan.id, summary: `Approved ${plan.name}` });
    return NextResponse.json(plan);
  }
  const currentLine = await prisma.productionPlanLine.findUnique({
    where: { id: parsed.data.lineId },
    include: { grade: true },
  });
  if (!currentLine) return NextResponse.json({ error: "Production plan line not found." }, { status: 404 });
  const line = await prisma.productionPlanLine.update({
    where: { id: parsed.data.lineId },
    data: {
      date: new Date(`${parsed.data.date}T00:00:00`),
      machineId: parsed.data.machineId,
      plannedQtyTon: parsed.data.plannedQtyTon,
      expectedInputKg: (parsed.data.plannedQtyTon * 1000) / (1 - currentLine.grade.lossNormPct / 100),
      riskReason: "Manual planning override — revalidate capacity, changeover sequence, and delivery date",
    },
  });
  await audit({ userId: user.id, action: "MANUAL_OVERRIDE", entityType: "ProductionPlanLine", entityId: line.id, summary: "Manually adjusted production allocation" });
  return NextResponse.json(line);
}
