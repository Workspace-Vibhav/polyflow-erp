import { prisma } from "@/lib/db";

export async function audit(input: {
  userId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  summary: string;
  metadata?: unknown;
}) {
  return prisma.auditLog.create({
    data: {
      userId: input.userId || undefined,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId || undefined,
      summary: input.summary,
      metadata: input.metadata === undefined ? undefined : JSON.stringify(input.metadata),
    },
  });
}
