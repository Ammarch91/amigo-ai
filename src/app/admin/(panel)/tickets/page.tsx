import Link from "next/link";
import { and, desc, eq, sql } from "drizzle-orm";
import { LifeBuoy } from "lucide-react";
import { db } from "@/lib/db";
import { supportTickets, user as users } from "@/lib/schema";
import { PageHeader, StatusBadge, EmptyState } from "@/components/ui-blocks";
import { formatDateTime } from "@/lib/format";
import { PAGE_SIZE, Pager, parsePage } from "@/components/pager";

export const metadata = { title: "Support tickets — Admin" };

const STATUSES = ["open", "in_progress", "waiting_for_customer", "resolved", "closed"];

export default async function AdminTicketsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; page?: string }>;
}) {
  const params = await searchParams;
  const status = params.status && STATUSES.includes(params.status) ? params.status : null;

  const page = parsePage(params.page);
  const where = status ? and(eq(supportTickets.status, status)) : undefined;
  const [countRow] = await db.select({ count: sql<string>`count(*)` }).from(supportTickets).where(where);
  const total = Number(countRow?.count ?? 0);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const current = Math.min(page, totalPages);

  const rows = await db
    .select({ ticket: supportTickets, customerName: users.name, customerEmail: users.email })
    .from(supportTickets)
    .leftJoin(users, eq(supportTickets.userId, users.id))
    .where(where)
    .orderBy(desc(supportTickets.updatedAt))
    .limit(PAGE_SIZE)
    .offset((current - 1) * PAGE_SIZE);

  return (
    <div>
      <PageHeader
        eyebrow="Operations"
        title="Support tickets"
        icon={<LifeBuoy className="h-5 w-5" aria-hidden="true" />}
        description="Customer conversations, replies and internal notes."
      />

      <form className="brand-card mb-5 flex flex-wrap items-center gap-3 p-4" action="/admin/tickets">
        <label htmlFor="admin-ticket-status" className="sr-only">
          Filter by status
        </label>
        <select
          id="admin-ticket-status"
          name="status"
          defaultValue={status ?? ""}
          className="brand-input w-full sm:w-[200px]"
        >
          <option value="">All statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>{s.replace(/_/g, " ")}</option>
          ))}
        </select>
        <button type="submit" className="brand-btn-primary">
          Filter
        </button>
      </form>

      {rows.length === 0 ? (
        <EmptyState
          icon={<LifeBuoy className="h-5 w-5" aria-hidden="true" />}
          title="No tickets"
          description="Support requests from customers will appear here."
        />
      ) : (
        <div className="brand-card overflow-hidden">
          <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="border-b border-white/10 bg-white/[0.02] text-[11px] uppercase tracking-[0.12em] text-zinc-500">
              <tr>
                <th className="px-5 py-3.5 font-medium">Ticket</th>
                <th className="px-5 py-3.5 font-medium">Customer</th>
                <th className="px-5 py-3.5 font-medium">Category</th>
                <th className="px-5 py-3.5 font-medium">Priority</th>
                <th className="px-5 py-3.5 font-medium">Updated</th>
                <th className="px-5 py-3.5 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {rows.map(({ ticket, customerName, customerEmail }) => (
                <tr key={ticket.id} className="transition hover:bg-white/[0.025]">
                  <td className="px-5 py-4">
                    <Link href={`/admin/tickets/${ticket.id}`} className="font-medium text-white transition hover:text-emerald-200">
                      {ticket.ticketNumber}
                    </Link>
                    <p className="mt-0.5 max-w-xs truncate text-xs text-zinc-500">{ticket.subject}</p>
                  </td>
                  <td className="px-5 py-4">
                    <p className="text-zinc-200">{customerName ?? "Customer"}</p>
                    <p className="truncate text-xs text-zinc-500">{customerEmail ?? ""}</p>
                  </td>
                  <td className="px-5 py-4 capitalize text-zinc-400">{ticket.category.replace(/_/g, " ")}</td>
                  <td className="px-5 py-4 capitalize text-zinc-400">{ticket.priority}</td>
                  <td className="px-5 py-4 text-zinc-400">{formatDateTime(ticket.updatedAt)}</td>
                  <td className="px-5 py-4"><StatusBadge status={ticket.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
          <Pager page={current} total={total} basePath="/admin/tickets" query={{ status: status ?? "" }} />
        </div>
      )}
    </div>
  );
}
