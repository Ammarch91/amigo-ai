import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { agents, projects } from "@/lib/schema";
import { fail, guardRateLimit, handleError, ok, requireCustomerSession } from "@/lib/api";
import { audit } from "@/lib/audit";
import { parseDomainList, WIDGET_DOMAIN_LIMIT } from "@/lib/widget";
import { getBrandingForProject } from "@/lib/workspace";

const patchSchema = z.object({
  enabled: z.boolean().optional(),
  domains: z.string().max(2000).optional(),
});

async function projectIdFrom(context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const parsed = z.coerce.number().int().positive().safeParse(id);
  return parsed.success ? parsed.data : null;
}

async function ownedProject(projectId: number, userId: string) {
  const rows = await db
    .select({ id: projects.id })
    .from(projects)
    .where(and(eq(projects.id, projectId), eq(projects.customerId, userId)))
    .limit(1);
  return rows[0] ?? null;
}

async function agentFor(projectId: number) {
  const rows = await db
    .select({
      id: agents.id,
      status: agents.status,
      widgetEnabled: agents.widgetEnabled,
      widgetDomains: agents.widgetDomains,
    })
    .from(agents)
    .where(eq(agents.projectId, projectId))
    .limit(1);
  return rows[0] ?? null;
}

type WidgetPosition = {
  side: "left" | "right";
  vertical: "top" | "bottom";
};

async function positionFor(projectId: number): Promise<WidgetPosition> {
  const branding = await getBrandingForProject(projectId);
  return {
    side: branding.chatDesign.launcherSide,
    vertical: branding.chatDesign.launcherVertical,
  };
}

function serialize(
  row: NonNullable<Awaited<ReturnType<typeof agentFor>>>,
  position: WidgetPosition,
) {
  return {
    enabled: row.widgetEnabled,
    published: row.status === "ready",
    domains: parseDomainList(row.widgetDomains),
    position,
  };
}

export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireCustomerSession();
  if ("error" in auth) return auth.error;
  try {
    const projectId = await projectIdFrom(context);
    if (!projectId) return fail("Invalid project.", 400);
    if (!(await ownedProject(projectId, auth.session.user.id))) {
      return fail("Project not found.", 404);
    }
    const agent = await agentFor(projectId);
    if (!agent) return fail("Configure this assistant before adding the widget.", 404);
    return ok(serialize(agent, await positionFor(projectId)));
  } catch (err) {
    return handleError(err);
  }
}

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireCustomerSession();
  if ("error" in auth) return auth.error;
  try {
    const projectId = await projectIdFrom(context);
    if (!projectId) return fail("Invalid project.", 400);
    const limited = await guardRateLimit(req, `widget-config:${auth.session.user.id}`, 30, 60_000);
    if (limited) return limited;
    if (!(await ownedProject(projectId, auth.session.user.id))) {
      return fail("Project not found.", 404);
    }

    const parsed = patchSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return fail("Send the widget settings to update.", 422);
    if (parsed.data.enabled === undefined && parsed.data.domains === undefined) {
      return fail("Nothing to update.", 422);
    }

    const agent = await agentFor(projectId);
    if (!agent) return fail("Configure this assistant before adding the widget.", 404);

    const domains = parsed.data.domains === undefined
      ? null
      : parseDomainList(parsed.data.domains);
    if (domains && domains.length > WIDGET_DOMAIN_LIMIT) {
      return fail(`You can allow up to ${WIDGET_DOMAIN_LIMIT} domains.`, 422);
    }

    const [updated] = await db
      .update(agents)
      .set({
        ...(parsed.data.enabled === undefined ? {} : { widgetEnabled: parsed.data.enabled }),
        ...(domains ? { widgetDomains: domains.join("\n") } : {}),
        updatedAt: new Date(),
      })
      .where(eq(agents.id, agent.id))
      .returning({
        id: agents.id,
        status: agents.status,
        widgetEnabled: agents.widgetEnabled,
        widgetDomains: agents.widgetDomains,
      });
    if (!updated) return fail("Could not save the widget settings.", 500);

    await audit({
      actorId: auth.session.user.id,
      actorRole: "customer",
      action: "agent.widget.update",
      entityType: "agent",
      entityId: updated.id,
      metadata: {
        enabled: updated.widgetEnabled,
        domains: parseDomainList(updated.widgetDomains),
      },
    });

    return ok(serialize(updated, await positionFor(projectId)));
  } catch (err) {
    return handleError(err);
  }
}
