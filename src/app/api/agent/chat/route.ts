import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { projects, type ExecutionStep } from "@/lib/schema";
import { fail, guardRateLimit, ok } from "@/lib/api";
import { getSession, isAdmin } from "@/lib/session";
import { getAgentByProject, serializeAgent } from "@/lib/agents";
import { buildAgentSystemPrompt } from "@/lib/agent-prompt";
import { AiConfigError, AiProviderError, aiConfig, chatCompletion } from "@/lib/ai";
import { recordAgentRun } from "@/lib/executions";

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

  const startedMs = Date.now();
  let projectId = 0;
  let agentId: number | null = null;
  let agentLabel = "";
  let messageCount = 0;
  let lastUserMessage = "";
  const steps: ExecutionStep[] = [];

  try {
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) return fail("Enter a message and try again.", 422);

    const input = parsed.data;
    projectId = input.projectId;
    const { messages } = input;
    if (messages[messages.length - 1]!.role !== "user") {
      return fail("The last message must be from you.", 422);
    }
    const totalChars = messages.reduce((sum, message) => sum + message.content.length, 0);
    if (totalChars > 20000) {
      return fail("This test conversation is getting long. Reset the chat and try again.", 422);
    }

    messageCount = messages.length;
    lastUserMessage = [...messages].reverse().find((message) => message.role === "user")?.content ?? "";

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
    if (!projectRows[0]) {
      projectId = 0;
      return fail("Project not found.", 404);
    }

    const agentRow = await getAgentByProject(projectId);
    if (!agentRow) return fail("Save your agent before testing it.", 404);
    const agent = serializeAgent(agentRow);
    agentId = agentRow.id;
    agentLabel = agent.name || "the assistant";

    steps.push(
      {
        label: "Request received",
        detail: `${messages.length} message${messages.length === 1 ? "" : "s"} sent from the test sandbox.`,
        status: "success",
        at: new Date().toISOString(),
      },
      {
        label: "Assistant loaded",
        detail: `${agentLabel} configuration and knowledge base loaded.`,
        status: "success",
      },
      {
        label: "Prompt built",
        detail: `System prompt prepared with ${messages.length} message${messages.length === 1 ? "" : "s"} of history.`,
        status: "success",
      },
    );

    const result = await chatCompletion([
      { role: "system", content: buildAgentSystemPrompt(agent) },
      ...messages.map((message) => ({ role: message.role, content: message.content })),
    ]);

    steps.push({
      label: "AI provider responded",
      detail: `${result.model} replied in ${result.latencyMs} ms${
        result.usage?.totalTokens ? ` · ${result.usage.totalTokens} tokens` : ""
      }.`,
      status: "success",
      at: new Date().toISOString(),
      durationMs: result.latencyMs,
      data: {
        model: result.model,
        promptTokens: result.usage?.promptTokens ?? null,
        completionTokens: result.usage?.completionTokens ?? null,
        totalTokens: result.usage?.totalTokens ?? null,
      },
    });

    await recordAgentRun({
      projectId,
      agentId,
      mode: "test",
      source: "sandbox",
      model: result.model,
      status: "success",
      latencyMs: Date.now() - startedMs,
      usage: result.usage,
      messageCount,
      inputPreview: lastUserMessage,
      outputPreview: result.content,
      steps,
    });

    return ok({ reply: result.content, model: result.model });
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : "The assistant could not reply.";
    if (projectId > 0) {
      await recordAgentRun({
        projectId,
        agentId,
        mode: "test",
        source: "sandbox",
        model: aiConfig()?.model ?? "",
        status: "failed",
        latencyMs: Date.now() - startedMs,
        messageCount,
        inputPreview: lastUserMessage,
        error: errorMessage,
        steps: [
          ...steps,
          {
            label: "AI request failed",
            detail: errorMessage,
            status: "failed",
            at: new Date().toISOString(),
            durationMs: Date.now() - startedMs,
          },
        ],
      });
    }
    if (err instanceof AiConfigError) return fail(err.message, 503);
    if (err instanceof AiProviderError) return fail(err.message, err.status);
    console.error("[agent-chat]", err);
    return fail("Something went wrong while testing the agent. Please try again.", 500);
  }
}
