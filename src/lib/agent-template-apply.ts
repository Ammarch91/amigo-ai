import { getAgentTemplate, type AgentTemplate } from "./agent-templates";
import { emptyAgentData, type AgentInput } from "./agent-types";
import {
  agentInputSchema,
  getAgentByProject,
  saveAgentForProject,
} from "./agents";
import { getOwnedProject } from "./webhooks";
import { checkAssistantPublish } from "./plans";

export type ApplyTemplateResult =
  | { ok: true; projectId: number; agentId: number }
  | { ok: false; code: "template_not_found" | "project_not_found" | "plan_required" | "invalid"; message: string };

function toAgentInput(existing: Awaited<ReturnType<typeof getAgentByProject>>): AgentInput {
  if (!existing) return emptyAgentData();
  return {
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
  };
}

export function mergeTemplateIntoAgent(base: AgentInput, template: AgentTemplate): AgentInput {
  const config = template.config;
  return {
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
  };
}

/**
 * Apply an agent template to a project the user owns.
 * Shared by the dashboard marketplace API and the public "start with this
 * assistant" flow so both behave identically.
 */
export async function applyAgentTemplateToProject(
  projectId: number,
  userId: string,
  templateId: string,
): Promise<ApplyTemplateResult> {
  const template = getAgentTemplate(templateId);
  if (!template) {
    return { ok: false, code: "template_not_found", message: "That template no longer exists." };
  }

  const project = await getOwnedProject(projectId, userId);
  if (!project) {
    return { ok: false, code: "project_not_found", message: "Project not found." };
  }

  const existing = await getAgentByProject(project.id);
  const merged = agentInputSchema.safeParse(mergeTemplateIntoAgent(toAgentInput(existing), template));
  if (!merged.success) {
    return {
      ok: false,
      code: "invalid",
      message: merged.error.issues[0]?.message ?? "That template could not be applied.",
    };
  }

  if (merged.data.status === "ready") {
    const publish = await checkAssistantPublish(userId, project.id);
    if (!publish.ok) {
      return { ok: false, code: "plan_required", message: publish.message };
    }
  }

  const saved = await saveAgentForProject(project.id, merged.data);
  return { ok: true, projectId: project.id, agentId: saved.id };
}
