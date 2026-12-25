import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { agents, projects } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { PageHeader } from "@/components/ui-blocks";
import { WorkspaceBrandingForm } from "@/components/workspace-branding-form";
import { getOrCreateWorkspace, serializeWorkspace } from "@/lib/workspace";

export const metadata = { title: "Workspace branding" };

export default async function DashboardWorkspacePage() {
  const session = await getSession();
  const [workspace, rows] = await Promise.all([
    getOrCreateWorkspace(session!.user.id),
    db
      .select({ id: projects.id, title: projects.title, agentStatus: agents.status })
      .from(projects)
      .leftJoin(agents, eq(agents.projectId, projects.id))
      .where(eq(projects.customerId, session!.user.id))
      .orderBy(desc(projects.createdAt)),
  ]);

  const data = serializeWorkspace(workspace);

  return (
    <div>
      <PageHeader
        title="Workspace branding"
        description="Make published chat pages feel like your own — logo, colours, footer and a custom domain."
      />
      <WorkspaceBrandingForm
        initialWorkspace={data}
        projects={rows.map((row) => ({
          id: row.id,
          title: row.title,
          ready: row.agentStatus === "ready",
        }))}
      />
    </div>
  );
}
