import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { deliverOutboundEmail } from "@/lib/email";

const allowedRoles = ["ADMIN", "PROCUREMENT", "MANAGEMENT"];
const retrySchema = z.object({ emailId: z.string().min(1) });

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!allowedRoles.includes(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const emails = await prisma.outboundEmail.findMany({
    orderBy: { createdAt: "desc" },
    take: 250,
  });
  return NextResponse.json({
    emails,
    configured: Boolean(process.env.EMAIL_WEBHOOK_URL),
  });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!allowedRoles.includes(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const parsed = retrySchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Email is required." }, { status: 400 });
  }

  try {
    const email = await deliverOutboundEmail(parsed.data.emailId);
    await audit({
      userId: user.id,
      action: "RETRY_OUTBOUND_EMAIL",
      entityType: "OutboundEmail",
      entityId: email.id,
      summary: `Retried outbound email: ${email.subject} (${email.status})`,
    });
    return NextResponse.json(email, { status: email.status === "SENT" ? 200 : 502 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Email retry failed" },
      { status: 409 },
    );
  }
}
