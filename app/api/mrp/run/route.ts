import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { runMrp } from "@/lib/mrp";
import { audit } from "@/lib/audit";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!["ADMIN", "PLANNING", "PROCUREMENT", "MANAGEMENT"].includes(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const parsed = z.object({ salesPlanId: z.string().min(1) }).safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Select a valid frozen sales plan." }, { status: 400 });
  try {
    const run = await runMrp(parsed.data.salesPlanId);
    await audit({ userId: user.id, action: "RUN_MRP", entityType: "MrpRun", entityId: run.id, summary: `Calculated ${run.lines.length} material requirements` });
    return NextResponse.json(run, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "MRP calculation failed" }, { status: 409 });
  }
}
