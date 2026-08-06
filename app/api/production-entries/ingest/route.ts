import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { recordProductionEntry } from "@/lib/production-entry";

const schema = z.object({
  externalRef: z.string().trim().min(3).max(128).regex(/^[A-Za-z0-9._:/-]+$/, "externalRef contains unsupported characters"),
  source: z.enum(["SENSOR", "CAMERA"]),
  timestamp: z.string().datetime({ offset: true }),
  shift: z.enum(["A", "B", "C"]),
  machineCode: z.string().trim().min(1).max(32).transform((value) => value.toUpperCase()),
  gradeCode: z.string().trim().min(1).max(32).transform((value) => value.toUpperCase()),
  inputKg: z.coerce.number().finite().positive().max(1_000_000),
  outputKg: z.coerce.number().finite().positive().max(1_000_000),
  bagCount: z.coerce.number().int().nonnegative().max(1_000_000),
  bagWeightKg: z.coerce.number().finite().positive().max(1_000).default(25),
  supervisor: z.string().trim().min(2).max(120),
  notes: z.string().trim().max(1_000).optional(),
});

function matchesSecret(provided: string | null, configured: string | undefined) {
  if (!provided || !configured) return false;
  const providedBuffer = Buffer.from(provided);
  const configuredBuffer = Buffer.from(configured);
  return providedBuffer.length === configuredBuffer.length
    && timingSafeEqual(providedBuffer, configuredBuffer);
}

function bearerToken(request: Request) {
  const authorization = request.headers.get("authorization");
  if (!authorization?.toLowerCase().startsWith("bearer ")) return null;
  return authorization.slice(7).trim();
}

export async function POST(request: Request) {
  const configuredKey = process.env.INGEST_API_KEY || process.env.SENSOR_INGEST_KEY;
  const keyAllowed = matchesSecret(bearerToken(request), configuredKey)
    || matchesSecret(request.headers.get("x-ingest-key"), configuredKey);
  const user = keyAllowed ? null : await getCurrentUser();
  const sessionAllowed = Boolean(user && ["ADMIN", "PRODUCTION"].includes(user.role));
  if (!keyAllowed && !sessionAllowed) {
    return NextResponse.json(
      { error: "Unauthorized ingestion source" },
      {
        status: 401,
        headers: { "WWW-Authenticate": 'Bearer realm="production-ingest"' },
      },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON" }, { status: 400 });
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return NextResponse.json(
      {
        error: issue?.message || "Invalid ingestion payload",
        field: issue?.path.join(".") || undefined,
      },
      { status: 400 },
    );
  }
  if (parsed.data.outputKg > parsed.data.inputKg) {
    return NextResponse.json({ error: "outputKg cannot exceed inputKg", field: "outputKg" }, { status: 400 });
  }
  const capturedAt = new Date(parsed.data.timestamp);
  if (capturedAt.getTime() > Date.now() + 5 * 60 * 1000) {
    return NextResponse.json(
      { error: "timestamp cannot be more than five minutes in the future", field: "timestamp" },
      { status: 400 },
    );
  }

  const [machine, grade] = await Promise.all([
    prisma.machine.findUnique({ where: { code: parsed.data.machineCode } }),
    prisma.grade.findUnique({ where: { code: parsed.data.gradeCode } }),
  ]);
  if (!machine) {
    return NextResponse.json(
      { error: `Machine code ${parsed.data.machineCode} was not found`, field: "machineCode" },
      { status: 404 },
    );
  }
  if (!grade) {
    return NextResponse.json(
      { error: `Grade code ${parsed.data.gradeCode} was not found`, field: "gradeCode" },
      { status: 404 },
    );
  }

  try {
    const result = await recordProductionEntry({
      // Preserve the production calendar date carried by the device's ISO timestamp.
      date: parsed.data.timestamp.slice(0, 10),
      shift: parsed.data.shift,
      machineId: machine.id,
      gradeId: grade.id,
      inputKg: parsed.data.inputKg,
      outputKg: parsed.data.outputKg,
      bagCount: parsed.data.bagCount,
      bagWeightKg: parsed.data.bagWeightKg,
      supervisor: parsed.data.supervisor,
      notes: parsed.data.notes,
      source: parsed.data.source,
      externalRef: parsed.data.externalRef,
    });
    if (!result.duplicate) {
      await audit({
        userId: user?.id,
        action: `INGEST_${parsed.data.source}`,
        entityType: "ProductionEntry",
        entityId: result.entry.id,
        summary: `Automatically captured ${parsed.data.outputKg} kg from ${parsed.data.machineCode}`,
        metadata: {
          externalRef: parsed.data.externalRef,
          capturedAt: capturedAt.toISOString(),
          authenticatedBy: keyAllowed ? "API_KEY" : "SESSION",
        },
      });
    }
    return NextResponse.json(
      {
        ...result.entry,
        duplicate: result.duplicate,
        capturedAt: capturedAt.toISOString(),
      },
      {
        status: result.duplicate ? 200 : 201,
        headers: {
          "Cache-Control": "no-store",
          "X-Idempotency-Key": parsed.data.externalRef,
        },
      },
    );
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Automated ingestion failed" }, { status: 409 });
  }
}
