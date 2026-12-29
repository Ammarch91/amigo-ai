import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { invoices, orders } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { PageHeader, StatusBadge, EmptyState } from "@/components/ui-blocks";
import { formatMoney, formatDate } from "@/lib/format";
import { PAGE_SIZE, Pager, parsePage } from "@/components/pager";

export const metadata = { title: "My invoices" };

export default async function MyInvoicesPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const session = await getSession();
  const params = await searchParams;
  const page = parsePage(params.page);
  const where = eq(invoices.userId, session!.user.id);
  const [countRow] = await db.select({ count: sql<string>`count(*)` }).from(invoices).where(where);
  const total = Number(countRow?.count ?? 0);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const current = Math.min(page, totalPages);

  const rows = await db
    .select({ invoice: invoices, orderNumber: orders.orderNumber })
    .from(invoices)
    .leftJoin(orders, eq(invoices.orderId, orders.id))
    .where(where)
    .orderBy(desc(invoices.createdAt))
    .limit(PAGE_SIZE)
    .offset((current - 1) * PAGE_SIZE);

  return (
    <div>
      <PageHeader title="My invoices" description="Invoices issued to your account." />

      {rows.length === 0 ? (
        <EmptyState
          title="No invoices yet"
          description="Your subscription invoices from Stripe will appear here after your first charge."
        />
      ) : (
        <div className="brand-card">
          <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-white/10 text-xs uppercase tracking-wider text-zinc-500">
              <tr>
                <th className="px-5 py-3.5 font-medium">Invoice</th>
                <th className="px-5 py-3.5 font-medium">Order</th>
                <th className="px-5 py-3.5 font-medium">Issued</th>
                <th className="px-5 py-3.5 font-medium">Due</th>
                <th className="px-5 py-3.5 font-medium">Amount</th>
                <th className="px-5 py-3.5 font-medium">Status</th>
                <th className="px-5 py-3.5 font-medium">PDF</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {rows.map(({ invoice, orderNumber }) => (
                <tr key={invoice.id}>
                  <td className="px-5 py-4">
                    <Link
                      href={`/dashboard/invoices/${invoice.id}`}
                      className="font-medium text-violet-300 hover:text-violet-200"
                    >
                      {invoice.invoiceNumber}
                    </Link>
                  </td>
                  <td className="px-5 py-4 text-zinc-300">{orderNumber ?? "—"}</td>
                  <td className="px-5 py-4 text-zinc-400">{formatDate(invoice.issueDate)}</td>
                  <td className="px-5 py-4 text-zinc-400">{formatDate(invoice.dueDate)}</td>
                  <td className="px-5 py-4 text-zinc-200">
                    {formatMoney(invoice.totalCents, invoice.currency)}
                  </td>
                  <td className="px-5 py-4">
                    <StatusBadge status={invoice.status} />
                  </td>
                  <td className="px-5 py-4">
                    <a
                      href={`/api/invoices/${invoice.id}/pdf`}
                      className="text-sm text-violet-300 hover:text-violet-200"
                      target="_blank"
                      rel="noreferrer"
                    >
                      Download
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
          <Pager page={current} total={total} basePath="/dashboard/invoices" />
        </div>
      )}
    </div>
  );
}
