import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { audit } from "@/lib/audit";

const schema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("set"),
    salesPlanId: z.string(),
    originalMaterialId: z.string(),
    alternativeMaterialId: z.string(),
    allocationPct: z.coerce.number().gt(0).lte(100),
  }),
  z.object({
    action: z.literal("remove"),
    salesPlanId: z.string(),
    originalMaterialId: z.string(),
  }),
]);

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!["ADMIN", "PLANNING", "MANAGEMENT"].includes(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid material substitution request" }, { status: 400 });

  if (parsed.data.action === "remove") {
    await prisma.materialSubstitution.deleteMany({
      where: {
        salesPlanId: parsed.data.salesPlanId,
        originalMaterialId: parsed.data.originalMaterialId,
      },
    });
    await audit({
      userId: user.id,
      action: "REMOVE_SUBSTITUTION",
      entityType: "SalesPlan",
      entityId: parsed.data.salesPlanId,
      summary: "Removed material substitution",
    });
    return NextResponse.json({ ok: true });
  }

  const [original, alternative] = await Promise.all([
    prisma.material.findUnique({ where: { id: parsed.data.originalMaterialId } }),
    prisma.material.findUnique({ where: { id: parsed.data.alternativeMaterialId } }),
  ]);
  if (!original || !alternative || !original.substitutionGroup || original.substitutionGroup !== alternative.substitutionGroup) {
    return NextResponse.json({ error: "Materials are not in the same approved substitution group" }, { status: 409 });
  }

  const substitution = await prisma.materialSubstitution.upsert({
    where: {
      salesPlanId_originalMaterialId: {
        salesPlanId: parsed.data.salesPlanId,
        originalMaterialId: parsed.data.originalMaterialId,
      },
    },
    update: {
      alternativeMaterialId: parsed.data.alternativeMaterialId,
      allocationPct: parsed.data.allocationPct,
      createdById: user.id,
    },
    create: {
      salesPlanId: parsed.data.salesPlanId,
      originalMaterialId: parsed.data.originalMaterialId,
      alternativeMaterialId: parsed.data.alternativeMaterialId,
      allocationPct: parsed.data.allocationPct,
      createdById: user.id,
    },
    include: { originalMaterial: true, alternativeMaterial: true },
  });
  await audit({
    userId: user.id,
    action: "SET_SUBSTITUTION",
    entityType: "SalesPlan",
    entityId: parsed.data.salesPlanId,
    summary: `${parsed.data.allocationPct}% ${original.code} replaced with ${alternative.code}`,
  });
  return NextResponse.json(substitution);
}
