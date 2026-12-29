import Link from "next/link";
import { notFound } from "next/navigation";
import { desc, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  orderEvents,
  orders,
  services,
  pricingPackages,
  invoices,
  payments,
  paymentEvidence,
  projects,
} from "@/lib/schema";
import { getSession } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { PageHeader, StatusBadge, Card } from "@/components/ui-blocks";
import { PaymentDetailsCard } from "@/components/dashboard/payment-details-card";
import { formatMoney, formatDate, paymentTypeLabel } from "@/lib/format";

export const metadata = { title: "Order details" };

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ orderNumber: string }>;
}) {
  const { orderNumber } = await params;
  const session = await getSession();

  const rows = await db
    .select({
      order: orders,
      serviceTitle: services.title,
      packageName: pricingPackages.name,
    })
    .from(orders)
    .leftJoin(services, eq(orders.serviceId, services.id))
    .leftJoin(pricingPackages, eq(orders.packageId, pricingPackages.id))
    .where(eq(orders.orderNumber, orderNumber))
    .limit(1);

  const row = rows[0];
  if (!row || row.order.userId !== session!.user.id) notFound();
  const { order } = row;

  const [events, orderInvoices, orderPayments, orderProjects, settings] = await Promise.all([
    db.select().from(orderEvents).where(eq(orderEvents.orderId, order.id)).orderBy(desc(orderEvents.createdAt)),
    db.select().from(invoices).where(eq(invoices.orderId, order.id)),
    db.select().from(payments).where(eq(payments.orderId, order.id)).orderBy(desc(payments.createdAt)),
    db.select().from(projects).where(eq(projects.orderId, order.id)),
    getSettings(),
  ]);

  const paymentIds = orderPayments.map((p) => p.id);
  const evidenceRows =
    paymentIds.length > 0
      ? await db
          .select({
            id: paymentEvidence.id,
            paymentId: paymentEvidence.paymentId,
            fileName: paymentEvidence.fileName,
            sizeBytes: paymentEvidence.sizeBytes,
            createdAt: paymentEvidence.createdAt,
          })
          .from(paymentEvidence)
          .where(inArray(paymentEvidence.paymentId, paymentIds))
          .orderBy(desc(paymentEvidence.createdAt))
      : [];

  const activePayment =
    orderPayments.find((p) => ["pending", "awaiting_verification", "processing"].includes(p.status)) ??
    orderPayments[0] ??
    null;
  const activeEvidence = activePayment
    ? evidenceRows.filter((row) => row.paymentId === activePayment.id)
    : [];
  const activeInvoice = activePayment?.invoiceId
    ? orderInvoices.find((inv) => inv.id === activePayment.invoiceId)
    : null;

  return (
    <div>
      <Link href="/dashboard/orders" className="text-sm text-violet-300 hover:text-violet-200">
        ← Back to orders
      </Link>
      <div className="mt-4">
        <PageHeader
          title={order.orderNumber}
          description={`${row.serviceTitle ?? "Custom"} · ${row.packageName ?? "Custom quote"}`}
          action={<StatusBadge status={order.status} />}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">Summary</h2>
          <dl className="mt-4 space-y-3 text-sm">
            <Row label="Placed" value={formatDate(order.createdAt)} />
            <Row label="Billing" value={paymentTypeLabel(order.paymentType, order.billingInterval)} />
            <Row
              label="Amount after approval"
              value={
                order.confirmedAmountCents != null
                  ? formatMoney(order.confirmedAmountCents, order.currency)
                  : order.paymentType === "custom_quote"
                    ? "Pending quotation"
                    : formatMoney(order.setupAmountCents, order.currency)
              }
            />
            {order.recurringAmountCents > 0 && (
              <Row
                label="Recurring"
                value={`${formatMoney(order.recurringAmountCents, order.currency)} / ${order.billingInterval ?? "month"}`}
              />
            )}
            <Row label="Business" value={order.businessName || "—"} />
            <Row label="Country" value={order.country || "—"} />
            <Row label="Website" value={order.websiteUrl || "—"} />
          </dl>
        </Card>

        <Card>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
            Your requirements
          </h2>
          <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-zinc-300">
            {order.requirements}
          </p>
          {order.notes && (
            <>
              <h3 className="mt-5 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                Additional notes
              </h3>
              <p className="mt-2 whitespace-pre-line text-sm text-zinc-400">{order.notes}</p>
            </>
          )}
        </Card>
      </div>

      <div className="mt-6">
        <PaymentDetailsCard
          payment={
            activePayment
              ? {
                  id: activePayment.id,
                  amountCents: activePayment.amountCents,
                  currency: activePayment.currency,
                  status: activePayment.status,
                  paymentReference: activePayment.paymentReference,
                  createdAt: activePayment.createdAt,
                  verifiedAt: activePayment.verifiedAt,
                }
              : null
          }
          instructions={activeInvoice?.paymentInstructions}
          payoneer={{
            enabled: settings.payoneer.enabled,
            accountName: settings.payoneer.accountName,
            accountEmail: settings.payoneer.accountEmail,
            paymentLink: settings.payoneer.paymentLink,
            paymentInstructions: settings.payoneer.paymentInstructions,
          }}
          evidence={activeEvidence}
        />
      </div>

      {(orderInvoices.length > 0 || orderPayments.length > 0) && (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <Card>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">Invoices</h2>
            <ul className="mt-4 space-y-3 text-sm">
              {orderInvoices.map((inv) => (
                <li key={inv.id}>
                  <Link
                    href={`/dashboard/invoices/${inv.id}`}
                    className="flex items-center justify-between gap-3 rounded-xl border border-white/10 p-3.5 transition hover:border-violet-500/40"
                  >
                    <div>
                      <p className="font-medium text-white">{inv.invoiceNumber}</p>
                      <p className="text-xs text-zinc-500">Due {formatDate(inv.dueDate)}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-zinc-200">{formatMoney(inv.totalCents, inv.currency)}</span>
                      <StatusBadge status={inv.status} />
                    </div>
                  </Link>
                </li>
              ))}
              {orderInvoices.length === 0 && (
                <p className="text-sm text-zinc-500">No invoice has been issued yet.</p>
              )}
            </ul>
          </Card>
          <Card>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">Payments</h2>
            <ul className="mt-4 space-y-3 text-sm">
              {orderPayments.map((p) => (
                <li key={p.id} className="rounded-xl border border-white/10 p-3.5">
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-medium text-white">{formatMoney(p.amountCents, p.currency)}</p>
                    <StatusBadge status={p.status} />
                  </div>
                  <p className="mt-1 text-xs text-zinc-500">
                    Ref {p.paymentReference ?? "—"} · {formatDate(p.createdAt)}
                  </p>
                </li>
              ))}
              {orderPayments.length === 0 && (
                <p className="text-sm text-zinc-500">No payments recorded yet.</p>
              )}
            </ul>
          </Card>
        </div>
      )}

      {orderProjects.length > 0 && (
        <Card className="mt-6">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">Project progress</h2>
          <ul className="mt-4 space-y-3">
            {orderProjects.map((project) => (
              <li key={project.id} className="rounded-xl border border-white/10 p-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-medium text-white">{project.title}</p>
                  <StatusBadge status={project.status} />
                </div>
                <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500"
                    style={{ width: `${project.progress}%` }}
                  />
                </div>
                <p className="mt-2 text-xs text-zinc-500">{project.progress}% complete</p>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card className="mt-6">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">Timeline</h2>
        <ol className="mt-4 space-y-4">
          {events.map((event) => (
            <li key={event.id} className="flex gap-3">
              <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-violet-500" />
              <div>
                <p className="text-sm text-zinc-200">{event.message || event.type.replace(/_/g, " ")}</p>
                <p className="mt-0.5 text-xs text-zinc-500">
                  {formatDate(event.createdAt)} · {event.actorRole}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </Card>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-zinc-500">{label}</dt>
      <dd className="text-right capitalize text-zinc-200">{value}</dd>
    </div>
  );
}
