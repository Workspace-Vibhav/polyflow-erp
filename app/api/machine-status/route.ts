import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { audit } from "@/lib/audit";

const schema = z.object({
  machineId: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  status: z.enum(["RUNNING", "IDLE", "BREAKDOWN"]),
  notes: z.string().trim().max(500).optional(),
});

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const url = new URL(request.url);
  const from = url.searchParams.get("from");
  const statuses = await prisma.machineDailyStatus.findMany({
    where: from ? { date: { gte: new Date(`${from}T00:00:00.000Z`) } } : undefined,
    include: { machine: { select: { code: true, name: true } } },
    orderBy: [{ date: "desc" }, { machine: { code: "asc" } }],
  });
  return NextResponse.json({ statuses });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!["ADMIN", "PRODUCTION", "MANAGEMENT"].includes(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid machine status" }, { status: 400 });
  }
  const date = new Date(`${parsed.data.date}T00:00:00.000Z`);
  const status = await prisma.machineDailyStatus.upsert({
    where: { machineId_date: { machineId: parsed.data.machineId, date } },
    update: { status: parsed.data.status, notes: parsed.data.notes },
    create: { machineId: parsed.data.machineId, date, status: parsed.data.status, notes: parsed.data.notes },
    include: { machine: true },
  });
  await audit({
    userId: user.id,
    action: "SET_MACHINE_DAILY_STATUS",
    entityType: "MachineDailyStatus",
    entityId: status.id,
    summary: `${status.machine.code} marked ${status.status} for ${parsed.data.date}`,
  });
  return NextResponse.json(status);
}
