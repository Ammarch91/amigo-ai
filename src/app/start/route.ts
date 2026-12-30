import { NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { agents, projects } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { getUserPlan } from "@/lib/plans";
import { getAgentTemplate } from "@/lib/agent-templates";
import { applyAgentTemplateToProject } from "@/lib/agent-template-apply";

const PENDING_COOKIE = "bf_pending_template";

function redirectTo(path: string, origin: string, templateId?: string) {
  const response = NextResponse.redirect(new URL(path, origin));
  if (templateId) {
    response.cookies.set(PENDING_COOKIE, templateId, {
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
      sameSite: "lax",
      httpOnly: true,
    });
  }
  return response;
}

/**
 * "Start with this assistant" flow.
 *
 * template picked on the homepage
 *   -> not signed up yet?  -> /auth/sign-up?template=…
 *   -> signed up, no plan? -> /pricing?template=…
 *   -> paid up?            -> creates the assistant from the template and opens the builder
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const origin = url.origin;
  const requested = url.searchParams.get("template")?.trim() || null;
  const cookieTemplate =
    req.headers
      .get("cookie")
      ?.split(";")
      .map((part) => part.trim())
      .find((part) => part.startsWith(`${PENDING_COOKIE}=`))
      ?.split("=")[1] ?? null;

  const templateId = requested ?? (cookieTemplate ? decodeURIComponent(cookieTemplate) : null);
  const template = templateId ? getAgentTemplate(templateId) : null;

  if (!template) return redirectTo("/pricing", origin);

  const session = await getSession();
  if (!session?.user) {
    return redirectTo(`/auth/sign-up?template=${encodeURIComponent(template.id)}`, origin, template.id);
  }

  const user = session.user;
  const plan = await getUserPlan(user.id);
  if (!plan.hasAccess) {
    return redirectTo(`/pricing?template=${encodeURIComponent(template.id)}`, origin, template.id);
  }

  const agentName = template.config.name || template.name;

  const existing = await db
    .select({ projectId: projects.id })
    .from(projects)
    .innerJoin(agents, eq(agents.projectId, projects.id))
    .where(and(eq(projects.customerId, user.id), eq(agents.name, agentName)))
    .limit(1);

  let projectId = existing[0]?.projectId ?? null;

  if (projectId === null) {
    const [{ count }] = await db
      .select({ count: sql<string>`count(*)` })
      .from(projects)
      .where(eq(projects.customerId, user.id));

    const limit = plan.limits.maxAssistants;
    if (limit !== null && Number(count) >= limit) {
      return redirectTo("/dashboard/plan", origin, template.id);
    }

    const [created] = await db
      .insert(projects)
      .values({
        title: agentName,
        description: template.description,
        customerId: user.id,
        status: "in_progress",
        progress: 0,
      })
      .returning();
    projectId = created!.id;
  }

  const applied = await applyAgentTemplateToProject(projectId, user.id, template.id);
  if (!applied.ok) {
    if (applied.code === "plan_required") return redirectTo("/dashboard/plan", origin, template.id);
    return redirectTo("/dashboard/templates", origin, template.id);
  }

  const response = redirectTo(`/dashboard/projects/${projectId}`, origin);
  response.cookies.delete(PENDING_COOKIE);
  return response;
}
