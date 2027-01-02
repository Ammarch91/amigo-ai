import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { ArrowRight, Globe, Lock, Palette } from "lucide-react";
import { db } from "@/lib/db";
import { agents, projects } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { PageHeader } from "@/components/ui-blocks";
import { WorkspaceBrandingForm } from "@/components/workspace-branding-form";
import { getOrCreateWorkspace, serializeWorkspace } from "@/lib/workspace";
import { getUserPlan, hasPlanFeature } from "@/lib/plans";
import { siteBaseUrl } from "@/lib/app-url";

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

  const customDomainsAllowed =
    plan.hasAccess &&
    plan.features.customDomain &&
    (plan.limits.maxCustomDomains === null || plan.limits.maxCustomDomains > 0);
  const brandingUnlocked = hasPlanFeature(plan, "whiteLabel") || customDomainsAllowed;

  if (!brandingUnlocked) {
    return (
      <div>
        <PageHeader
          eyebrow="Build"
          title="Workspace branding"
          icon={<Palette className="h-5 w-5" aria-hidden="true" />}
          description="Make published chat pages feel like your own — logo, colours, footer and a custom domain."
        />
        <div className="brand-panel relative overflow-hidden p-8 sm:p-10">
          <div
            className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-orange-400/15 blur-3xl"
            aria-hidden="true"
          />
          <div className="relative max-w-xl">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-orange-500/25 bg-orange-500/15 text-orange-200">
              <Lock className="h-5 w-5" aria-hidden="true" />
            </span>
            <p className="brand-eyebrow mt-5">Growth &amp; Scale plans</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white">
              Make every chat page unmistakably yours
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-zinc-400">
              Growth includes your own domain, and Scale adds a white-label footer so your chat
              pages are fully branded. Upgrade to control how your assistants look and where they
              live.
            </p>
            <ul className="mt-5 grid gap-3 sm:grid-cols-2">
              <li className="flex items-start gap-2.5 rounded-xl border border-white/[0.07] bg-black/20 p-3 text-sm text-zinc-300">
                <Palette className="mt-0.5 h-4 w-4 shrink-0 text-orange-300" aria-hidden="true" />
                Logo, colours and chat footer
              </li>
              <li className="flex items-start gap-2.5 rounded-xl border border-white/[0.07] bg-black/20 p-3 text-sm text-zinc-300">
                <Globe className="mt-0.5 h-4 w-4 shrink-0 text-orange-300" aria-hidden="true" />
                Custom domain on Growth · White-label on Scale
              </li>
            </ul>
            <Link href="/dashboard/plan" className="brand-btn-primary mt-6">
              See plans <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const data = serializeWorkspace(workspace);

  return (
    <div>
      <PageHeader
        eyebrow="Build"
        title="Workspace branding"
        icon={<Palette className="h-5 w-5" aria-hidden="true" />}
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
          customDomain: customDomainsAllowed,
        }}
        embedOrigin={siteBaseUrl()}
        embedProjectId={rows[0]?.id ?? null}
      />
    </div>
  );
}
