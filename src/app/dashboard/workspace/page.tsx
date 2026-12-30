import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { ArrowRight, Lock } from "lucide-react";
import { db } from "@/lib/db";
import { agents, projects } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { PageHeader } from "@/components/ui-blocks";
import { WorkspaceBrandingForm } from "@/components/workspace-branding-form";
import { getOrCreateWorkspace, serializeWorkspace } from "@/lib/workspace";
import { getUserPlan, hasPlanFeature } from "@/lib/plans";

export const metadata = { title: "Workspace branding" };

export default async function DashboardWorkspacePage() {
  const session = await getSession();
  const [workspace, rows, plan] = await Promise.all([
    getOrCreateWorkspace(session!.user.id),
    db
      .select({ id: projects.id, title: projects.title, agentStatus: agents.status })
      .from(projects)
      .leftJoin(agents, eq(agents.projectId, projects.id))
      .where(eq(projects.customerId, session!.user.id))
      .orderBy(desc(projects.createdAt)),
    getUserPlan(session!.user.id),
  ]);

  const brandingUnlocked =
    hasPlanFeature(plan, "whiteLabel") || hasPlanFeature(plan, "customDomain");

  if (!brandingUnlocked) {
    return (
      <div>
        <PageHeader
          title="Workspace branding"
          description="Make published chat pages feel like your own — logo, colours, footer and a custom domain."
        />
        <div className="brand-card flex flex-col items-start gap-4 p-8">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300">
            <Lock className="h-6 w-6" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-lg font-semibold text-white">Branding is a Scale feature</h2>
            <p className="mt-1 max-w-xl text-sm text-zinc-400">
              Custom branding, a white-label footer and your own domain are included on the Scale
              plan. Upgrade to make every chat page yours.
            </p>
          </div>
          <Link
            href="/dashboard/plan"
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-5 py-2.5 text-sm font-medium text-white transition hover:opacity-90"
          >
            See plans <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    );
  }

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
        plan={{
          hasAccess: plan.hasAccess,
          planName: plan.planName,
          whiteLabel: plan.hasAccess && plan.features.whiteLabel,
          customDomain: plan.hasAccess && plan.features.customDomain,
        }}
      />
    </div>
  );
}
