import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { agents, projects } from "@/lib/schema";
import { getBrandingForProject } from "@/lib/workspace";
import { buildWidgetConfig, hostAllowed, parseDomainList } from "@/lib/widget";

export const dynamic = "force-dynamic";

/** The loader runs on the customer's domain, so the response must be readable there. */
const CORS_HEADERS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, OPTIONS",
  "access-control-allow-headers": "content-type",
};

function json(status: number, body: Record<string, unknown>, cache = "no-store") {
  return NextResponse.json(body, {
    status,
    headers: { ...CORS_HEADERS, "cache-control": cache, "x-content-type-options": "nosniff" },
  });
}

function requestOrigin(req: Request) {
  const forwardedHost = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const forwardedProto = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  if (forwardedHost) return `${forwardedProto || "https"}://${forwardedHost}`;
  try {
    return new URL(req.url).origin;
  } catch {
    return "";
  }
}

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

/**
 * Public launcher config for `/widget.js`. Only published widgets are served,
 * and the same domain allowlist that guards the chat itself applies here.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const projectId = Number(url.searchParams.get("project"));
  if (!Number.isFinite(projectId) || projectId <= 0) {
    return json(400, { ok: false, error: "Invalid project." });
  }

  try {
    const rows = await db
      .select({
        status: agents.status,
        widgetEnabled: agents.widgetEnabled,
        widgetDomains: agents.widgetDomains,
      })
      .from(agents)
      .innerJoin(projects, eq(agents.projectId, projects.id))
      .where(eq(agents.projectId, projectId))
      .limit(1);
    const agent = rows[0];
    if (!agent || agent.status !== "ready" || !agent.widgetEnabled) {
      return json(404, { ok: false, error: "This widget isn't live." });
    }

    const host = url.searchParams.get("host") ?? "";
    if (!hostAllowed(host, parseDomainList(agent.widgetDomains))) {
      return json(403, { ok: false, error: "This domain isn't allowed." });
    }

    const branding = await getBrandingForProject(projectId);
    const config = buildWidgetConfig({
      projectId,
      brandName: branding.brandName,
      logoUrl: branding.logoUrl,
      primaryColor: branding.primaryColor,
      accentColor: branding.accentColor,
      welcomeMessage: branding.welcomeMessage,
      design: branding.chatDesign,
    });

    if (config.logoUrl.startsWith("/")) {
      const origin = requestOrigin(req) || url.origin;
      config.logoUrl = `${origin}${config.logoUrl}`;
    }

    return json(200, { ok: true, data: config }, "public, max-age=60, stale-while-revalidate=300");
  } catch (err) {
    console.error("[widget-config]", err);
    return json(500, { ok: false, error: "Could not load the widget." });
  }
}
