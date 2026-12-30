import Link from "next/link";
import { and, desc, eq, sql } from "drizzle-orm";
import { Download, RefreshCw } from "lucide-react";
import { db } from "@/lib/db";
import { agents, leads, projects } from "@/lib/schema";
import { EmptyState, PageHeader, StatusBadge } from "@/components/ui-blocks";
import { PAGE_SIZE, Pager, parsePage } from "@/components/pager";
import { LEAD_STATUSES, isValidLeadStatus } from "@/lib/leads";
import { formatDateTime } from "@/lib/format";

export const metadata = { title: "Leads — Admin" };

export default async function AdminLeadsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; page?: string }>;
}) {
  const params = await searchParams;
  const status = params.status && isValidLeadStatus(params.status) ? params.status : null;
  const q = params.q?.trim() ?? "";

  const conditions = [];
  if (status) conditions.push(eq(leads.status, status));
  if (q) {
    const like = `%${q.toLowerCase()}%`;
    conditions.push(
      sql`(lower(${leads.name}) like ${like} or lower(${leads.email}) like ${like} or lower(${leads.phone}) like ${like} or lower(${leads.message}) like ${like})`,
    );
  }
  const where = conditions.length ? and(...conditions) : undefined;

  const page = parsePage(params.page);
  const [countRow] = await db.select({ count: sql<string>`count(*)` }).from(leads).where(where);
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
    .leftJoin(projects, eq(leads.projectId, projects.id))
    .leftJoin(agents, eq(leads.agentId, agents.id))
    .where(where)
    .orderBy(desc(leads.createdAt))
    .limit(PAGE_SIZE)
    .offset((current - 1) * PAGE_SIZE);

  const exportParams = new URLSearchParams();
  if (status) exportParams.set("status", status);
  if (q) exportParams.set("q", q);
  const exportHref = `/api/admin/leads/export${exportParams.size ? `?${exportParams.toString()}` : ""}`;

  const refreshParams = new URLSearchParams();
  if (status) refreshParams.set("status", status);
  if (q) refreshParams.set("q", q);
  if (current > 1) refreshParams.set("page", String(current));
  const refreshHref = `/admin/leads${refreshParams.size ? `?${refreshParams.toString()}` : ""}`;

  return (
    <div>
      <PageHeader
        title="Leads"
        description="People who shared their details through published assistants."
        action={
          <a
            href={exportHref}
            className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-4 py-2.5 text-sm text-white transition hover:bg-white/5"
          >
            <Download className="h-4 w-4" /> Export CSV
          </a>
        }
      />

      <form className="mb-5 flex flex-wrap items-center gap-3" action="/admin/leads">
        <label htmlFor="lead-search" className="sr-only">
          Search leads
        </label>
        <input
          id="lead-search"
          name="q"
          defaultValue={q}
          placeholder="Search name, email, phone or message"
          className="min-w-[240px] flex-1 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500"
        />
        <label htmlFor="lead-status-filter" className="sr-only">
          Filter by status
        </label>
        <select
          id="lead-status-filter"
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
              ? "Once a customer marks an agent ready and shares its chat link, new leads will show up here."
              : "Try a different search or status filter."
          }
        />
      ) : (
        <div className="brand-card">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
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
                        href={`/admin/leads/${lead.id}`}
                        className="font-medium text-violet-300 hover:text-violet-200"
                      >
                        {lead.name}
                      </Link>
                      <p className="text-xs text-zinc-500">{lead.email}</p>
                    </td>
                    <td className="px-5 py-4">
                      <p className="text-zinc-300">{projectTitle ?? "—"}</p>
                      {agentName && <p className="text-xs text-zinc-500">Agent: {agentName}</p>}
                    </td>
                    <td className="px-5 py-4">
                      <p className="max-w-[240px] truncate text-zinc-400">{lead.message || "—"}</p>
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
            basePath="/admin/leads"
            query={{ status: status ?? "", q }}
          />
        </div>
      )}
    </div>
  );
}
