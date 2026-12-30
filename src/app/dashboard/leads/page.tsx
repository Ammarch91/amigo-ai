import Link from "next/link";
import { redirect } from "next/navigation";
import { and, desc, eq, sql } from "drizzle-orm";
import { Download, RefreshCw } from "lucide-react";
import { db } from "@/lib/db";
import { agents, leads, projects } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { EmptyState, PageHeader, StatusBadge } from "@/components/ui-blocks";
import { PAGE_SIZE, Pager, parsePage } from "@/components/pager";
import { LEAD_STATUSES, isValidLeadStatus } from "@/lib/leads";
import { formatDateTime } from "@/lib/format";
import { getUserPlan, hasPlanFeature } from "@/lib/plans";

export const metadata = { title: "Leads" };

export default async function DashboardLeadsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; page?: string }>;
}) {
  const session = await getSession();
  if (!session?.user) redirect("/auth/sign-in");

  const plan = await getUserPlan(session.user.id);
  const canExport = hasPlanFeature(plan, "leadExport");

  const params = await searchParams;
  const status = params.status && isValidLeadStatus(params.status) ? params.status : null;
  const q = params.q?.trim() ?? "";

  const conditions = [eq(projects.customerId, session.user.id)];
  if (status) conditions.push(eq(leads.status, status));
  if (q) {
    const like = `%${q.toLowerCase()}%`;
    conditions.push(
      sql`(lower(${leads.name}) like ${like} or lower(${leads.email}) like ${like} or lower(${leads.phone}) like ${like} or lower(${leads.message}) like ${like})`,
    );
  }
  const where = and(...conditions);

  const page = parsePage(params.page);
  const [countRow] = await db
    .select({ count: sql<string>`count(*)` })
    .from(leads)
    .innerJoin(projects, eq(leads.projectId, projects.id))
    .where(where);
  const total = Number(countRow?.count ?? 0);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const current = Math.min(page, totalPages);

  const rows = await db
    .select({
      lead: leads,
      projectTitle: projects.title,
      agentName: agents.name,
    })
    .from(leads)
    .innerJoin(projects, eq(leads.projectId, projects.id))
    .leftJoin(agents, eq(leads.agentId, agents.id))
    .where(where)
    .orderBy(desc(leads.createdAt))
    .limit(PAGE_SIZE)
    .offset((current - 1) * PAGE_SIZE);

  const exportParams = new URLSearchParams();
  if (status) exportParams.set("status", status);
  if (q) exportParams.set("q", q);
  const exportHref = `/api/account/leads/export${exportParams.size ? `?${exportParams.toString()}` : ""}`;

  const refreshParams = new URLSearchParams();
  if (status) refreshParams.set("status", status);
  if (q) refreshParams.set("q", q);
  if (current > 1) refreshParams.set("page", String(current));
  const refreshHref = `/dashboard/leads${refreshParams.size ? `?${refreshParams.toString()}` : ""}`;

  return (
    <div>
      <PageHeader
        title="Leads"
        description="People who shared their details through your published agents."
        action={
          canExport ? (
            <a
              href={exportHref}
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-4 py-2.5 text-sm text-white transition hover:bg-white/5"
            >
              <Download className="h-4 w-4" /> Export CSV
            </a>
          ) : (
            <Link
              href="/dashboard/plan"
              className="inline-flex items-center gap-2 rounded-xl border border-violet-500/30 bg-violet-500/10 px-4 py-2.5 text-sm text-violet-200 transition hover:bg-violet-500/15"
            >
              <Download className="h-4 w-4" /> Upgrade to export
            </Link>
          )
        }
      />

      {!canExport ? (
        <p className="mb-5 rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3 text-sm text-zinc-400">
          CSV lead export isn&apos;t included in your current plan.{" "}
          <Link href="/dashboard/plan" className="text-violet-300 hover:text-violet-200">
            See plans
          </Link>{" "}
          to unlock it.
        </p>
      ) : null}

      <form className="mb-5 flex flex-wrap items-center gap-3" action="/dashboard/leads">
        <label htmlFor="my-lead-search" className="sr-only">
          Search leads
        </label>
        <input
          id="my-lead-search"
          name="q"
          defaultValue={q}
          placeholder="Search name, email, phone or message"
          className="min-w-[240px] flex-1 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500"
        />
        <label htmlFor="my-lead-status-filter" className="sr-only">
          Filter by status
        </label>
        <select
          id="my-lead-status-filter"
          name="status"
          defaultValue={status ?? ""}
          className="rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500"
        >
          <option value="">All statuses</option>
          {LEAD_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.charAt(0).toUpperCase() + s.slice(1)}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2.5 text-sm font-medium text-white"
        >
          Filter
        </button>
        <Link
          href={refreshHref}
          aria-label="Refresh leads"
          title="Refresh leads"
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 px-3 py-2.5 text-sm text-zinc-300 transition hover:bg-white/5 hover:text-white"
        >
          <RefreshCw className="h-4 w-4" /> Refresh
        </Link>
      </form>

      {rows.length === 0 ? (
        <EmptyState
          title={total === 0 && !q && !status ? "No leads yet" : "No leads found"}
          description={
            total === 0 && !q && !status
              ? "When your agent is marked ready and someone shares their details on its chat page, the lead will appear here."
              : "Try a different search or status filter."
          }
          action={
            total === 0 && !q && !status ? (
              <Link
                href="/dashboard/projects"
                className="rounded-xl border border-white/15 px-4 py-2.5 text-sm text-white transition hover:bg-white/5"
              >
                Go to my projects
              </Link>
            ) : undefined
          }
        />
      ) : (
        <div className="brand-card">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-white/10 text-xs uppercase tracking-wider text-zinc-500">
                <tr>
                  <th className="px-5 py-3.5 font-medium">Lead</th>
                  <th className="px-5 py-3.5 font-medium">Assistant</th>
                  <th className="px-5 py-3.5 font-medium">Message</th>
                  <th className="px-5 py-3.5 font-medium">Received</th>
                  <th className="px-5 py-3.5 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {rows.map(({ lead, projectTitle, agentName }) => (
                  <tr key={lead.id} className="transition hover:bg-white/[0.02]">
                    <td className="px-5 py-4">
                      <Link
                        href={`/dashboard/leads/${lead.id}`}
                        className="font-medium text-violet-300 hover:text-violet-200"
                      >
                        {lead.name}
                      </Link>
                      <p className="text-xs text-zinc-500">{lead.email}</p>
                    </td>
                    <td className="px-5 py-4">
                      <p className="text-zinc-300">{projectTitle}</p>
                      {agentName && <p className="text-xs text-zinc-500">Agent: {agentName}</p>}
                    </td>
                    <td className="px-5 py-4">
                      <p className="max-w-[220px] truncate text-zinc-400">{lead.message || "—"}</p>
                    </td>
                    <td className="px-5 py-4 text-zinc-400">{formatDateTime(lead.createdAt)}</td>
                    <td className="px-5 py-4">
                      <StatusBadge status={lead.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager
            page={current}
            total={total}
            basePath="/dashboard/leads"
            query={{ status: status ?? "", q }}
          />
        </div>
      )}
    </div>
  );
}
