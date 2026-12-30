import { notFound } from "next/navigation";
import { asc, desc, eq } from "drizzle-orm";
import { Download, Receipt } from "lucide-react";
import { db } from "@/lib/db";
import { invoices, invoiceItems, payments, user as users } from "@/lib/schema";
import { BackLink, PageHeader, SectionHeader, StatusBadge, Card } from "@/components/ui-blocks";
import { formatMoney, formatDate, formatDateTime } from "@/lib/format";
import { InvoiceStatusActions } from "@/components/admin/invoice-status-actions";
import { PaymentActions } from "@/components/admin/payment-actions";

export const metadata = { title: "Invoice — Admin" };

export default async function AdminInvoiceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const invoiceId = Number(id);
  if (!Number.isFinite(invoiceId)) notFound();

  const rows = await db
    .select({ invoice: invoices, customerEmail: users.email, customerName: users.name })
    .from(invoices)
    .leftJoin(users, eq(invoices.userId, users.id))
    .where(eq(invoices.id, invoiceId))
    .limit(1);
  const row = rows[0];
  if (!row) notFound();
  const { invoice } = row;

  const [items, relatedPayments] = await Promise.all([
    db.select().from(invoiceItems).where(eq(invoiceItems.invoiceId, invoice.id)).orderBy(asc(invoiceItems.id)),
    db.select().from(payments).where(eq(payments.invoiceId, invoice.id)).orderBy(desc(payments.createdAt)),
  ]);

  return (
    <div>
      <div className="mb-4">
        <BackLink href="/admin/invoices">Back to invoices</BackLink>
      </div>
      <PageHeader
        eyebrow="Invoice"
        title={invoice.invoiceNumber}
        icon={<Receipt className="h-5 w-5" aria-hidden="true" />}
        description={`${invoice.billingName || row.customerName || "Customer"} · ${invoice.billingEmail || row.customerEmail || ""}`}
        action={
          <>
            <StatusBadge status={invoice.status} />
            <a
              href={`/api/invoices/${invoice.id}/pdf`}
              target="_blank"
              rel="noreferrer"
              className="brand-btn-secondary"
            >
              <Download className="h-4 w-4" aria-hidden="true" /> Download PDF
            </a>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <SectionHeader title="Line items" />
          <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-white/10 text-[11px] uppercase tracking-[0.12em] text-zinc-500">
              <tr>
                <th className="py-2.5 font-medium">Description</th>
                <th className="py-2.5 text-center font-medium">Qty</th>
                <th className="py-2.5 text-right font-medium">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {items.map((item) => (
                <tr key={item.id}>
                  <td className="py-3 text-zinc-200">{item.description}</td>
                  <td className="py-3 text-center text-zinc-400">{item.quantity}</td>
                  <td className="whitespace-nowrap py-3 text-right tabular-nums text-zinc-200">{formatMoney(item.amountCents, invoice.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
          <dl className="mt-4 space-y-2.5 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4 text-sm">
            <div className="flex justify-between">
              <dt className="text-zinc-400">Subtotal</dt>
              <dd className="text-zinc-200">{formatMoney(invoice.subtotalCents, invoice.currency)}</dd>
            </div>
            {invoice.taxCents > 0 && (
              <div className="flex justify-between">
                <dt className="text-zinc-400">Tax</dt>
                <dd className="text-zinc-200">{formatMoney(invoice.taxCents, invoice.currency)}</dd>
              </div>
            )}
            <div className="flex justify-between font-semibold">
              <dt className="text-white">Total</dt>
              <dd className="text-white">{formatMoney(invoice.totalCents, invoice.currency)}</dd>
            </div>
          </dl>
          <div className="mt-4 space-y-1 text-xs text-zinc-500">
            <p>Issued {formatDate(invoice.issueDate)} · Due {formatDate(invoice.dueDate)}</p>
            {invoice.paidAt && <p>Paid {formatDateTime(invoice.paidAt)}</p>}
          </div>
        </Card>

        <div className="space-y-6">
          <InvoiceStatusActions
            invoiceId={invoice.id}
            status={invoice.status}
            dueDate={invoice.dueDate}
            paymentInstructions={invoice.paymentInstructions}
          />

          <Card>
            <SectionHeader title="Payments" />
            <ul className="space-y-3">
              {relatedPayments.map((p) => (
                <li key={p.id} className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3.5">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm text-white">{p.transactionId}</p>
                    <StatusBadge status={p.status} />
                  </div>
                  <p className="mt-1 text-xs text-zinc-500">
                    {formatMoney(p.amountCents, p.currency)} · Ref {p.paymentReference ?? "—"}
                  </p>
                  <div className="mt-2">
                    <PaymentActions payment={{ id: p.id, status: p.status, transactionId: p.transactionId }} compact />
                  </div>
                </li>
              ))}
              {relatedPayments.length === 0 && (
                <li className="text-sm text-zinc-500">
                  No payment is linked to this invoice yet. Stripe subscription invoices are recorded automatically; for manual payments, verify the transfer first.
                </li>
              )}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
