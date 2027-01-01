import { appEnv } from "./environment";

type Level = "error" | "warning";

function parseDsn(dsn: string) {
  try {
    const url = new URL(dsn);
    const projectId = url.pathname.split("/").filter(Boolean).pop();
    if (!url.username || !projectId) return null;
    return {
      publicKey: url.username,
      host: url.host,
      projectId,
      endpoint: `https://${url.host}/api/${projectId}/store/`,
    };
  } catch {
    return null;
  }
}

function randomEventId() {
  return Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join("");
}

/**
 * Reports an error to the console and, when SENTRY_DSN is set, to Sentry's
 * store endpoint. Dependency-free on purpose: it works the moment a DSN is
 * added and never throws into the request path.
 */
export async function reportError(
  error: unknown,
  context: Record<string, unknown> = {},
  level: Level = "error",
): Promise<void> {
  const message = error instanceof Error ? error.message : String(error);
  const stack = error instanceof Error ? error.stack : undefined;

  console.error(`[observability:${level}] ${message}`, context, stack ?? "");

  const dsn = process.env.SENTRY_DSN?.trim();
  if (!dsn) return;
  const parsed = parseDsn(dsn);
  if (!parsed) {
    console.warn("[observability] SENTRY_DSN is set but malformed; skipping report.");
    return;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 2000);
  try {
    await fetch(parsed.endpoint, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        "X-Sentry-Auth": `Sentry sentry_version=7, sentry_key=${parsed.publicKey}, sentry_client=amigo-ai/1.0`,
      },
      body: JSON.stringify({
        event_id: randomEventId(),
        timestamp: new Date().toISOString(),
        platform: "javascript",
        level,
        environment: appEnv(),
        release: process.env.VERCEL_GIT_COMMIT_SHA || undefined,
        logger: "amigo-ai",
        message,
        extra: { stack, ...context },
      }),
    });
  } catch {
    // Never let observability break the request.
  } finally {
    clearTimeout(timeout);
  }
}
