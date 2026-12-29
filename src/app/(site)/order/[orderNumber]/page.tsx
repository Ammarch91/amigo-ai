import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, Clock } from "lucide-react";
import { db } from "@/lib/db";
import { eq } from "drizzle-orm";
import { orders, services, pricingPackages } from "@/lib/schema";
import { formatMoney, paymentTypeLabel } from "@/lib/format";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Order confirmation" };

type Props = { params: Promise<{ orderNumber: string }> };

export default async function OrderConfirmationPage({ params }: Props) {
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

  if (!row) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-24 text-center">
        <h1 className="text-3xl font-bold text-white">Order not found</h1>
        <p className="mt-3 text-zinc-400">
          We could not find an order with that reference.
        </p>
      </div>
    );
  }

  const { order } = row;
  const ownedByUser = session?.user?.id && order.userId === session.user.id;
  const guestEmailMatch =
    !order.userId && session?.user?.email?.toLowerCase() === order.guestEmail.toLowerCase();

  if (!ownedByUser && !guestEmailMatch) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-24 text-center">
        <h1 className="text-3xl font-bold text-white">Order not found</h1>
        <p className="mt-3 text-zinc-400">
          Sign in with the email used for this order to view it.
        </p>
        <Link
          href="/auth/sign-in"
          className="mt-6 inline-flex rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-5 py-2.5 text-sm font-medium text-white"
        >
          Sign in
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <div className="brand-card p-8">
        <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300">
          <CheckCircle2 className="h-6 w-6" />
        </span>
        <h1 className="mt-5 text-3xl font-bold tracking-tight text-white">
          Order received
        </h1>
        <p className="mt-3 text-zinc-400">
          Thanks {order.customerName}. We have your order and will review the
          scope before issuing a payment request.
        </p>

        <dl className="mt-8 grid gap-4 sm:grid-cols-2">
          <Row label="Order number" value={order.orderNumber} />
          <Row label="Status" value={order.status.replace(/_/g, " ")} />
          <Row label="Service" value={row.serviceTitle ?? "Custom quotation"} />
          <Row label="Package" value={row.packageName ?? "To be quoted"} />
          <Row label="Billing" value={paymentTypeLabel(order.paymentType, order.billingInterval)} />
          <Row
            label="Amount after approval"
            value={
              order.paymentType === "custom_quote"
                ? "Pending quotation"
                : formatMoney(order.setupAmountCents, order.currency)
            }
          />
          {order.recurringAmountCents > 0 && (
            <Row
              label="Recurring amount"
              value={`${formatMoney(order.recurringAmountCents, order.currency)} / ${order.billingInterval ?? "month"}`}
            />
          )}
        </dl>

        <div className="mt-8 flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.02] p-4 text-sm text-zinc-400">
          <Clock className="mt-0.5 h-4 w-4 shrink-0 text-violet-300" />
          <p>
            No payment has been taken yet. Once we confirm the scope you will
            receive a Payoneer payment reference and instructions.
          </p>
        </div>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link
            href={`/dashboard/orders/${order.orderNumber}`}
            className="inline-flex items-center justify-center rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-5 py-2.5 text-sm font-medium text-white transition hover:opacity-90"
          >
            Track this order
          </Link>
          <Link
            href="/dashboard"
            className="inline-flex items-center justify-center rounded-xl border border-white/15 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-white/5"
          >
            Go to dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wider text-zinc-500">{label}</dt>
      <dd className="mt-1 text-sm capitalize text-white">{value}</dd>
    </div>
  );
}
