import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { projects } from "@/lib/schema";
import { fail, guardRateLimit, ok } from "@/lib/api";
import { getSession, isAdmin } from "@/lib/session";
import { getAgentByProject, serializeAgent } from "@/lib/agents";
import { buildAgentSystemPrompt } from "@/lib/agent-prompt";
import { AiConfigError, AiProviderError, chatCompletion } from "@/lib/ai";

const schema = z.object({
  projectId: z.coerce.number().int().positive(),
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().trim().min(1).max(4000),
      }),
    )
    .min(1)
    .max(40),
});

export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user) return fail("Sign in required.", 401);

  const limited = await guardRateLimit(req, "agent-chat", 30, 60_000);
  if (limited) return limited;

  try {
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) return fail("Enter a message and try again.", 422);

    const { projectId, messages } = parsed.data;
    if (messages[messages.length - 1]!.role !== "user") {
      return fail("The last message must be from you.", 422);
    }
    const totalChars = messages.reduce((sum, message) => sum + message.content.length, 0);
    if (totalChars > 20000) {
      return fail("This test conversation is getting long. Reset the chat and try again.", 422);
    }

    const admin = isAdmin(session.user);
    const projectRows = await db
      .select({ id: projects.id })
      .from(projects)
      .where(
        admin
          ? eq(projects.id, projectId)
          : and(eq(projects.id, projectId), eq(projects.customerId, session.user.id)),
      )
      .limit(1);
    if (!projectRows[0]) return fail("Project not found.", 404);

    const agentRow = await getAgentByProject(projectId);
    if (!agentRow) return fail("Save your agent before testing it.", 404);
    const agent = serializeAgent(agentRow);

    const result = await chatCompletion([
      { role: "system", content: buildAgentSystemPrompt(agent) },
      ...messages.map((message) => ({ role: message.role, content: message.content })),
    ]);

    return ok({ reply: result.content, model: result.model });
  } catch (err) {
    if (err instanceof AiConfigError) return fail(err.message, 503);
    if (err instanceof AiProviderError) return fail(err.message, err.status);
    console.error("[agent-chat]", err);
    return fail("Something went wrong while testing the agent. Please try again.", 500);
  }
}
