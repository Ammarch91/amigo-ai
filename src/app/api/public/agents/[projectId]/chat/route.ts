import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { agents } from "@/lib/schema";
import { fail, guardRateLimit, ok } from "@/lib/api";
import { serializeAgent } from "@/lib/agents";
import { buildAgentSystemPrompt } from "@/lib/agent-prompt";
import { AiConfigError, AiProviderError, chatCompletion } from "@/lib/ai";
import { normalizeChatHost, normalizeChatSource, recordChatExchange } from "@/lib/conversations";
import { checkConversationAccess } from "@/lib/plans";

const schema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().trim().min(1).max(2000),
      }),
    )
    .min(1)
    .max(30),
  sessionId: z.string().trim().max(80).optional(),
  source: z.string().trim().max(20).optional(),
  host: z.string().trim().max(200).optional(),
});

async function projectIdFrom(context: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await context.params;
  const parsed = z.coerce.number().int().positive().safeParse(projectId);
  return parsed.success ? parsed.data : null;
}

export async function POST(req: Request, context: { params: Promise<{ projectId: string }> }) {
  const projectId = await projectIdFrom(context);
  if (!projectId) return fail("Chat not found.", 404);

  const limited = await guardRateLimit(req, `public-agent-chat:${projectId}`, 20, 60_000);
  if (limited) return limited;

  try {
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) return fail("Enter a message and try again.", 422);
    const { messages } = parsed.data;
    if (messages[messages.length - 1]!.role !== "user") {
      return fail("The last message must be from you.", 422);
    }
    const totalChars = messages.reduce((sum, message) => sum + message.content.length, 0);
    if (totalChars > 12000) {
      return fail("This conversation is getting long. Refresh the page to start again.", 422);
    }

    const rows = await db
      .select()
      .from(agents)
      .where(and(eq(agents.projectId, projectId), eq(agents.status, "ready")))
      .limit(1);
    const agentRow = rows[0];
    if (!agentRow) return fail("This chat isn't available right now.", 404);

    const access = await checkConversationAccess(projectId, parsed.data.sessionId ?? null);
    if (!access.ok) return fail(access.message, 402);

    const agent = serializeAgent(agentRow);
    const result = await chatCompletion([
      { role: "system", content: buildAgentSystemPrompt(agent) },
      ...messages.map((message) => ({ role: message.role, content: message.content })),
    ]);

    try {
      await recordChatExchange({
        projectId,
        agentId: agent.id,
        greeting: agent.greeting,
        sessionId: parsed.data.sessionId ?? null,
        history: messages,
        reply: result.content,
        source: normalizeChatSource(parsed.data.source),
        host: normalizeChatHost(parsed.data.host),
      });
    } catch (persistError) {
      console.error("[public-agent-chat] could not save conversation", persistError);
    }

    return ok({ reply: result.content });
  } catch (err) {
    if (err instanceof AiConfigError) {
      console.error("[public-agent-chat] provider not configured");
      return fail("This chat is temporarily unavailable. Please try again later.", 503);
    }
    if (err instanceof AiProviderError) {
      console.error("[public-agent-chat]", err.message);
      if (/rate-limit/i.test(err.message)) {
        return fail("The assistant is busy right now. Please wait a moment and try again.", 503);
      }
      return fail("The assistant could not reply. Please try again in a moment.", 502);
    }
    console.error("[public-agent-chat]", err);
    return fail("Something went wrong. Please try again.", 500);
  }
}
