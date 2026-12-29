import Link from "next/link";
import { notFound } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { invoices, invoiceItems, payments, paymentEvidence, subscriptions } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { PageHeader, StatusBadge, Card } from "@/components/ui-blocks";
import { PaymentDetailsCard } from "@/components/dashboard/payment-details-card";
import { formatMoney, formatDate } from "@/lib/format";

export const metadata = { title: "Invoice" };

export default async function InvoiceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getSession();
  const invoiceId = Number(id);
  if (!Number.isFinite(invoiceId)) notFound();

  const rows = await db.select().from(invoices).where(eq(invoices.id, invoiceId)).limit(1);
  const invoice = rows[0];
  if (!invoice || invoice.userId !== session!.user.id) notFound();

  const items = await db.select().from(invoiceItems).where(eq(invoiceItems.invoiceId, invoice.id));
  const paymentRows = await db
    .select()
    .from(payments)
    .where(eq(payments.invoiceId, invoice.id))
    .orderBy(desc(payments.createdAt))
    .limit(1);
  const payment = paymentRows[0] ?? null;
  const evidence = payment
    ? await db
        .select({
          id: paymentEvidence.id,
          fileName: paymentEvidence.fileName,
          sizeBytes: paymentEvidence.sizeBytes,
          createdAt: paymentEvidence.createdAt,
        })
        .from(paymentEvidence)
        .where(eq(paymentEvidence.paymentId, payment.id))
        .orderBy(desc(paymentEvidence.createdAt))
    : [];
  const settings = await getSettings();

  let stripe: { brand: string | null; last4: string | null } | null = null;
  if (invoice.subscriptionId) {
    const subRows = await db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.id, invoice.subscriptionId))
      .limit(1);
    const sub = subRows[0];
    if (sub && (sub.stripeSubscriptionId || sub.collectionMode === "stripe")) {
      stripe = { brand: sub.paymentMethodBrand, last4: sub.paymentMethodLast4 };
    }
  }
  if (!stripe) {
    const looksStripe =
      payment?.provider === "stripe" ||
      invoice.notes.toLowerCase().includes("stripe subscription invoice");
    if (looksStripe) stripe = { brand: null, last4: null };
  }

  return (
    <div>
      <Link href="/dashboard/invoices" className="text-sm text-violet-300 hover:text-violet-200">
        ← Back to invoices
      </Link>
      <div className="mt-4">
        <PageHeader
          title={invoice.invoiceNumber}
          description={`Issued ${formatDate(invoice.issueDate)} · Due ${formatDate(invoice.dueDate)}`}
          action={
            <a
              href={`/api/invoices/${invoice.id}/pdf`}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2.5 text-sm font-medium text-white"
              target="_blank"
              rel="noreferrer"
            >
              Download PDF
            </a>
          }
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">Line items</h2>
            <StatusBadge status={invoice.status} />
          </div>
          <table className="mt-4 w-full text-left text-sm">
            <thead className="border-b border-white/10 text-xs uppercase tracking-wider text-zinc-500">
              <tr>
                <th className="py-2.5 font-medium">Description</th>
                <th className="py-2.5 text-center font-medium">Qty</th>
                <th className="py-2.5 text-right font-medium">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {items.map((item) => (
                <tr key={item.id}>
                  <td className="py-3 text-zinc-200">{item.description}</td>
                  <td className="py-3 text-center text-zinc-400">{item.quantity}</td>
                  <td className="py-3 text-right text-zinc-200">
                    {formatMoney(item.amountCents, invoice.currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <dl className="mt-5 space-y-2 border-t border-white/10 pt-4 text-sm">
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
            <div className="flex justify-between text-base font-semibold">
              <dt className="text-white">Total</dt>
              <dd className="text-white">{formatMoney(invoice.totalCents, invoice.currency)}</dd>
            </div>
          </dl>
        </Card>

        <div className="space-y-6">
          <PaymentDetailsCard
            payment={
              payment
                ? {
                    id: payment.id,
                    amountCents: payment.amountCents,
                    currency: payment.currency,
                    status: payment.status,
                    paymentReference: payment.paymentReference,
                    createdAt: payment.createdAt,
                    verifiedAt: payment.verifiedAt,
                  }
                : null
            }
            instructions={invoice.paymentInstructions}
            payoneer={{
              enabled: settings.payoneer.enabled,
              accountName: settings.payoneer.accountName,
              accountEmail: settings.payoneer.accountEmail,
              paymentLink: settings.payoneer.paymentLink,
              paymentInstructions: settings.payoneer.paymentInstructions,
            }}
            evidence={evidence}
            stripe={stripe}
            invoiceStatus={invoice.status}
            invoiceNumber={invoice.invoiceNumber}
            invoiceTotalCents={invoice.totalCents}
            invoiceCurrency={invoice.currency}
            invoiceIssueDate={invoice.issueDate}
          />
          {invoice.notes && (
            <Card>
              <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">Notes</h2>
              <p className="mt-3 whitespace-pre-line text-sm text-zinc-300">{invoice.notes}</p>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
