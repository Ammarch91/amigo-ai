import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { projects } from "@/lib/schema";
import { fail, handleError, logAdminAction, ok, requireAdminSession } from "@/lib/api";
import {
  agentInputSchema,
  getAgentByProject,
  saveAgentForProject,
  serializeAgent,
} from "@/lib/agents";

async function projectIdFrom(context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const projectId = z.coerce.number().int().positive().safeParse(id);
  return projectId.success ? projectId.data : null;
}

export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAdminSession();
  if ("error" in auth) return auth.error;
  try {
    const projectId = await projectIdFrom(context);
    if (!projectId) return fail("Invalid project.", 400);
    const project = await db.select({ id: projects.id }).from(projects).where(eq(projects.id, projectId)).limit(1);
    if (!project[0]) return fail("Project not found.", 404);
    const agent = await getAgentByProject(projectId);
    return ok(agent ? serializeAgent(agent) : null);
  } catch (err) {
    return handleError(err);
  }
}

export async function PUT(req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAdminSession();
  if ("error" in auth) return auth.error;
  try {
    const projectId = await projectIdFrom(context);
    if (!projectId) return fail("Invalid project.", 400);
    const project = await db.select({ id: projects.id }).from(projects).where(eq(projects.id, projectId)).limit(1);
    if (!project[0]) return fail("Project not found.", 404);

    const parsed = agentInputSchema.safeParse(await req.json());
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Please check the agent and try again.", 422);

    const saved = await saveAgentForProject(projectId, parsed.data);
    await logAdminAction(auth.session.user.id, "agent.save", "agent", saved.id, { projectId });
    return ok(serializeAgent(saved));
  } catch (err) {
    return handleError(err);
  }
}
