import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { generateProductionPlan } from "@/lib/production-planner";

const requestSchema = z.object({ salesPlanId: z.string().min(1) });

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!["ADMIN", "PLANNING", "PRODUCTION", "MANAGEMENT"].includes(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = requestSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Select a valid frozen sales plan." }, { status: 400 });

  try {
    const plan = await generateProductionPlan(parsed.data.salesPlanId);
    await audit({
      userId: user.id,
      action: "GENERATE",
      entityType: "ProductionPlan",
      entityId: plan.id,
      summary: `Generated ${plan.name} with ${plan.lines.length} allocations`,
    });
    return NextResponse.json(plan, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to generate the production plan." },
      { status: 409 },
    );
  }
}
