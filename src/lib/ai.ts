export type AiChatMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

export class AiConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AiConfigError";
  }
}

export class AiProviderError extends Error {
  status: number;

  constructor(message: string, status = 502) {
    super(message);
    this.name = "AiProviderError";
    this.status = status;
  }
}

export function aiConfig() {
  const apiKey = process.env.AI_API_KEY?.trim() ?? "";
  if (!apiKey) return null;

  const baseUrl = (
    process.env.AI_BASE_URL?.trim() || "https://generativelanguage.googleapis.com/v1beta/openai"
  ).replace(/\/+$/, "");
  const model = process.env.AI_MODEL?.trim() || "gemini-3.5-flash-lite";

  return { apiKey, baseUrl, model };
}

export function aiConfigured() {
  return aiConfig() !== null;
}

export async function chatCompletion(
  messages: AiChatMessage[],
  options: { temperature?: number; maxTokens?: number } = {},
) {
  const startedAt = Date.now();
  const config = aiConfig();
  if (!config) {
    throw new AiConfigError(
      "The AI provider is not configured. Add AI_API_KEY to the environment, restart the server, and try again.",
    );
  }

  let res: Response;
  try {
    res = await fetch(`${config.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model: config.model,
        messages,
        temperature: options.temperature ?? 0.6,
        max_tokens: options.maxTokens ?? 700,
      }),
      signal: AbortSignal.timeout(45_000),
    });
  } catch (err) {
    console.error("[ai] request failed:", err instanceof Error ? err.message : err);
    throw new AiProviderError(
      "Could not reach the AI provider. Check your connection and try again.",
    );
  }

  let payload: unknown = null;
  try {
    payload = await res.json();
  } catch {
    payload = null;
  }

  const body = payload as {
    model?: unknown;
    choices?: Array<{ message?: { content?: unknown } }>;
    usage?: {
      prompt_tokens?: unknown;
      completion_tokens?: unknown;
      total_tokens?: unknown;
    };
    error?: { message?: unknown };
  } | null;

  if (!res.ok) {
    console.error(
      "[ai] provider error:",
      res.status,
      typeof body?.error?.message === "string" ? body.error.message : "",
    );
    if (res.status === 401 || res.status === 403) {
      throw new AiProviderError(
        "The AI provider rejected the API key. Check AI_API_KEY in your environment and try again.",
      );
    }
    if (res.status === 404) {
      throw new AiProviderError(
        "The configured AI model was not found. Check AI_MODEL in your environment and try again.",
      );
    }
    if (res.status === 429) {
      throw new AiProviderError(
        "The AI provider is rate-limiting requests right now. Wait a moment and try again.",
      );
    }
    throw new AiProviderError("The AI provider returned an error. Please try again in a moment.");
  }

  const content = body?.choices?.[0]?.message?.content;
  const text =
    typeof content === "string"
      ? content
      : Array.isArray(content)
        ? content
            .map((part) =>
              part && typeof part === "object" && "text" in part
                ? String((part as { text?: unknown }).text ?? "")
                : "",
            )
            .join("")
        : "";

  if (!text.trim()) {
    throw new AiProviderError("The AI provider returned an empty reply. Please try again.");
  }

  function count(value: unknown) {
    return typeof value === "number" && Number.isFinite(value)
      ? Math.max(0, Math.round(value))
      : null;
  }

  const usage = body?.usage
    ? {
        promptTokens: count(body.usage.prompt_tokens),
        completionTokens: count(body.usage.completion_tokens),
        totalTokens: count(body.usage.total_tokens),
      }
    : null;

  return {
    content: text.trim(),
    model: typeof body?.model === "string" && body.model ? body.model : config.model,
    latencyMs: Date.now() - startedAt,
    usage,
  };
}
