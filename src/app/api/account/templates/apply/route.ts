import { z } from "zod";
import { fail, handleError, ok, requireCustomerSession } from "@/lib/api";
import { audit } from "@/lib/audit";
import { getAgentTemplate } from "@/lib/agent-templates";
import { emptyAgentData, type AgentInput } from "@/lib/agent-types";
import {
  agentInputSchema,
  getAgentByProject,
  saveAgentForProject,
  serializeAgent,
} from "@/lib/agents";
import { getOwnedProject } from "@/lib/webhooks";
import { checkAssistantPublish } from "@/lib/plans";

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

    const project = await getOwnedProject(parsed.data.projectId, auth.session.user.id);
    if (!project) return fail("Project not found.", 404);

    const existing = await getAgentByProject(project.id);
    const base: AgentInput = existing
      ? {
          name: existing.name,
          businessName: existing.businessName,
          industry: existing.industry,
          goal: existing.goal,
          tone: existing.tone,
          language: existing.language,
          greeting: existing.greeting,
          websiteUrl: existing.websiteUrl,
          websiteContent: existing.websiteContent,
          knowledgeBase: existing.knowledgeBase,
          products: existing.products ?? [],
          faqs: existing.faqs ?? [],
          conversationQuestions: existing.conversationQuestions ?? [],
          status: existing.status,
        }
      : emptyAgentData();

    const config = template.config;
    const merged = agentInputSchema.safeParse({
      ...base,
      name: config.name || base.name || template.name,
      goal: config.goal ?? base.goal,
      tone: config.tone ?? base.tone,
      language: config.language ?? base.language,
      greeting: config.greeting ?? base.greeting,
      knowledgeBase: config.knowledgeBase ?? base.knowledgeBase,
      products: config.products ?? base.products,
      faqs: config.faqs ?? base.faqs,
      conversationQuestions: config.conversationQuestions ?? base.conversationQuestions,
    });
    if (!merged.success) {
      return fail(merged.error.issues[0]?.message ?? "That template could not be applied.", 422);
    }

    if (merged.data.status === "ready") {
      const publish = await checkAssistantPublish(auth.session.user.id, project.id);
      if (!publish.ok) return fail(publish.message, 402);
    }

    const saved = await saveAgentForProject(project.id, merged.data);
    await audit({
      actorId: auth.session.user.id,
      actorRole: "customer",
      action: "agent.template.apply",
      entityType: "agent",
      entityId: saved.id,
      metadata: { projectId: project.id, templateId: template.id },
    });

    return ok({ agent: serializeAgent(saved), projectId: project.id });
  } catch (err) {
    return handleError(err);
  }
}
