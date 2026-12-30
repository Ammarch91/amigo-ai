import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import { db } from "./db";
import { projectWebhooks, projects, webhookDeliveries } from "./schema";
import { getProjectOwnerPlan, hasPlanFeature } from "./plans";

export type ProjectWebhookRow = typeof projectWebhooks.$inferSelect;
export type WebhookDeliveryRow = typeof webhookDeliveries.$inferSelect;

export async function getOwnedProject(projectId: number, userId: string) {
  const rows = await db
    .select({ id: projects.id, title: projects.title })
    .from(projects)
    .where(and(eq(projects.id, projectId), eq(projects.customerId, userId)))
    .limit(1);
  return rows[0] ?? null;
}

export async function getOwnedWebhook(
  webhookId: number,
  projectId: number,
  userId: string,
) {
  const rows = await db
    .select({ webhook: projectWebhooks })
    .from(projectWebhooks)
    .innerJoin(projects, eq(projectWebhooks.projectId, projects.id))
    .where(
      and(
        eq(projectWebhooks.id, webhookId),
        eq(projectWebhooks.projectId, projectId),
        eq(projects.customerId, userId),
      ),
    )
    .limit(1);
  return rows[0]?.webhook ?? null;
}

export function generateWebhookSecret() {
  return `whsec_${randomBytes(24).toString("hex")}`;
}

export function webhookSecretPreview(secret: string) {
  return `${secret.slice(0, 10)}…${secret.slice(-4)}`;
}

export function serializeWebhook(row: ProjectWebhookRow) {
  return {
    id: row.id,
    url: row.url,
    description: row.description,
    isActive: row.isActive,
    secretPreview: webhookSecretPreview(row.secret),
    lastDeliveryAt: row.lastDeliveryAt,
    lastDeliveryStatus: row.lastDeliveryStatus,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function isPrivateHostname(hostname: string) {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    host === "localhost" ||
    host === "::1" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    return true;
  }
  if (/^127\./.test(host) || /^10\./.test(host) || /^192\.168\./.test(host)) return true;
  if (/^169\.254\./.test(host)) return true;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(host)) return true;
  if (/^0\./.test(host)) return true;
  return false;
}

export function validateWebhookUrl(
  raw: string,
): { ok: true; url: string } | { ok: false; error: string } {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return { ok: false, error: "Enter a valid URL, including https://." };
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return { ok: false, error: "Webhook URLs must start with https:// or http://." };
  }
  if (process.env.NODE_ENV === "production" && parsed.protocol !== "https:") {
    return { ok: false, error: "Use an https:// URL in production." };
  }
  if (isPrivateHostname(parsed.hostname)) {
    const localDev =
      process.env.NODE_ENV !== "production" &&
      (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1");
    if (!localDev) return { ok: false, error: "That host is not allowed." };
  }
  return { ok: true, url: parsed.toString() };
}

export function signWebhookPayload(secret: string, body: string) {
  return `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`;
}

export type DeliveryResult = {
  status: "success" | "failed";
  responseStatus: number | null;
  error: string;
  durationMs: number;
};

export async function deliverWebhook(
  webhook: Pick<ProjectWebhookRow, "id" | "url" | "secret">,
  event: string,
  payload: Record<string, unknown>,
): Promise<DeliveryResult> {
  const startedAt = Date.now();
  const body = JSON.stringify(payload);
  const deliveryId = randomUUID();
  let status: DeliveryResult["status"] = "failed";
  let responseStatus: number | null = null;
  let error = "";

  try {
    const res = await fetch(webhook.url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "user-agent": "Amigo-Webhook/1.0",
        "x-amigo-event": event,
        "x-amigo-delivery": deliveryId,
        "x-amigo-signature": signWebhookPayload(webhook.secret, body),
        // Legacy headers kept so existing customer receivers keep verifying.
        "x-botflow-event": event,
        "x-botflow-delivery": deliveryId,
        "x-botflow-signature": signWebhookPayload(webhook.secret, body),
      },
      body,
      redirect: "manual",
      signal: AbortSignal.timeout(7000),
    });
    responseStatus = res.status;
    if (res.ok) {
      status = "success";
    } else {
      const text = await res.text().catch(() => "");
      error = `HTTP ${res.status}${text ? `: ${text.slice(0, 200)}` : ""}`;
    }
  } catch (err) {
    error = err instanceof Error ? err.message : "Request failed.";
  }

  const durationMs = Date.now() - startedAt;

  try {
    await db.insert(webhookDeliveries).values({
      webhookId: webhook.id,
      event,
      payload,
      status,
      responseStatus,
      error,
      durationMs,
    });
    await db
      .update(projectWebhooks)
      .set({ lastDeliveryAt: new Date(), lastDeliveryStatus: status, updatedAt: new Date() })
      .where(eq(projectWebhooks.id, webhook.id));
  } catch (err) {
    console.error("[webhooks] could not record delivery", err);
  }

  return { status, responseStatus, error, durationMs };
}

export async function dispatchProjectWebhooks(input: {
  projectId: number;
  event: string;
  payload: Record<string, unknown>;
}) {
  const plan = await getProjectOwnerPlan(input.projectId);
  if (!plan || !hasPlanFeature(plan, "webhooks")) return;

  const hooks = await db
    .select()
    .from(projectWebhooks)
    .where(
      and(
        eq(projectWebhooks.projectId, input.projectId),
        eq(projectWebhooks.isActive, true),
      ),
    );
  if (hooks.length === 0) return;
  await Promise.allSettled(
    hooks.map((hook) => deliverWebhook(hook, input.event, input.payload)),
  );
}

export async function listRecentDeliveries(webhookId: number, limit = 5) {
  return db
    .select()
    .from(webhookDeliveries)
    .where(eq(webhookDeliveries.webhookId, webhookId))
    .orderBy(desc(webhookDeliveries.createdAt))
    .limit(limit);
}
