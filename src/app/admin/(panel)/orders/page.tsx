import Link from "next/link";
import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { orders, services, pricingPackages, user as users } from "@/lib/schema";
import { PageHeader, StatusBadge, EmptyState } from "@/components/ui-blocks";
import { formatMoney, formatDate, paymentTypeLabel } from "@/lib/format";
import { PAGE_SIZE, Pager, parsePage } from "@/components/pager";

export const metadata = { title: "Orders — Admin" };

const STATUSES = [
  "new",
  "under_review",
  "awaiting_payment",
  "paid",
  "in_progress",
  "waiting_for_client",
  "completed",
  "cancelled",
  "refunded",
];

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string; page?: string }>;
}) {
  const params = await searchParams;
  const status = params.status && STATUSES.includes(params.status) ? params.status : null;
  const q = params.q?.trim() ?? "";

  const conditions = [];
  if (status) conditions.push(eq(orders.status, status));
  if (q) {
    const like = `%${q.toLowerCase()}%`;
    conditions.push(
      sql`(lower(${orders.orderNumber}) like ${like} or lower(${orders.guestEmail}) like ${like} or lower(${orders.customerName}) like ${like} or lower(coalesce(${orders.businessName}, '')) like ${like})`,
    );
  }

  const page = parsePage(params.page);
  const where = conditions.length ? and(...conditions) : undefined;
  const [countRow] = await db
    .select({ count: sql<string>`count(*)` })
    .from(orders)
    .where(where);
  const total = Number(countRow?.count ?? 0);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const current = Math.min(page, totalPages);

  const rows = await db
    .select({
      order: orders,
      serviceTitle: services.title,
      packageName: pricingPackages.name,
      customerEmail: users.email,
    })
    .from(orders)
    .leftJoin(services, eq(orders.serviceId, services.id))
    .leftJoin(pricingPackages, eq(orders.packageId, pricingPackages.id))
    .leftJoin(users, eq(orders.userId, users.id))
    .where(where)
    .orderBy(desc(orders.createdAt))
    .limit(PAGE_SIZE)
    .offset((current - 1) * PAGE_SIZE);

  return (
    <div>
      <PageHeader title="Orders" description="Review, scope and manage every customer order." />

      <form className="mb-5 flex flex-wrap items-center gap-3" action="/admin/orders">
        <input
          name="q"
          defaultValue={q}
          placeholder="Search order number, customer or email"
          className="min-w-[240px] flex-1 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500"
        />
        <select
          name="status"
          defaultValue={status ?? ""}
          className="rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white outline-none focus:border-violet-500"
        >
          <option value="">All statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>{s.replace(/_/g, " ")}</option>
          ))}
        </select>
        <button
          type="submit"
          className="rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2.5 text-sm font-medium text-white"
        >
          Filter
        </button>
      </form>

      {rows.length === 0 ? (
        <EmptyState title="No orders found" description="Try a different search or status filter." />
      ) : (
        <div className="brand-card">
          <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="border-b border-white/10 text-xs uppercase tracking-wider text-zinc-500">
              <tr>
                <th className="px-5 py-3.5 font-medium">Order</th>
                <th className="px-5 py-3.5 font-medium">Customer</th>
                <th className="px-5 py-3.5 font-medium">Service</th>
                <th className="px-5 py-3.5 font-medium">Billing</th>
                <th className="px-5 py-3.5 font-medium">Amount</th>
                <th className="px-5 py-3.5 font-medium">Date</th>
                <th className="px-5 py-3.5 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {rows.map(({ order, serviceTitle }) => (
                <tr key={order.id} className="transition hover:bg-white/[0.02]">
                  <td className="px-5 py-4">
                    <Link href={`/admin/orders/${order.id}`} className="font-medium text-violet-300 hover:text-violet-200">
                      {order.orderNumber}
                    </Link>
                  </td>
                  <td className="px-5 py-4">
                    <p className="text-zinc-200">{order.customerName}</p>
                    <p className="text-xs text-zinc-500">{order.guestEmail}</p>
                  </td>
                  <td className="px-5 py-4 text-zinc-300">{serviceTitle ?? "Custom"}</td>
                  <td className="px-5 py-4 text-zinc-400">{paymentTypeLabel(order.paymentType, order.billingInterval)}</td>
                  <td className="px-5 py-4 text-zinc-200">
                    {order.paymentType === "custom_quote"
                      ? "Pending quote"
                      : formatMoney(order.confirmedAmountCents ?? order.setupAmountCents, order.currency)}
                  </td>
                  <td className="px-5 py-4 text-zinc-400">{formatDate(order.createdAt)}</td>
                  <td className="px-5 py-4"><StatusBadge status={order.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
          <Pager page={current} total={total} basePath="/admin/orders" query={{ status: status ?? "", q }} />
        </div>
      )}
    </div>
  );
}
