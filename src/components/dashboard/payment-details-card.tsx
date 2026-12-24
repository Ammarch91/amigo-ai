import Link from "next/link";
import { CheckCircle2, FileText, Receipt } from "lucide-react";
import { Card, StatusBadge } from "@/components/ui-blocks";
import { formatMoney, formatDate } from "@/lib/format";
import { PaymentEvidenceForm } from "@/components/dashboard/payment-evidence-form";

type PaymentInfo = {
  id: number;
  amountCents: number;
  currency: string;
  status: string;
  paymentReference: string | null;
  createdAt: Date | string;
  verifiedAt: Date | string | null;
};

type EvidenceInfo = {
  id: number;
  fileName: string;
  sizeBytes: number;
  createdAt: Date | string;
};

type PayoneerInfo = {
  enabled: boolean;
  accountName: string;
  accountEmail: string;
  paymentLink: string;
  paymentInstructions: string;
};

function fileSize(bytes: number) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

const settled = ["paid", "refunded", "partially_refunded"];

export function PaymentDetailsCard({
  payment,
  instructions,
  payoneer,
  evidence,
}: {
  payment: PaymentInfo | null;
  instructions?: string | null;
  payoneer: PayoneerInfo;
  evidence: EvidenceInfo[];
}) {
  if (!payment) {
    return (
      <Card>
        <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">Payment details</h2>
        <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.02] p-4 text-sm text-zinc-400">
          <p className="font-medium text-white">No payment request yet</p>
          <p className="mt-1">
            Our team is confirming the scope and final amount for this order. Your payment
            details, amount and reference will appear here. Your project will not start until
            the payment is verified.
          </p>
        </div>
      </Card>
    );
  }

  const isSettled = settled.includes(payment.status);
  const awaitingReview = payment.status === "awaiting_verification";
  const displayInstructions =
    instructions?.trim() || payoneer.paymentInstructions || "Payment instructions will be sent by our team.";

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">Payment details</h2>
          <p className="mt-1 text-xs text-zinc-500">
            Complete the payment below to activate your project.
          </p>
        </div>
        <StatusBadge status={payment.status} />
      </div>

      <div className="mt-5 rounded-xl border border-white/10 bg-white/[0.02] p-4">
        <p className="text-xs uppercase tracking-wider text-zinc-500">Amount due</p>
        <p className="mt-1 text-2xl font-semibold text-white">
          {formatMoney(payment.amountCents, payment.currency)}
        </p>
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-zinc-500">Payment reference</dt>
            <dd className="mt-0.5 font-medium text-zinc-200">{payment.paymentReference ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-zinc-500">Requested</dt>
            <dd className="mt-0.5 text-zinc-200">{formatDate(payment.createdAt)}</dd>
          </div>
          {payoneer.accountName && (
            <div>
              <dt className="text-zinc-500">Pay to</dt>
              <dd className="mt-0.5 text-zinc-200">{payoneer.accountName}</dd>
            </div>
          )}
          {payoneer.accountEmail && (
            <div>
              <dt className="text-zinc-500">Account email</dt>
              <dd className="mt-0.5 break-all text-zinc-200">{payoneer.accountEmail}</dd>
            </div>
          )}
          {isSettled && payment.verifiedAt && (
            <div>
              <dt className="text-zinc-500">Verified</dt>
              <dd className="mt-0.5 text-zinc-200">{formatDate(payment.verifiedAt)}</dd>
            </div>
          )}
        </dl>
        {payoneer.paymentLink && !isSettled && (
          <a
            href={payoneer.paymentLink}
            target="_blank"
            rel="noreferrer"
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2.5 text-sm font-medium text-white"
          >
            <Receipt className="h-4 w-4" /> Open payment link
          </a>
        )}
      </div>

      <div className="mt-5">
        <h3 className="text-sm font-medium text-zinc-300">Instructions</h3>
        <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-zinc-400">
          {displayInstructions}
        </p>
        <p className="mt-3 rounded-lg border border-white/10 bg-white/[0.02] p-3 text-xs leading-relaxed text-zinc-500">
          Use the reference above so we can match your payment. Your order stays pending until
          an admin verifies the payment, then your project is created and started.
        </p>
      </div>

      {evidence.length > 0 && (
        <div className="mt-5">
          <h3 className="text-sm font-medium text-zinc-300">Submitted evidence</h3>
          <ul className="mt-2 space-y-2">
            {evidence.map((item) => (
              <li key={item.id}>
                <Link
                  href={`/api/payments/evidence/${item.id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/10 p-3 text-sm transition hover:border-violet-500/40"
                >
                  <span className="flex min-w-0 items-center gap-2 text-zinc-200">
                    <FileText className="h-4 w-4 shrink-0 text-violet-300" />
                    <span className="truncate">{item.fileName}</span>
                  </span>
                  <span className="shrink-0 text-xs text-zinc-500">
                    {fileSize(item.sizeBytes)} · {formatDate(item.createdAt)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      {payment.status === "paid" ? (
        <div className="mt-5 flex items-start gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-200">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <p>Payment verified. Your project will be created and started by our team.</p>
        </div>
      ) : payment.status === "refunded" || payment.status === "partially_refunded" ? (
        <p className="mt-5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">
          This payment has been marked as {payment.status.replace(/_/g, " ")}.
        </p>
      ) : (
        <>
          {awaitingReview && (
            <p className="mt-5 rounded-xl border border-orange-500/30 bg-orange-500/10 p-4 text-sm text-orange-200">
              We received your evidence and it is under review. You can upload another file if
              you need to add something.
            </p>
          )}
          <PaymentEvidenceForm paymentId={payment.id} reference={payment.paymentReference} />
        </>
      )}
    </Card>
  );
}
