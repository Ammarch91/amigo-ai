import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { agents, widgetEvents } from "@/lib/schema";
import { clientKey, rateLimit } from "@/lib/rate-limit";
import { normalizeWidgetEventType } from "@/lib/widget-analytics";
import { hostAllowed, normalizeHost, parseDomainList } from "@/lib/widget";

export const dynamic = "force-dynamic";

const CORS_HEADERS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "POST, OPTIONS",
  "access-control-allow-headers": "content-type",
  "access-control-max-age": "86400",
};

function json(status: number, body: Record<string, unknown>) {
  return NextResponse.json(body, {
    status,
    headers: { ...CORS_HEADERS, "cache-control": "no-store", "x-content-type-options": "nosniff" },
  });
}

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

/**
 * Public, fire-and-forget beacon from `/widget.js`.
 *
 * Only events the launcher itself can observe are accepted (currently just
 * `open`). The same domain allowlist that guards the chat applies here, so a
 * widget that cannot be shown on a host cannot log events there either.
 */
export async function POST(req: Request) {
  const limited = await rateLimit(clientKey(req, "widget-events"), 120, 60_000);
  if (!limited.ok) return json(429, { ok: false, error: "Too many events." });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json(400, { ok: false, error: "Invalid request body." });
  }

  const payload = (body ?? {}) as { project?: unknown; type?: unknown; host?: unknown };
  const projectId = Number(payload.project);
  const type = normalizeWidgetEventType(payload.type);
  const host = normalizeHost(typeof payload.host === "string" ? payload.host : "");

  if (!Number.isFinite(projectId) || projectId <= 0) {
    return json(400, { ok: false, error: "Invalid project." });
  }
  if (!type) return json(400, { ok: false, error: "Invalid event type." });

  try {
    const rows = await db
      .select({
        status: agents.status,
        widgetEnabled: agents.widgetEnabled,
        widgetDomains: agents.widgetDomains,
      })
      .from(agents)
      .where(eq(agents.projectId, projectId))
      .limit(1);
    const agent = rows[0];
    if (!agent || agent.status !== "ready" || !agent.widgetEnabled) {
      return json(404, { ok: false, error: "This widget isn't live." });
    }
    if (host && !hostAllowed(host, parseDomainList(agent.widgetDomains))) {
      return json(403, { ok: false, error: "This domain isn't allowed." });
    }

    await db.insert(widgetEvents).values({ projectId, type, host: host.slice(0, 200) });
    return json(202, { ok: true });
  } catch (err) {
    console.error("[widget-events]", err);
    return json(500, { ok: false, error: "Could not record the event." });
  }
}
