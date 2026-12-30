import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { Bot, CircleDot, MessageSquare, Radio } from "lucide-react";
import { db } from "@/lib/db";
import { agents, conversations, leads, projects, user as users } from "@/lib/schema";
import { PageHeader, StatCard, EmptyState } from "@/components/ui-blocks";
import { formatDate } from "@/lib/format";
import { AssistantStatusBadge } from "@/components/assistant-status-badge";
import { AssistantDeleteButton } from "@/components/admin/assistant-delete-button";
import { PAGE_SIZE, Pager, parsePage } from "@/components/pager";

export const metadata = { title: "Assistants — Admin" };

export default async function AdminProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const params = await searchParams;
  const page = parsePage(params.page);

  const [countRow, publishedRow, conversationRow, leadRow] = await Promise.all([
    db.select({ count: sql<string>`count(*)` }).from(projects),
    db.select({ count: sql<string>`count(*)` }).from(agents).where(eq(agents.status, "ready")),
    db.select({ count: sql<string>`count(*)` }).from(conversations),
    db.select({ count: sql<string>`count(*)` }).from(leads),
  ]);

  const total = Number(countRow[0]?.count ?? 0);
  const published = Number(publishedRow[0]?.count ?? 0);
  const inSetup = Math.max(0, total - published);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const current = Math.min(page, totalPages);

  const rows = await db
    .select({
      project: projects,
      customerName: users.name,
      customerEmail: users.email,
      agentName: agents.name,
      agentStatus: agents.status,
      businessName: agents.businessName,
      industry: agents.industry,
      conversationCount: sql<string>`(select count(*) from ${conversations} where ${conversations.projectId} = ${projects.id})`,
      leadCount: sql<string>`(select count(*) from ${leads} where ${leads.projectId} = ${projects.id})`,
    })
    .from(projects)
    .leftJoin(users, eq(projects.customerId, users.id))
    .leftJoin(agents, eq(agents.projectId, projects.id))
    .orderBy(desc(projects.createdAt))
    .limit(PAGE_SIZE)
    .offset((current - 1) * PAGE_SIZE);

  return (
    <div>
      <PageHeader
        eyebrow="Customers"
        title="AI assistants"
        icon={<Bot className="h-5 w-5" aria-hidden="true" />}
        description="Assistants customers have created and configured themselves, with publishing status and activity."
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Assistants"
          value={String(total)}
          hint="Created by customers"
          icon={<Bot className="h-4 w-4" aria-hidden="true" />}
          tone="violet"
        />
        <StatCard
          label="Published"
          value={String(published)}
          hint="Live on a public chat page"
          icon={<Radio className="h-4 w-4" aria-hidden="true" />}
          tone="emerald"
        />
        <StatCard
          label="In setup"
          value={String(inSetup)}
          hint="Draft, testing or not configured"
          icon={<CircleDot className="h-4 w-4" aria-hidden="true" />}
          tone="amber"
        />
        <StatCard
          label="Conversations"
          value={String(Number(conversationRow[0]?.count ?? 0))}
          hint={`${Number(leadRow[0]?.count ?? 0)} leads captured`}
          icon={<MessageSquare className="h-4 w-4" aria-hidden="true" />}
          tone="fuchsia"
        />
      </div>

      {rows.length === 0 ? (
        <EmptyState
          title="No assistants yet"
          description="Assistants appear here as soon as a customer creates one from their dashboard."
        />
      ) : (
        <div className="brand-card">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1000px] text-left text-sm">
              <thead className="border-b border-white/10 bg-white/[0.02] text-[11px] uppercase tracking-[0.12em] text-zinc-500">
                <tr>
                  <th className="px-4 py-3.5 font-medium">Assistant</th>
                  <th className="px-4 py-3.5 font-medium">Customer</th>
                  <th className="px-4 py-3.5 font-medium">Business</th>
                  <th className="px-4 py-3.5 font-medium">Status</th>
                  <th className="px-4 py-3.5 font-medium">Activity</th>
                  <th className="px-4 py-3.5 font-medium">Created</th>
                  <th className="px-4 py-3.5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {rows.map(
                  ({
                    project,
                    customerName,
                    customerEmail,
                    agentName,
                    agentStatus,
                    businessName,
                    industry,
                    conversationCount,
                    leadCount,
                  }) => (
                    <tr key={project.id} className="transition hover:bg-white/[0.025]">
                      <td className="px-4 py-4">
                        <Link
                          href={`/admin/projects/${project.id}`}
                          className="font-medium text-white transition hover:text-violet-200"
                        >
                          {project.title}
                        </Link>
                        <p className="text-xs text-zinc-500">
                          {agentName ? `Agent: ${agentName}` : "Agent not configured"}
                        </p>
                      </td>
                      <td className="px-4 py-4">
                        {customerName || customerEmail ? (
                          <>
                            <p className="text-zinc-200">{customerName ?? "Customer"}</p>
                            <p className="text-xs text-zinc-500">{customerEmail}</p>
                          </>
                        ) : (
                          <span className="text-xs text-zinc-500">Account removed</span>
                        )}
                      </td>
                      <td className="px-4 py-4">
                        <p className="text-zinc-300">{businessName || "—"}</p>
                        {industry && <p className="text-xs text-zinc-500">{industry}</p>}
                      </td>
                      <td className="px-4 py-4">
                        <AssistantStatusBadge status={agentStatus} />
                      </td>
                      <td className="px-4 py-4 text-zinc-400">
                        <p>
                          {Number(conversationCount)} conversation
                          {Number(conversationCount) === 1 ? "" : "s"}
                        </p>
                        <p className="text-xs text-zinc-500">
                          {Number(leadCount)} lead{Number(leadCount) === 1 ? "" : "s"} captured
                        </p>
                      </td>
                      <td className="px-4 py-4 text-zinc-400">{formatDate(project.createdAt)}</td>
                      <td className="px-4 py-4 text-right">
                        <AssistantDeleteButton
                          projectId={project.id}
                          title={project.title}
                          compact
                          redirectAfterDelete={false}
                        />
                      </td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>
          <Pager page={current} total={total} basePath="/admin/projects" />
        </div>
      )}
    </div>
  );
}
