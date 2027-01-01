import Link from "next/link";
import { CheckCircle2, CreditCard } from "lucide-react";
import { Card, StatusBadge } from "@/components/ui-blocks";
import { formatMoney, formatDate } from "@/lib/format";

type PaymentInfo = {
  id: number;
  amountCents: number;
  currency: string;
  status: string;
  paymentReference: string | null;
  createdAt: Date | string;
  verifiedAt: Date | string | null;
};

const settled = ["paid", "refunded", "partially_refunded"];

type StripeInfo = { brand: string | null; last4: string | null };

function cardLabel(stripe: StripeInfo) {
  const brand = stripe.brand?.trim();
  const last4 = stripe.last4?.trim();
  if (brand && last4) return `${brand.charAt(0).toUpperCase()}${brand.slice(1)} •••• ${last4}`;
  if (last4) return `•••• ${last4}`;
  return "Card on file";
}

export function PaymentDetailsCard({
  payment,
  stripe,
  invoiceStatus,
  invoiceNumber,
  invoiceTotalCents,
  invoiceCurrency,
  invoiceIssueDate,
}: {
  payment: PaymentInfo | null;
  stripe?: StripeInfo | null;
  invoiceStatus?: string;
  invoiceNumber?: string;
  invoiceTotalCents?: number;
  invoiceCurrency?: string;
  invoiceIssueDate?: string | Date;
}) {
  if (!stripe) {
    return (
      <Card>
        <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">Payment details</h2>
        <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.02] p-4 text-sm text-zinc-400">
          <p className="font-medium text-white">No billing details on this invoice</p>
          <p className="mt-1">
            This invoice isn&apos;t linked to a Stripe subscription. If you need a receipt or have a
            question about it, contact support.
          </p>
        </div>
      </Card>
    );
  }

  const isPaid =
    invoiceStatus === "paid" || (payment ? settled.includes(payment.status) : false);
  const isRefunded =
    invoiceStatus === "refunded" ||
    invoiceStatus === "partially_refunded" ||
    (payment ? ["refunded", "partially_refunded"].includes(payment.status) : false);
  const amountCents = payment?.amountCents ?? invoiceTotalCents ?? 0;
  const currency = payment?.currency ?? invoiceCurrency ?? "USD";
  const reference = payment?.paymentReference ?? invoiceNumber ?? "—";
  const billedOn = payment?.createdAt ?? invoiceIssueDate ?? null;
  const badgeStatus = payment?.status ?? invoiceStatus ?? "unpaid";

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">Payment details</h2>
          <p className="mt-1 text-xs text-zinc-500">Billed automatically through Stripe.</p>
        </div>
        <StatusBadge status={badgeStatus} />
      </div>

      <div className="mt-5 rounded-xl border border-white/10 bg-white/[0.02] p-4">
        <p className="text-xs uppercase tracking-wider text-zinc-500">Amount due</p>
        <p className="mt-1 text-2xl font-semibold text-white">{formatMoney(amountCents, currency)}</p>
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-zinc-500">Invoice reference</dt>
            <dd className="mt-0.5 font-medium text-zinc-200">{reference}</dd>
          </div>
          {billedOn && (
            <div>
              <dt className="text-zinc-500">{isPaid ? "Billed" : "Issued"}</dt>
              <dd className="mt-0.5 text-zinc-200">{formatDate(billedOn)}</dd>
            </div>
          )}
          <div>
            <dt className="text-zinc-500">Payment method</dt>
            <dd className="mt-0.5 flex items-center gap-1.5 text-zinc-200">
              <CreditCard className="h-3.5 w-3.5 text-emerald-300" />
              {cardLabel(stripe)}
            </dd>
          </div>
          {isPaid && payment?.verifiedAt && (
            <div>
              <dt className="text-zinc-500">Paid</dt>
              <dd className="mt-0.5 text-zinc-200">{formatDate(payment.verifiedAt)}</dd>
            </div>
          )}
        </dl>
      </div>

      <div className="mt-5">
        <h3 className="text-sm font-medium text-zinc-300">How this is billed</h3>
        <p className="mt-2 text-sm leading-relaxed text-zinc-400">
          This invoice is charged automatically to your saved card through Stripe. No manual
          payment, bank transfer or receipt upload is needed — your subscription renews
          automatically each billing period.
        </p>
      </div>

      {isRefunded ? (
        <p className="mt-5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">
          This payment has been marked as {badgeStatus.replace(/_/g, " ")}.
        </p>
      ) : isPaid ? (
        <div className="mt-5 flex items-start gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-200">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <p>Payment received. Your subscription is active and renews automatically.</p>
        </div>
      ) : (
        <div className="mt-5 space-y-3">
          <p className="rounded-xl border border-orange-500/30 bg-orange-500/10 p-4 text-sm text-orange-200">
            We couldn&apos;t charge your saved card. Update your payment method and Stripe will
            retry the payment automatically.
          </p>
          <Link href="/dashboard/payment-method" className="brand-btn-primary">
            <CreditCard className="h-4 w-4" /> Update payment method
          </Link>
        </div>
      )}
    </Card>
  );
}
