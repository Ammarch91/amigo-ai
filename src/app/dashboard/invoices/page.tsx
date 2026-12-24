import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { invoices, orders } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { PageHeader, StatusBadge, EmptyState } from "@/components/ui-blocks";
import { formatMoney, formatDate } from "@/lib/format";

export const metadata = { title: "My invoices" };

export default async function MyInvoicesPage() {
  const session = await getSession();
  const rows = await db
    .select({ invoice: invoices, orderNumber: orders.orderNumber })
    .from(invoices)
    .leftJoin(orders, eq(invoices.orderId, orders.id))
    .where(eq(invoices.userId, session!.user.id))
    .orderBy(desc(invoices.createdAt));

  return (
    <div>
      <PageHeader title="My invoices" description="Invoices issued to your account." />

      {rows.length === 0 ? (
        <EmptyState
          title="No invoices yet"
          description="Invoices are issued once we confirm your order scope and price."
        />
      ) : (
        <div className="brand-card overflow-x-auto">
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
      )}
    </div>
  );
}
