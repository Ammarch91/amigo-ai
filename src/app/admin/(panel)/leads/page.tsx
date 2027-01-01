import Link from "next/link";
import { and, desc, eq, sql } from "drizzle-orm";
import { Download, Inbox, RefreshCw, Search } from "lucide-react";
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
        eyebrow="Customers"
        title="Leads"
        icon={<Inbox className="h-5 w-5" aria-hidden="true" />}
        description="People who shared their details through published assistants."
        action={
          <a href={exportHref} className="brand-btn-secondary">
            <Download className="h-4 w-4" aria-hidden="true" /> Export CSV
          </a>
        }
      />

      <form className="brand-card mb-5 flex flex-wrap items-center gap-3 p-4" action="/admin/leads">
        <div className="relative min-w-[220px] flex-1">
          <label htmlFor="lead-search" className="sr-only">
            Search leads
          </label>
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500"
            aria-hidden="true"
          />
          <input
            id="lead-search"
            name="q"
            defaultValue={q}
            placeholder="Search name, email, phone or message"
            className="brand-input pl-10"
          />
        </div>
        <label htmlFor="lead-status-filter" className="sr-only">
          Filter by status
        </label>
        <select
          id="lead-status-filter"
          name="status"
          defaultValue={status ?? ""}
          className="brand-input w-full sm:w-[180px]"
        >
          <option value="">All statuses</option>
          {LEAD_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.charAt(0).toUpperCase() + s.slice(1)}
            </option>
          ))}
        </select>
        <button type="submit" className="brand-btn-primary">
          Filter
        </button>
        <Link
          href={refreshHref}
          aria-label="Refresh leads"
          title="Refresh leads"
          className="brand-btn-secondary px-3.5"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">Refresh</span>
        </Link>
      </form>

      {rows.length === 0 ? (
        <EmptyState
          icon={<Inbox className="h-5 w-5" aria-hidden="true" />}
          title={total === 0 && !q && !status ? "No leads yet" : "No leads found"}
          description={
            total === 0 && !q && !status
              ? "Once a customer marks an agent ready and shares its chat link, new leads will show up here."
              : "Try a different search or status filter."
          }
        />
      ) : (
        <div className="brand-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="border-b border-white/10 bg-white/[0.02] text-[11px] uppercase tracking-[0.12em] text-zinc-500">
                <tr>
                  <th className="px-5 py-3.5 font-medium">Lead</th>
                  <th className="px-5 py-3.5 font-medium">Assistant</th>
                  <th className="px-5 py-3.5 font-medium">Message</th>
                  <th className="px-5 py-3.5 font-medium">Received</th>
                  <th className="px-5 py-3.5 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {rows.map(({ lead, projectTitle, agentName }) => (
                  <tr key={lead.id} className="transition hover:bg-white/[0.025]">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-xs font-semibold text-emerald-200">
                          {lead.name.trim().slice(0, 1).toUpperCase() || "?"}
                        </span>
                        <div className="min-w-0">
                          <Link
                            href={`/admin/leads/${lead.id}`}
                            className="font-medium text-white transition hover:text-emerald-200"
                          >
                            {lead.name}
                          </Link>
                          <p className="truncate text-xs text-zinc-500">{lead.email}</p>
                        </div>
                      </div>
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
