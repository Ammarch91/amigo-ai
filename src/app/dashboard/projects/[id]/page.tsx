import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  Bot,
  CalendarCheck,
  ExternalLink,
  Inbox,
  MessagesSquare,
  TrendingUp,
} from "lucide-react";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { projects } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { BackLink, PageHeader, StatCard, SectionHeader } from "@/components/ui-blocks";
import { AssistantStatusBadge } from "@/components/assistant-status-badge";
import { AgentWorkspace } from "@/components/agent-workspace";
import { getAgentByProject, serializeAgent } from "@/lib/agents";
import { formatDate } from "@/lib/format";
import { getProjectAnalytics } from "@/lib/conversations";
import { AnalyticsBars } from "@/components/analytics-bars";
import { WidgetSettings } from "@/components/widget-settings";
import { siteBaseUrl } from "@/lib/app-url";

export const metadata = { title: "Assistant details" };

export default async function DashboardProjectPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ google?: string; tab?: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const projectId = Number(id);
  if (!Number.isFinite(projectId)) notFound();
  const initialTab =
    query.google || query.tab === "integrations"
      ? "integrations"
      : query.tab === "sandbox"
        ? "sandbox"
        : "builder";

  const session = await getSession();
  const rows = await db
    .select()
    .from(projects)
    .where(and(eq(projects.id, projectId), eq(projects.customerId, session!.user.id)))
    .limit(1);
  const project = rows[0];
  if (!project) notFound();

  const [agentRow, analytics] = await Promise.all([
    getAgentByProject(project.id),
    getProjectAnalytics(project.id),
  ]);
  const agent = agentRow ? serializeAgent(agentRow) : null;
  const isPublished = agent?.status === "ready";

  return (
    <div>
      <BackLink href="/dashboard/projects">Back to assistants</BackLink>
      <div className="mt-4">
        <PageHeader
          eyebrow="Assistant"
          title={project.title}
          description={
            agent?.businessName
              ? `${agent.businessName}${agent.industry ? ` · ${agent.industry}` : ""} · Created ${formatDate(project.createdAt)}`
              : `Created ${formatDate(project.createdAt)}`
          }
          action={
            <>
              <AssistantStatusBadge status={agent?.status} />
              {isPublished ? (
                <a
                  href={`/a/${project.id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="brand-btn-secondary px-3 py-1.5 text-xs"
                >
                  Public chat <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              ) : null}
            </>
          }
        />
      </div>

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="order-1 min-w-0">
          <AgentWorkspace
            apiBase={`/api/account/projects/${project.id}/agent`}
            webhookApiBase={`/api/account/projects/${project.id}/webhooks`}
            workflowApiBase={`/api/account/projects/${project.id}/workflows`}
            projectId={project.id}
            initialAgent={agent}
            initialTab={initialTab}
          />
        </div>

        <aside className="order-2 min-w-0 space-y-6">
          <div className="brand-card relative overflow-hidden p-5">
            <div
              className="pointer-events-none absolute -right-16 -top-20 h-52 w-52 rounded-full bg-orange-500/15 blur-3xl"
              aria-hidden="true"
            />
            <div className="relative flex items-start gap-3.5">
              <span className="brand-icon-chip h-10 w-10 rounded-xl">
                <Bot className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                {project.description && (
                  <p className="text-sm leading-relaxed text-zinc-300">{project.description}</p>
                )}

                {!agent ? (
                  <div className={`${project.description ? "mt-3" : ""} rounded-xl border border-dashed border-white/15 bg-black/20 p-3.5`}>
                    <p className="text-sm font-medium text-white">Not configured yet</p>
                    <p className="mt-1 text-sm leading-relaxed text-zinc-400">
                      Use the builder to define this assistant&apos;s knowledge, tone and greeting.
                      It can&apos;t be published or receive conversations until you save its
                      configuration.
                    </p>
                  </div>
                ) : agent.status !== "ready" ? (
                  <div className={`${project.description ? "mt-3" : ""} rounded-xl border border-dashed border-white/15 bg-black/20 p-3.5`}>
                    <p className="text-sm font-medium text-white">
                      {agent.status === "testing" ? "Still testing" : "Draft"}
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-zinc-400">
                      Set the assistant status to ready in the builder to publish its public chat
                      page and start handling conversations.
                    </p>
                  </div>
                ) : (
                  <p className={`${project.description ? "mt-3" : ""} text-xs text-zinc-500`}>
                    {agent.name || "Your assistant"} is live. Share the public chat link above or
                    embed it on your website.
                  </p>
                )}
              </div>
            </div>
          </div>

          <section>
            <SectionHeader
              title="Assistant activity"
              description="Conversations, leads and conversions for this assistant."
              action={
                <Link
                  href={`/dashboard/conversations?project=${project.id}`}
                  className="inline-flex items-center gap-1.5 text-xs text-orange-300 transition hover:text-orange-200"
                >
                  View conversations <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              }
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <StatCard
                label="Conversations"
                value={String(analytics.conversations)}
                hint={`${analytics.messages} messages`}
                icon={<MessagesSquare className="h-4 w-4" aria-hidden="true" />}
                tone="sky"
              />
              <StatCard
                label="Leads captured"
                value={String(analytics.leads)}
                icon={<Inbox className="h-4 w-4" aria-hidden="true" />}
                tone="green"
              />
              <StatCard
                label="Conversion"
                value={`${analytics.conversionRate}%`}
                hint={`${analytics.converted} of ${analytics.conversations} chats`}
                icon={<TrendingUp className="h-4 w-4" aria-hidden="true" />}
                tone="orange"
              />
              <StatCard
                label="Bookings"
                value={String(analytics.bookings)}
                hint="Confirmed calls"
                icon={<CalendarCheck className="h-4 w-4" aria-hidden="true" />}
                tone="amber"
              />
            </div>
            <div className="mt-4">
              <AnalyticsBars daily={analytics.daily} />
            </div>
          </section>

          {agent ? (
            <WidgetSettings
              projectId={project.id}
              apiBase={`/api/account/projects/${project.id}/widget`}
              origin={siteBaseUrl()}
            />
          ) : null}
        </aside>
      </div>
    </div>
  );
}
