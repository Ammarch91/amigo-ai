import { z } from "zod";
import { fail, handleError, ok, requireCustomerSession } from "@/lib/api";
import { audit } from "@/lib/audit";
import { getAgentTemplate } from "@/lib/agent-templates";
import { applyAgentTemplateToProject } from "@/lib/agent-template-apply";
import { serializeAgent } from "@/lib/agents";
import { getAgentByProject } from "@/lib/agents";

const schema = z.object({
  templateId: z.string().trim().min(1),
  projectId: z.coerce.number().int().positive(),
});

export async function POST(req: Request) {
  const auth = await requireCustomerSession();
  if ("error" in auth) return auth.error;
  try {
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) return fail("Choose a template and a project.", 422);

    const template = getAgentTemplate(parsed.data.templateId);
    if (!template) return fail("That template no longer exists.", 404);

    const result = await applyAgentTemplateToProject(
      parsed.data.projectId,
      auth.session.user.id,
      parsed.data.templateId,
    );
    if (!result.ok) {
      if (result.code === "plan_required") return fail(result.message, 402);
      if (result.code === "project_not_found") return fail(result.message, 404);
      return fail(result.message, 422);
    }

    const saved = await getAgentByProject(result.projectId);
    await audit({
      actorId: auth.session.user.id,
      actorRole: "customer",
      action: "agent.template.apply",
      entityType: "agent",
      entityId: result.agentId,
      metadata: { projectId: result.projectId, templateId: template.id },
    });

    return ok({ agent: saved ? serializeAgent(saved) : null, projectId: result.projectId });
  } catch (err) {
    return handleError(err);
  }
}
