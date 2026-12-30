import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { agents, projects } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { PageHeader } from "@/components/ui-blocks";
import { Sparkles } from "lucide-react";
import { TemplateMarketplace } from "@/components/template-marketplace";
import { AGENT_TEMPLATES } from "@/lib/agent-templates";

export const metadata = { title: "Agent templates" };

export default async function DashboardTemplatesPage({
  searchParams,
}: {
  searchParams: Promise<{ project?: string }>;
}) {
  const params = await searchParams;
  const session = await getSession();

  const rows = await db
    .select({
      project: projects,
      agentName: agents.name,
      agentStatus: agents.status,
    })
    .from(projects)
    .leftJoin(agents, eq(agents.projectId, projects.id))
    .where(eq(projects.customerId, session!.user.id))
    .orderBy(desc(projects.createdAt));

  const preferred = params.project ? Number(params.project) : null;
  const initialProjectId =
    preferred && Number.isFinite(preferred) && rows.some((row) => row.project.id === preferred)
      ? preferred
      : null;

  return (
    <div>
      <PageHeader
        eyebrow="Build"
        title="Agent templates"
        icon={<Sparkles className="h-5 w-5" aria-hidden="true" />}
        description="Start from a proven assistant blueprint, then tailor the details to your business in the builder."
      />
      <TemplateMarketplace
        templates={AGENT_TEMPLATES}
        projects={rows.map((row) => ({
          id: row.project.id,
          title: row.project.title,
          hasAgent: row.agentName !== null,
          agentName: row.agentName ?? "",
          agentStatus: row.agentStatus ?? "",
        }))}
        initialProjectId={initialProjectId}
      />
    </div>
  );
}
