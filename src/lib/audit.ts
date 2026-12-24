import { db } from "./db";
import { auditLogs } from "./schema";

export async function audit(input: {
  actorId?: string | null;
  actorRole?: string;
  action: string;
  entityType: string;
  entityId?: string | number | null;
  metadata?: Record<string, unknown>;
  ip?: string | null;
}) {
  await db.insert(auditLogs).values({
    actorId: input.actorId ?? null,
    actorRole: input.actorRole ?? "system",
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId != null ? String(input.entityId) : null,
    metadata: input.metadata ?? {},
    ip: input.ip ?? null,
  });
}
