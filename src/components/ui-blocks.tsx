import type { ReactNode } from "react";

export function PageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">{title}</h1>
        {description && <p className="mt-1.5 text-sm text-zinc-400">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="brand-card p-5">
      <p className="text-xs uppercase tracking-wider text-zinc-500">{label}</p>
      <p className="mt-2 text-2xl font-semibold text-white">{value}</p>
      {hint && <p className="mt-1 text-xs text-zinc-500">{hint}</p>}
    </div>
  );
}

const statusStyles: Record<string, string> = {
  // orders
  new: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  under_review: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  awaiting_payment: "bg-orange-500/15 text-orange-300 border-orange-500/30",
  paid: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  in_progress: "bg-violet-500/15 text-violet-300 border-violet-500/30",
  waiting_for_client: "bg-yellow-500/15 text-yellow-300 border-yellow-500/30",
  completed: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  cancelled: "bg-zinc-500/15 text-zinc-300 border-zinc-500/30",
  refunded: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  // payments / invoices / subscriptions / tickets
  pending: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  awaiting_verification: "bg-orange-500/15 text-orange-300 border-orange-500/30",
  processing: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  failed: "bg-red-500/15 text-red-300 border-red-500/30",
  partially_refunded: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  draft: "bg-zinc-500/15 text-zinc-300 border-zinc-500/30",
  sent: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  overdue: "bg-red-500/15 text-red-300 border-red-500/30",
  active: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  past_due: "bg-red-500/15 text-red-300 border-red-500/30",
  expired: "bg-zinc-500/15 text-zinc-300 border-zinc-500/30",
  not_started: "bg-zinc-500/15 text-zinc-300 border-zinc-500/30",
  planning: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  testing: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  ready: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  on_hold: "bg-orange-500/15 text-orange-300 border-orange-500/30",
  open: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  waiting_for_customer: "bg-yellow-500/15 text-yellow-300 border-yellow-500/30",
  resolved: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  closed: "bg-zinc-500/15 text-zinc-300 border-zinc-500/30",
  // leads
  contacted: "bg-violet-500/15 text-violet-300 border-violet-500/30",
  qualified: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  archived: "bg-zinc-500/15 text-zinc-300 border-zinc-500/30",
};

const statusLabels: Record<string, string> = {
  awaiting_payment: "Pending payment",
  awaiting_verification: "Under review",
};

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  const style = statusStyles[status] ?? "bg-zinc-500/15 text-zinc-300 border-zinc-500/30";
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${style}`}
    >
      {label ?? statusLabels[status] ?? status.replace(/_/g, " ")}
    </span>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="brand-card p-10 text-center">
      <h3 className="text-base font-semibold text-white">{title}</h3>
      <p className="mx-auto mt-2 max-w-md text-sm text-zinc-400">{description}</p>
      {action && <div className="mt-6 flex justify-center">{action}</div>}
    </div>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`brand-card p-6 ${className}`}>{children}</div>;
}
