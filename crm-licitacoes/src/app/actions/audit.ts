"use server";

import { prisma } from "@/lib/prisma";
import { requireUser, assertCanAccessState, SAFE_USER_SELECT } from "@/lib/rbac";

export async function listAuditLogs(dealId: string) {
  const user = await requireUser();
  const deal = await prisma.deal.findUniqueOrThrow({ where: { id: dealId } });
  assertCanAccessState(user, deal.state);

  return prisma.auditLog.findMany({
    where: { dealId },
    include: { user: { select: SAFE_USER_SELECT } },
    orderBy: { createdAt: "desc" },
  });
}
