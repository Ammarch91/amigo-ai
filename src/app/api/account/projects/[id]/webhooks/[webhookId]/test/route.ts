import { z } from "zod";
import { fail, guardRateLimit, handleError, ok, requireCustomerSession } from "@/lib/api";
import { getOwnedWebhook, deliverWebhook } from "@/lib/webhooks";
import { getUserPlan, hasPlanFeature } from "@/lib/plans";

async function idsFrom(context: { params: Promise<{ id: string; webhookId: string }> }) {
  const { id, webhookId } = await context.params;
  const projectId = z.coerce.number().int().positive().safeParse(id);
  const hookId = z.coerce.number().int().positive().safeParse(webhookId);
  if (!projectId.success || !hookId.success) return null;
  return { projectId: projectId.data, webhookId: hookId.data };
}

export async function POST(req: Request, context: { params: Promise<{ id: string; webhookId: string }> }) {
  const auth = await requireCustomerSession();
  if ("error" in auth) return auth.error;
  try {
    const ids = await idsFrom(context);
    if (!ids) return fail("Invalid webhook.", 400);

    const limited = await guardRateLimit(req, `webhook-test:${ids.webhookId}`, 10, 60_000);
    if (limited) return limited;

    const webhook = await getOwnedWebhook(ids.webhookId, ids.projectId, auth.session.user.id);
    if (!webhook) return fail("Webhook not found.", 404);

    const plan = await getUserPlan(auth.session.user.id);
    if (!hasPlanFeature(plan, "webhooks")) {
      return fail("Webhooks are available on Growth and Scale plans. Upgrade to send test deliveries.", 402);
    }

    const result = await deliverWebhook(webhook, "webhook.test", {
      event: "webhook.test",
      projectId: ids.projectId,
      createdAt: new Date().toISOString(),
      message: "This is a test delivery from Amigo AI.",
    });

    return ok(result);
  } catch (err) {
    return handleError(err);
  }
}
