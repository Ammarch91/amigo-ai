import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "./db";
import { agents } from "./schema/business";
import type { AgentData } from "./agent-types";

const productSchema = z.object({
  name: z.string().trim().min(1, "Product name is required.").max(120),
  description: z.string().trim().max(500).default(""),
  price: z.string().trim().max(60).default(""),
});

const faqSchema = z.object({
  question: z.string().trim().min(1, "Question is required.").max(300),
  answer: z.string().trim().min(1, "Answer is required.").max(2000),
});

export const agentInputSchema = z.object({
  name: z.string().trim().min(2, "Give your agent a name.").max(120),
  businessName: z.string().trim().max(160).default(""),
  industry: z.string().trim().max(120).default(""),
  goal: z.string().trim().max(2000).default(""),
  tone: z.enum(["friendly", "professional", "casual", "empathetic", "direct"]).default("friendly"),
  language: z.string().trim().min(2).max(60).default("English"),
  greeting: z.string().trim().max(1000).default(""),
  websiteUrl: z.string().trim().max(500).default(""),
  websiteContent: z.string().trim().max(30000).default(""),
  knowledgeBase: z.string().trim().max(30000).default(""),
  products: z.array(productSchema).max(20).default([]),
  faqs: z.array(faqSchema).max(30).default([]),
  conversationQuestions: z.array(z.string().trim().min(1).max(300)).max(20).default([]),
  status: z.enum(["draft", "testing", "ready"]).default("draft"),
});

export type AgentRow = typeof agents.$inferSelect;

export function serializeAgent(row: AgentRow): AgentData {
  return {
    id: row.id,
    projectId: row.projectId,
    name: row.name,
    businessName: row.businessName,
    industry: row.industry,
    goal: row.goal,
    tone: row.tone,
    language: row.language,
    greeting: row.greeting,
    websiteUrl: row.websiteUrl,
    websiteContent: row.websiteContent,
    knowledgeBase: row.knowledgeBase,
    products: row.products ?? [],
    faqs: row.faqs ?? [],
    conversationQuestions: row.conversationQuestions ?? [],
    status: row.status,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function getAgentByProject(projectId: number) {
  const rows = await db.select().from(agents).where(eq(agents.projectId, projectId)).limit(1);
  return rows[0] ?? null;
}

export async function saveAgentForProject(projectId: number, input: z.infer<typeof agentInputSchema>) {
  const existing = await getAgentByProject(projectId);
  const values = {
    ...input,
    updatedAt: new Date(),
  };

  if (existing) {
    const [updated] = await db
      .update(agents)
      .set(values)
      .where(eq(agents.id, existing.id))
      .returning();
    return updated!;
  }

  const [created] = await db
    .insert(agents)
    .values({ projectId, ...values })
    .returning();
  return created!;
}
