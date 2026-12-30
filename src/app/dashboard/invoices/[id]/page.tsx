import { notFound } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { Download, Receipt } from "lucide-react";
import { db } from "@/lib/db";
import { invoices, invoiceItems, payments, paymentEvidence, subscriptions } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { BackLink, PageHeader, SectionHeader, StatusBadge, Card } from "@/components/ui-blocks";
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
      <div className="mb-4">
        <BackLink href="/dashboard/invoices">Back to invoices</BackLink>
      </div>
      <PageHeader
        eyebrow="Invoice"
        title={invoice.invoiceNumber}
        icon={<Receipt className="h-5 w-5" aria-hidden="true" />}
        description={`Issued ${formatDate(invoice.issueDate)} · Due ${formatDate(invoice.dueDate)}`}
        action={<StatusBadge status={invoice.status} />}
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <Card>
          <SectionHeader
            title="Line items"
            action={
              <a
                href={`/api/invoices/${invoice.id}/pdf`}
                className="brand-btn-secondary py-2"
                target="_blank"
                rel="noreferrer"
              >
                <Download className="h-4 w-4" aria-hidden="true" /> Download PDF
              </a>
            }
          />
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
                    <td className="whitespace-nowrap py-3 text-right tabular-nums text-zinc-200">
                      {formatMoney(item.amountCents, invoice.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <dl className="mt-5 space-y-2.5 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4 text-sm">
            <div className="flex justify-between">
              <dt className="text-zinc-400">Subtotal</dt>
              <dd className="tabular-nums text-zinc-200">
                {formatMoney(invoice.subtotalCents, invoice.currency)}
              </dd>
            </div>
            {invoice.taxCents > 0 && (
              <div className="flex justify-between">
                <dt className="text-zinc-400">Tax</dt>
                <dd className="tabular-nums text-zinc-200">
                  {formatMoney(invoice.taxCents, invoice.currency)}
                </dd>
              </div>
            )}
            <div className="flex justify-between border-t border-white/10 pt-2.5 text-base font-semibold">
              <dt className="text-white">Total</dt>
              <dd className="tabular-nums text-white">
                {formatMoney(invoice.totalCents, invoice.currency)}
              </dd>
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
              paymentLink:
                settings.payoneer.mode === "payment_link" ? settings.payoneer.paymentLink : "",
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
              <SectionHeader title="Notes" />
              <p className="whitespace-pre-line text-sm text-zinc-300">{invoice.notes}</p>
            </Card>
          )}
          {settings.invoiceTerms && (
            <Card>
              <SectionHeader title="Terms" />
              <p className="whitespace-pre-line text-sm text-zinc-400">{settings.invoiceTerms}</p>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
