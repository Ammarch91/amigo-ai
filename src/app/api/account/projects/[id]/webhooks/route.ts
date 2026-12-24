import { z } from "zod";
import { asc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { projectWebhooks } from "@/lib/schema";
import { fail, handleError, ok, requireCustomerSession } from "@/lib/api";
import { audit } from "@/lib/audit";
import {
  MAX_WEBHOOKS_PER_PROJECT,
  generateWebhookSecret,
  getOwnedProject,
  listRecentDeliveries,
  serializeWebhook,
  validateWebhookUrl,
} from "@/lib/webhooks";

const createSchema = z.object({
  url: z.string().trim().min(1, "Enter a webhook URL.").max(2048),
  description: z.string().trim().max(120).default(""),
});

async function projectIdFrom(context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const parsed = z.coerce.number().int().positive().safeParse(id);
  return parsed.success ? parsed.data : null;
}

export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireCustomerSession();
  if ("error" in auth) return auth.error;
  try {
    const projectId = await projectIdFrom(context);
    if (!projectId) return fail("Invalid project.", 400);
    const project = await getOwnedProject(projectId, auth.session.user.id);
    if (!project) return fail("Project not found.", 404);

    const rows = await db
      .select()
      .from(projectWebhooks)
      .where(eq(projectWebhooks.projectId, projectId))
      .orderBy(asc(projectWebhooks.createdAt));

    const webhooks = await Promise.all(
      rows.map(async (row) => ({
        ...serializeWebhook(row),
        deliveries: await listRecentDeliveries(row.id, 5),
      })),
    );

    return ok({ webhooks, max: MAX_WEBHOOKS_PER_PROJECT });
  } catch (err) {
    return handleError(err);
  }
}

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireCustomerSession();
  if ("error" in auth) return auth.error;
  try {
    const projectId = await projectIdFrom(context);
    if (!projectId) return fail("Invalid project.", 400);
    const project = await getOwnedProject(projectId, auth.session.user.id);
    if (!project) return fail("Project not found.", 404);

    const parsed = createSchema.safeParse(await req.json());
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Check the webhook details.", 422);
    }
    const validated = validateWebhookUrl(parsed.data.url);
    if (!validated.ok) return fail(validated.error, 422);

    const existing = await db
      .select({ id: projectWebhooks.id })
      .from(projectWebhooks)
      .where(eq(projectWebhooks.projectId, projectId));
    if (existing.length >= MAX_WEBHOOKS_PER_PROJECT) {
      return fail(`You can add up to ${MAX_WEBHOOKS_PER_PROJECT} webhooks per project.`, 409);
    }

    const secret = generateWebhookSecret();
    const [created] = await db
      .insert(projectWebhooks)
      .values({
        projectId,
        url: validated.url,
        description: parsed.data.description,
        secret,
      })
      .returning();
    if (!created) return fail("Could not save the webhook.", 500);

    await audit({
      actorId: auth.session.user.id,
      actorRole: "customer",
      action: "webhook.create",
      entityType: "webhook",
      entityId: created.id,
      metadata: { projectId, url: validated.url },
    });

    return ok({ webhook: serializeWebhook(created), secret }, { status: 201 });
  } catch (err) {
    return handleError(err);
  }
}
