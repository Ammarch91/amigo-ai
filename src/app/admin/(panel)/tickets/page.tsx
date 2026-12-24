import Link from "next/link";
import { and, desc, eq, sql } from "drizzle-orm";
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
      <PageHeader title="Support tickets" description="Customer conversations, replies and internal notes." />

      <form className="mb-5 flex flex-wrap gap-3" action="/admin/tickets">
        <select
          name="status"
          defaultValue={status ?? ""}
          className="rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white"
        >
          <option value="">All statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>{s.replace(/_/g, " ")}</option>
          ))}
        </select>
        <button type="submit" className="rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2.5 text-sm font-medium text-white">
          Filter
        </button>
      </form>

      {rows.length === 0 ? (
        <EmptyState title="No tickets" description="Support requests from customers will appear here." />
      ) : (
        <div className="brand-card">
          <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="border-b border-white/10 text-xs uppercase tracking-wider text-zinc-500">
              <tr>
                <th className="px-5 py-3.5 font-medium">Ticket</th>
                <th className="px-5 py-3.5 font-medium">Customer</th>
                <th className="px-5 py-3.5 font-medium">Category</th>
                <th className="px-5 py-3.5 font-medium">Priority</th>
                <th className="px-5 py-3.5 font-medium">Updated</th>
                <th className="px-5 py-3.5 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {rows.map(({ ticket, customerName, customerEmail }) => (
                <tr key={ticket.id} className="transition hover:bg-white/[0.02]">
                  <td className="px-5 py-4">
                    <Link href={`/admin/tickets/${ticket.id}`} className="font-medium text-violet-300 hover:text-violet-200">
                      {ticket.ticketNumber}
                    </Link>
                    <p className="mt-0.5 max-w-xs truncate text-xs text-zinc-500">{ticket.subject}</p>
                  </td>
                  <td className="px-5 py-4">
                    <p className="text-zinc-200">{customerName ?? "Customer"}</p>
                    <p className="text-xs text-zinc-500">{customerEmail ?? ""}</p>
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
