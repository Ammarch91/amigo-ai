import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { notifications, projects } from "@/lib/schema";
import { fail, handleError, ok, requireCustomerSession } from "@/lib/api";
import { audit } from "@/lib/audit";
import {
  agentInputSchema,
  getAgentByProject,
  saveAgentForProject,
  serializeAgent,
} from "@/lib/agents";
import { checkAssistantPublish } from "@/lib/plans";

async function projectIdFrom(context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const projectId = z.coerce.number().int().positive().safeParse(id);
  return projectId.success ? projectId.data : null;
}

async function ownedProject(projectId: number, userId: string) {
  const rows = await db
    .select({ id: projects.id, title: projects.title })
    .from(projects)
    .where(and(eq(projects.id, projectId), eq(projects.customerId, userId)))
    .limit(1);
  return rows[0] ?? null;
}

export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireCustomerSession();
  if ("error" in auth) return auth.error;
  try {
    const projectId = await projectIdFrom(context);
    if (!projectId) return fail("Invalid project.", 400);
    const project = await ownedProject(projectId, auth.session.user.id);
    if (!project) return fail("Project not found.", 404);
    const agent = await getAgentByProject(projectId);
    return ok(agent ? serializeAgent(agent) : null);
  } catch (err) {
    return handleError(err);
  }
}

export async function PUT(req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireCustomerSession();
  if ("error" in auth) return auth.error;
  try {
    const projectId = await projectIdFrom(context);
    if (!projectId) return fail("Invalid project.", 400);
    const project = await ownedProject(projectId, auth.session.user.id);
    if (!project) return fail("Project not found.", 404);

    const parsed = agentInputSchema.safeParse(await req.json());
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Please check the agent and try again.", 422);

    if (parsed.data.status === "ready") {
      const publish = await checkAssistantPublish(auth.session.user.id, projectId);
      if (!publish.ok) return fail(publish.message, 402);
    }

    const saved = await saveAgentForProject(projectId, parsed.data);
    await audit({
      actorId: auth.session.user.id,
      actorRole: "customer",
      action: "agent.save",
      entityType: "agent",
      entityId: saved.id,
      metadata: { projectId },
    });
    await db.insert(notifications).values({
      audience: "admin",
      type: "agent_updated",
      title: `Assistant updated: ${project.title}`,
      body: `${auth.session.user.email} updated the assistant configuration.`,
      link: `/admin/projects/${projectId}`,
    });
    return ok(serializeAgent(saved));
  } catch (err) {
    return handleError(err);
  }
}
