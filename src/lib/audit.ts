import { and, desc, eq, ilike, sql } from "drizzle-orm";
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

export type AuditLogRow = {
  id: number;
  actorId: string | null;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: Record<string, unknown>;
  ip: string | null;
  createdAt: string;
};

/**
 * Newest audit entries, optionally narrowed by action or entity. `action`
 * matches as a case-insensitive prefix so `billing` returns `billing.*`.
 */
export async function listAuditLogs(options: {
  action?: string;
  entityType?: string;
  limit?: number;
} = {}): Promise<AuditLogRow[]> {
  const conditions = [];
  if (options.action?.trim()) {
    conditions.push(ilike(auditLogs.action, `${options.action.trim()}%`));
  }
  if (options.entityType?.trim()) {
    conditions.push(eq(auditLogs.entityType, options.entityType.trim()));
  }

  const rows = await db
    .select({
      id: auditLogs.id,
      actorId: auditLogs.actorId,
      actorRole: auditLogs.actorRole,
      action: auditLogs.action,
      entityType: auditLogs.entityType,
      entityId: auditLogs.entityId,
      metadata: auditLogs.metadata,
      ip: auditLogs.ip,
      createdAt: auditLogs.createdAt,
    })
    .from(auditLogs)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(auditLogs.createdAt), desc(auditLogs.id))
    .limit(Math.min(options.limit ?? 100, 500));

  return rows.map((row) => ({
    ...row,
    metadata: row.metadata ?? {},
    createdAt: row.createdAt.toISOString(),
  }));
}

export async function distinctAuditEntityTypes(): Promise<string[]> {
  const rows = await db
    .select({ entityType: auditLogs.entityType })
    .from(auditLogs)
    .groupBy(auditLogs.entityType)
    .orderBy(sql`${auditLogs.entityType} asc`);
  return rows.map((row) => row.entityType);
}

