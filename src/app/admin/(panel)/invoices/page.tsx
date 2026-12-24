import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { invoices, orders, user as users } from "@/lib/schema";
import { PageHeader, StatusBadge, EmptyState } from "@/components/ui-blocks";
import { formatMoney, formatDate } from "@/lib/format";
import { InvoiceCreateForm } from "@/components/admin/invoice-create-form";
import { PAGE_SIZE, Pager, parsePage } from "@/components/pager";

export const metadata = { title: "Invoices — Admin" };

export default async function AdminInvoicesPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const params = await searchParams;
  const page = parsePage(params.page);
  const [countRow] = await db.select({ count: sql<string>`count(*)` }).from(invoices);
  const total = Number(countRow?.count ?? 0);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const current = Math.min(page, totalPages);

  const [rows, customers, orderOptions] = await Promise.all([
    db
      .select({
        invoice: invoices,
        orderNumber: orders.orderNumber,
        customerName: users.name,
        customerEmail: users.email,
      })
      .from(invoices)
      .leftJoin(orders, eq(invoices.orderId, orders.id))
      .leftJoin(users, eq(invoices.userId, users.id))
      .orderBy(desc(invoices.createdAt))
      .limit(PAGE_SIZE)
      .offset((current - 1) * PAGE_SIZE),
    db.select().from(users).where(eq(users.role, "customer")).orderBy(desc(users.createdAt)),
    db.select({ id: orders.id, orderNumber: orders.orderNumber, customerName: orders.customerName }).from(orders).orderBy(desc(orders.createdAt)).limit(100),
  ]);

  return (
    <div>
      <PageHeader
        title="Invoices"
        description="Generate and track invoices. Marking an invoice paid here does not record a payment — verify the payment in Payoneer first."
        action={
          <InvoiceCreateForm
            customers={customers.map((c) => ({ id: c.id, label: `${c.name} (${c.email})` }))}
            orders={orderOptions.map((o) => ({ id: String(o.id), label: `${o.orderNumber} — ${o.customerName}` }))}
          />
        }
      />

      {rows.length === 0 ? (
        <EmptyState title="No invoices yet" description="Create an invoice or issue one from an order." />
      ) : (
        <div className="brand-card">
          <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="border-b border-white/10 text-xs uppercase tracking-wider text-zinc-500">
              <tr>
                <th className="px-4 py-3.5 font-medium">Invoice</th>
                <th className="px-4 py-3.5 font-medium">Customer</th>
                <th className="px-4 py-3.5 font-medium">Order</th>
                <th className="px-4 py-3.5 font-medium">Issued</th>
                <th className="px-4 py-3.5 font-medium">Due</th>
                <th className="px-4 py-3.5 font-medium">Total</th>
                <th className="px-4 py-3.5 font-medium">Status</th>
                <th className="px-4 py-3.5 font-medium">PDF</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {rows.map(({ invoice, orderNumber }) => (
                <tr key={invoice.id}>
                  <td className="px-4 py-4">
                    <Link href={`/admin/invoices/${invoice.id}`} className="font-medium text-violet-300 hover:text-violet-200">
                      {invoice.invoiceNumber}
                    </Link>
                  </td>
                  <td className="px-4 py-4">
                    <p className="text-zinc-200">{invoice.billingName || "—"}</p>
                    <p className="text-xs text-zinc-500">{invoice.billingEmail}</p>
                  </td>
                  <td className="px-4 py-4 text-zinc-400">{orderNumber ?? "—"}</td>
                  <td className="px-4 py-4 text-zinc-400">{formatDate(invoice.issueDate)}</td>
                  <td className="px-4 py-4 text-zinc-400">{formatDate(invoice.dueDate)}</td>
                  <td className="px-4 py-4 text-zinc-200">{formatMoney(invoice.totalCents, invoice.currency)}</td>
                  <td className="px-4 py-4"><StatusBadge status={invoice.status} /></td>
                  <td className="px-4 py-4">
                    <a href={`/api/invoices/${invoice.id}/pdf`} target="_blank" rel="noreferrer" className="text-violet-300 hover:text-violet-200">
                      PDF
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
          <Pager page={current} total={total} basePath="/admin/invoices" />
        </div>
      )}
    </div>
  );
}
