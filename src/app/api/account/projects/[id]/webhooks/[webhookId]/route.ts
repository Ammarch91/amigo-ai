import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { projectWebhooks } from "@/lib/schema";
import { fail, handleError, ok, requireCustomerSession } from "@/lib/api";
import { audit } from "@/lib/audit";
import {
  generateWebhookSecret,
  getOwnedWebhook,
  serializeWebhook,
  validateWebhookUrl,
} from "@/lib/webhooks";
import { getUserPlan, hasPlanFeature } from "@/lib/plans";

const patchSchema = z.object({
  url: z.string().trim().min(1).max(2048).optional(),
  description: z.string().trim().max(120).optional(),
  isActive: z.boolean().optional(),
  rotateSecret: z.boolean().optional(),
});

async function idsFrom(context: { params: Promise<{ id: string; webhookId: string }> }) {
  const { id, webhookId } = await context.params;
  const projectId = z.coerce.number().int().positive().safeParse(id);
  const hookId = z.coerce.number().int().positive().safeParse(webhookId);
  if (!projectId.success || !hookId.success) return null;
  return { projectId: projectId.data, webhookId: hookId.data };
}

export async function PATCH(req: Request, context: { params: Promise<{ id: string; webhookId: string }> }) {
  const auth = await requireCustomerSession();
  if ("error" in auth) return auth.error;
  try {
    const ids = await idsFrom(context);
    if (!ids) return fail("Invalid webhook.", 400);
    const webhook = await getOwnedWebhook(ids.webhookId, ids.projectId, auth.session.user.id);
    if (!webhook) return fail("Webhook not found.", 404);

    const parsed = patchSchema.safeParse(await req.json());
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Check the webhook details.", 422);
    }
    const input = parsed.data;

    if (input.isActive === true) {
      const plan = await getUserPlan(auth.session.user.id);
      if (!hasPlanFeature(plan, "webhooks")) {
        return fail("Webhooks are available on Growth and Scale plans. Upgrade to activate them.", 402);
      }
    }

    const updates: Partial<typeof projectWebhooks.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (input.url !== undefined) {
      const validated = validateWebhookUrl(input.url);
      if (!validated.ok) return fail(validated.error, 422);
      updates.url = validated.url;
    }
    if (input.description !== undefined) updates.description = input.description;
    if (input.isActive !== undefined) updates.isActive = input.isActive;

    let newSecret: string | undefined;
    if (input.rotateSecret) {
      newSecret = generateWebhookSecret();
      updates.secret = newSecret;
    }

    if (Object.keys(updates).length === 1) return fail("Nothing to update.", 400);

    const [updated] = await db
      .update(projectWebhooks)
      .set(updates)
      .where(eq(projectWebhooks.id, webhook.id))
      .returning();
    if (!updated) return fail("Could not update the webhook.", 500);

    await audit({
      actorId: auth.session.user.id,
      actorRole: "customer",
      action: input.rotateSecret ? "webhook.rotate_secret" : "webhook.update",
      entityType: "webhook",
      entityId: webhook.id,
      metadata: { projectId: ids.projectId },
    });

    return ok({ webhook: serializeWebhook(updated), secret: newSecret });
  } catch (err) {
    return handleError(err);
  }
}

export async function DELETE(_req: Request, context: { params: Promise<{ id: string; webhookId: string }> }) {
  const auth = await requireCustomerSession();
  if ("error" in auth) return auth.error;
  try {
    const ids = await idsFrom(context);
    if (!ids) return fail("Invalid webhook.", 400);
    const webhook = await getOwnedWebhook(ids.webhookId, ids.projectId, auth.session.user.id);
    if (!webhook) return fail("Webhook not found.", 404);

    await db.delete(projectWebhooks).where(eq(projectWebhooks.id, webhook.id));
    await audit({
      actorId: auth.session.user.id,
      actorRole: "customer",
      action: "webhook.delete",
      entityType: "webhook",
      entityId: webhook.id,
      metadata: { projectId: ids.projectId },
    });

    return ok({ deleted: true });
  } catch (err) {
    return handleError(err);
  }
}
