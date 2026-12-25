import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { agents, leads, projects } from "@/lib/schema";
import { fail, requireCustomerSession } from "@/lib/api";
import { isValidLeadStatus, toCsv } from "@/lib/leads";
import { getUserPlan, hasPlanFeature } from "@/lib/plans";

export async function GET(req: Request) {
  const auth = await requireCustomerSession();
  if ("error" in auth) return auth.error;

  const plan = await getUserPlan(auth.session.user.id);
  if (!hasPlanFeature(plan, "leadExport")) {
    return fail(
      plan.hasAccess
        ? "Lead export isn't included in your current plan. Upgrade to export leads."
        : "Choose a plan to export leads.",
      402,
    );
  }

  const url = new URL(req.url);
  const status = url.searchParams.get("status") ?? "";
  const q = url.searchParams.get("q")?.trim() ?? "";
  const conditions = [eq(projects.customerId, auth.session.user.id)];
  if (isValidLeadStatus(status)) conditions.push(eq(leads.status, status));
  if (q) {
    const like = `%${q.toLowerCase()}%`;
    conditions.push(
      sql`(lower(${leads.name}) like ${like} or lower(${leads.email}) like ${like} or lower(${leads.phone}) like ${like} or lower(${leads.message}) like ${like})`,
    );
  }

  const rows = await db
    .select({
      lead: leads,
      projectTitle: projects.title,
      agentName: agents.name,
    })
    .from(leads)
    .innerJoin(projects, eq(leads.projectId, projects.id))
    .leftJoin(agents, eq(leads.agentId, agents.id))
    .where(and(...conditions))
    .orderBy(desc(leads.createdAt));

  const csv = toCsv(
    [
      "ID",
      "Created",
      "Project",
      "Agent",
      "Name",
      "Email",
      "Phone",
      "Message",
      "Source",
      "Status",
    ],
    rows.map(({ lead, projectTitle, agentName }) => [
      lead.id,
      lead.createdAt.toISOString(),
      projectTitle ?? "",
      agentName ?? "",
      lead.name,
      lead.email,
      lead.phone,
      lead.message,
      lead.source,
      lead.status,
    ]),
  );

  const date = new Date().toISOString().slice(0, 10);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="my-leads-${date}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
