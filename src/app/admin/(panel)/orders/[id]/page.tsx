import Link from "next/link";
import { notFound } from "next/navigation";
import { desc, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  orders,
  orderEvents,
  services,
  pricingPackages,
  invoices,
  payments,
  paymentEvidence,
  projects,
  subscriptions,
  user as users,
} from "@/lib/schema";
import { PageHeader, StatusBadge, Card } from "@/components/ui-blocks";
import { AdminOrderActions } from "@/components/admin/admin-order-actions";
import { PaymentActions } from "@/components/admin/payment-actions";
import { formatMoney, formatDateTime, formatDate, paymentTypeLabel } from "@/lib/format";

export const metadata = { title: "Order detail — Admin" };

export default async function AdminOrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const orderId = Number(id);
  if (!Number.isFinite(orderId)) notFound();

  const rows = await db
    .select({
      order: orders,
      serviceTitle: services.title,
      packageName: pricingPackages.name,
      userEmail: users.email,
    })
    .from(orders)
    .leftJoin(services, eq(orders.serviceId, services.id))
    .leftJoin(pricingPackages, eq(orders.packageId, pricingPackages.id))
    .leftJoin(users, eq(orders.userId, users.id))
    .where(eq(orders.id, orderId))
    .limit(1);

  const row = rows[0];
  if (!row) notFound();
  const { order } = row;

  const [events, orderInvoices, orderPayments, orderProjects, orderSubs] = await Promise.all([
    db.select().from(orderEvents).where(eq(orderEvents.orderId, order.id)).orderBy(desc(orderEvents.createdAt)),
    db.select().from(invoices).where(eq(invoices.orderId, order.id)),
    db.select().from(payments).where(eq(payments.orderId, order.id)).orderBy(desc(payments.createdAt)),
    db.select().from(projects).where(eq(projects.orderId, order.id)),
    db.select().from(subscriptions).where(eq(subscriptions.orderId, order.id)),
  ]);

  const orderPaymentIds = orderPayments.map((p) => p.id);
  const evidenceRows =
    orderPaymentIds.length > 0
      ? await db
          .select({
            id: paymentEvidence.id,
            paymentId: paymentEvidence.paymentId,
            fileName: paymentEvidence.fileName,
            createdAt: paymentEvidence.createdAt,
          })
          .from(paymentEvidence)
          .where(inArray(paymentEvidence.paymentId, orderPaymentIds))
          .orderBy(desc(paymentEvidence.createdAt))
      : [];
  const latestEvidence = new Map<number, (typeof evidenceRows)[number]>();
  for (const item of evidenceRows) {
    if (!latestEvidence.has(item.paymentId)) latestEvidence.set(item.paymentId, item);
  }

  return (
    <div>
      <Link href="/admin/orders" className="text-sm text-violet-300 hover:text-violet-200">
        ← Back to orders
      </Link>
      <div className="mt-4">
        <PageHeader
          title={order.orderNumber}
          description={`${order.customerName} · ${row.userEmail ?? order.guestEmail}`}
          action={<StatusBadge status={order.status} />}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">Order details</h2>
          <dl className="mt-4 space-y-3 text-sm">
            <Row label="Customer account" value={order.userId ? (row.userEmail ?? order.userId) : "Guest order"} />
            <Row label="Business" value={order.businessName || "—"} />
            <Row label="Country" value={order.country || "—"} />
            <Row label="Website" value={order.websiteUrl || "—"} />
            <Row label="Service" value={row.serviceTitle ?? "Custom"} />
            <Row label="Package" value={row.packageName ?? "Custom quotation"} />
            <Row label="Billing type" value={paymentTypeLabel(order.paymentType, order.billingInterval)} />
            <Row label="Base amount" value={formatMoney(order.setupAmountCents, order.currency)} />
            {order.recurringAmountCents > 0 && (
              <Row
                label="Recurring"
                value={`${formatMoney(order.recurringAmountCents, order.currency)} / ${order.billingInterval}`}
              />
            )}
            <Row
              label="Confirmed amount"
              value={
                order.confirmedAmountCents != null
                  ? formatMoney(order.confirmedAmountCents, order.currency)
                  : "Not confirmed"
              }
            />
            <Row label="Created" value={formatDateTime(order.createdAt)} />
          </dl>
        </Card>

        <Card>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">Customer requirements</h2>
          <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-zinc-300">{order.requirements}</p>
          {order.notes && (
            <>
              <h3 className="mt-5 text-xs font-semibold uppercase tracking-wider text-zinc-500">Customer notes</h3>
              <p className="mt-2 whitespace-pre-line text-sm text-zinc-400">{order.notes}</p>
            </>
          )}
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <AdminOrderActions
          order={{
            id: order.id,
            status: order.status,
            currency: order.currency,
            setupAmountCents: order.setupAmountCents,
            confirmedAmountCents: order.confirmedAmountCents,
            internalNotes: order.internalNotes,
            hasUser: Boolean(order.userId),
            hasRecurring: order.recurringAmountCents > 0,
          }}
        />

        <div className="space-y-6">
          <Card>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">Related records</h2>
            <ul className="mt-4 space-y-2 text-sm">
              {orderInvoices.map((inv) => (
                <li key={inv.id}>
                  <Link href={`/admin/invoices/${inv.id}`} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 p-3 transition hover:border-violet-500/40">
                    <span className="text-white">{inv.invoiceNumber}</span>
                    <span className="flex items-center gap-2 text-zinc-300">
                      {formatMoney(inv.totalCents, inv.currency)} <StatusBadge status={inv.status} />
                    </span>
                  </Link>
                </li>
              ))}
              {orderPayments.map((p) => {
                const evidence = latestEvidence.get(p.id);
                return (
                  <li key={p.id} className="space-y-2 rounded-xl border border-white/10 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-zinc-300">{p.transactionId}</span>
                      <span className="flex items-center gap-2 text-zinc-200">
                        {formatMoney(p.amountCents, p.currency)} <StatusBadge status={p.status} />
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      {evidence ? (
                        <Link
                          href={`/api/payments/evidence/${evidence.id}`}
                          target="_blank"
                          rel="noreferrer"
                          className="max-w-[220px] truncate text-xs text-violet-300 hover:text-violet-200"
                          title={evidence.fileName}
                        >
                          View uploaded evidence
                        </Link>
                      ) : (
                        <span className="text-xs text-zinc-500">No evidence uploaded</span>
                      )}
                      <PaymentActions
                        payment={{ id: p.id, status: p.status, transactionId: p.transactionId }}
                        compact
                      />
                    </div>
                  </li>
                );
              })}
              {orderProjects.map((p) => (
                <li key={p.id}>
                  <Link href={`/admin/projects/${p.id}`} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 p-3 transition hover:border-violet-500/40">
                    <span className="text-white">{p.title}</span>
                    <StatusBadge status={p.status} />
                  </Link>
                </li>
              ))}
              {orderSubs.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 p-3">
                  <span className="text-zinc-300">{s.subscriptionNumber}</span>
                  <StatusBadge status={s.status} />
                </li>
              ))}
              {orderInvoices.length + orderPayments.length + orderProjects.length + orderSubs.length === 0 && (
                <li className="text-zinc-500">No invoices, payments or projects yet.</li>
              )}
            </ul>
          </Card>

          <Card>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">Timeline</h2>
            <ol className="mt-4 space-y-4">
              {events.map((event) => (
                <li key={event.id} className="flex gap-3">
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-violet-500" />
                  <div>
                    <p className="text-sm text-zinc-200">{event.message || event.type.replace(/_/g, " ")}</p>
                    <p className="mt-0.5 text-xs text-zinc-500">
                      {formatDateTime(event.createdAt)} · {event.actorRole}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </Card>
        </div>
      </div>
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
