import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { eq, sql } from "drizzle-orm";
import { Bot, CalendarCheck, Clock, MessageSquare, UsersRound } from "lucide-react";
import { db } from "@/lib/db";
import { bookings, conversations, leads, projects, user as users } from "@/lib/schema";
import { BackLink, PageHeader, SectionHeader, StatCard } from "@/components/ui-blocks";
import { AssistantStatusBadge } from "@/components/assistant-status-badge";
import { AssistantDeleteButton } from "@/components/admin/assistant-delete-button";
import { getAgentByProject } from "@/lib/agents";
import { formatDate } from "@/lib/format";

export const metadata = { title: "Assistant — Admin" };

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-zinc-500">{label}</dt>
      <dd className="mt-0.5 break-words text-zinc-200">{children}</dd>
    </div>
  );
}

export default async function AdminProjectDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const projectId = Number(id);
  if (!Number.isFinite(projectId)) notFound();

  const rows = await db
    .select({
      project: projects,
      customerName: users.name,
      customerEmail: users.email,
    })
    .from(projects)
    .leftJoin(users, eq(projects.customerId, users.id))
    .where(eq(projects.id, projectId))
    .limit(1);

  const row = rows[0];
  if (!row) notFound();
  const { project } = row;

  const [agent, statsRows] = await Promise.all([
    getAgentByProject(project.id),
    db
      .select({
        conversations: sql<string>`(select count(*) from ${conversations} where ${conversations.projectId} = ${projects.id})`,
        leads: sql<string>`(select count(*) from ${leads} where ${leads.projectId} = ${projects.id})`,
        bookings: sql<string>`(select count(*) from ${bookings} where ${bookings.projectId} = ${projects.id} and ${bookings.status} = 'confirmed')`,
      })
      .from(projects)
      .where(eq(projects.id, project.id))
      .limit(1),
  ]);

  const stats = statsRows[0];
  const lastUpdated = agent?.updatedAt ?? project.updatedAt;
  const isPublished = agent?.status === "ready";

  return (
    <div>
      <div className="mb-4">
        <BackLink href="/admin/projects">Back to assistants</BackLink>
      </div>
      <PageHeader
        eyebrow="Assistant"
        title={project.title}
        icon={<Bot className="h-5 w-5" aria-hidden="true" />}
        description={`${row.customerName ?? row.customerEmail ?? "Account removed"} · Created ${formatDate(project.createdAt)}`}
        action={<AssistantStatusBadge status={agent?.status} />}
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Conversations"
          value={String(Number(stats?.conversations ?? 0))}
          icon={<MessageSquare className="h-4 w-4" aria-hidden="true" />}
          tone="mint"
        />
        <StatCard
          label="Leads captured"
          value={String(Number(stats?.leads ?? 0))}
          icon={<UsersRound className="h-4 w-4" aria-hidden="true" />}
          tone="sky"
        />
        <StatCard
          label="Confirmed bookings"
          value={String(Number(stats?.bookings ?? 0))}
          icon={<CalendarCheck className="h-4 w-4" aria-hidden="true" />}
          tone="emerald"
        />
        <StatCard
          label="Last updated"
          value={formatDate(lastUpdated)}
          hint="Assistant configuration"
          icon={<Clock className="h-4 w-4" aria-hidden="true" />}
          tone="amber"
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
        <section className="brand-card p-6">
          <SectionHeader
            title="Assistant configuration"
            action={<AssistantStatusBadge status={agent?.status} />}
          />

          {project.description && (
            <p className="mt-4 text-sm leading-relaxed text-zinc-400">{project.description}</p>
          )}

          {!agent ? (
            <div className="mt-5 rounded-xl border border-dashed border-white/15 p-5">
              <p className="text-sm font-medium text-white">Not configured yet</p>
              <p className="mt-1 text-sm text-zinc-400">
                This customer has created an assistant but hasn&apos;t saved its configuration. It
                can&apos;t be published or receive conversations until they do.
              </p>
            </div>
          ) : (
            <>
              <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
                <Detail label="Assistant name">{agent.name || "—"}</Detail>
                <Detail label="Business name">{agent.businessName || "—"}</Detail>
                <Detail label="Industry">{agent.industry || "—"}</Detail>
                <Detail label="Tone">{agent.tone || "—"}</Detail>
                <Detail label="Language">{agent.language || "—"}</Detail>
                <Detail label="Greeting">{agent.greeting || "—"}</Detail>
                <div className="sm:col-span-2">
                  <Detail label="Goal">{agent.goal || "—"}</Detail>
                </div>
              </dl>

              <div className="mt-6 border-t border-white/10 pt-5">
                <SectionHeader title="Knowledge & content" />
                <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
                  <Detail label="Knowledge base">
                    {agent.knowledgeBase
                      ? `${agent.knowledgeBase.length.toLocaleString()} characters`
                      : "Not added"}
                  </Detail>
                  <Detail label="Website">
                    {agent.websiteUrl ? (
                      <a
                        href={agent.websiteUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-emerald-300 hover:text-emerald-200"
                      >
                        {agent.websiteUrl}
                      </a>
                    ) : (
                      "Not added"
                    )}
                  </Detail>
                  <Detail label="Website content scanned">
                    {agent.websiteContent
                      ? `${agent.websiteContent.length.toLocaleString()} characters`
                      : "Not scanned"}
                  </Detail>
                  <Detail label="Products">{String(agent.products.length)}</Detail>
                  <Detail label="FAQs">{String(agent.faqs.length)}</Detail>
                  <Detail label="Conversation starters">
                    {String(agent.conversationQuestions.length)}
                  </Detail>
                </dl>
              </div>
            </>
          )}
        </section>

        <aside className="space-y-6">
          <section className="brand-card h-fit p-6 text-sm">
            <SectionHeader title="Customer" />
            <dl className="space-y-3">
              <Detail label="Name">{row.customerName ?? "Account removed"}</Detail>
              {row.customerEmail && <Detail label="Email">{row.customerEmail}</Detail>}
              <Detail label="Created">{formatDate(project.createdAt)}</Detail>
              <Detail label="Last saved">{formatDate(lastUpdated)}</Detail>
              {row.customerName || row.customerEmail ? (
                <div>
                  <dt className="text-zinc-500">Customer record</dt>
                  <dd>
                    <Link
                      href={`/admin/customers/${project.customerId}`}
                      className="text-emerald-300 hover:text-emerald-200"
                    >
                      View customer
                    </Link>
                  </dd>
                </div>
              ) : null}
            </dl>
          </section>

          <section className="brand-card p-6 text-sm">
            <SectionHeader title="Public page" />
            {isPublished ? (
              <a
                href={`/a/${project.id}`}
                target="_blank"
                rel="noreferrer"
                className="brand-btn-secondary mt-3 py-2"
              >
                Open public chat page ↗
              </a>
            ) : (
              <p className="mt-3 text-zinc-500">
                Not published. The public chat page is only available once the customer marks the
                assistant as ready.
              </p>
            )}
          </section>

          <section className="brand-card p-6 text-sm">
            <SectionHeader title="Actions" />
            <p className="text-xs text-zinc-500">
              Assistants are created and configured by customers. Use this view for support,
              monitoring and moderation.
            </p>
            <div className="mt-4">
              <AssistantDeleteButton projectId={project.id} title={project.title} />
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
