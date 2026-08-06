import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { recordProductionEntry } from "@/lib/production-entry";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!["ADMIN", "PLANNING", "PRODUCTION", "STORE", "MANAGEMENT"].includes(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const [entries, machines, grades, approvedPlan] = await Promise.all([
    prisma.productionEntry.findMany({
      include: { machine: true, grade: true },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      take: 100,
    }),
    prisma.machine.findMany({ orderBy: { code: "asc" } }),
    prisma.grade.findMany({ where: { active: true }, orderBy: [{ colorSequence: "asc" }, { code: "asc" }] }),
    prisma.productionPlan.findFirst({
      where: { status: { in: ["APPROVED", "IN_PROGRESS"] } },
      orderBy: { generatedAt: "desc" },
      include: {
        lines: {
          include: { machine: true, grade: true },
          orderBy: [{ date: "asc" }, { sequenceNo: "asc" }],
        },
      },
    }),
  ]);
  return NextResponse.json({
    entries,
    machines,
    grades,
    approvedPlan,
    automation: {
      sensorEndpoint: "/api/production-entries/ingest",
      supportedSources: ["SENSOR", "CAMERA"],
      ingestKeyConfigured: Boolean(process.env.SENSOR_INGEST_KEY),
    },
  });
}

const schema = z.object({
  date: z.string(),
  shift: z.enum(["A", "B", "C"]),
  machineId: z.string(),
  gradeId: z.string(),
  inputKg: z.coerce.number().positive(),
  outputKg: z.coerce.number().positive(),
  bagCount: z.coerce.number().int().nonnegative(),
  bagWeightKg: z.coerce.number().positive().default(25),
  supervisor: z.string().min(2),
  notes: z.string().optional(),
});

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!["ADMIN", "PRODUCTION", "STORE"].includes(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid production entry" }, { status: 400 });
  }
  try {
    const result = await recordProductionEntry({ ...parsed.data, source: "MANUAL" });
    await audit({
      userId: user.id,
      action: "RECORD_PRODUCTION",
      entityType: "ProductionEntry",
      entityId: result.entry.id,
      summary: `Recorded ${parsed.data.outputKg} kg manual output`,
    });
    return NextResponse.json(result.entry);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Production entry failed" }, { status: 409 });
  }
}
