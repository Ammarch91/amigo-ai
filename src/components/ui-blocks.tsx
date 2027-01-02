import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, Sparkles } from "lucide-react";

export function PageHeader({
  title,
  description,
  action,
  eyebrow,
  icon,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  eyebrow?: string;
  icon?: ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-col gap-5 border-b border-white/[0.07] pb-6 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow ? <p className="brand-eyebrow mb-2.5">{eyebrow}</p> : null}
        <div className="flex items-center gap-3.5">
          {icon ? <span className="brand-icon-chip h-11 w-11 rounded-2xl">{icon}</span> : null}
          <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-[2rem] sm:leading-tight">
            {title}
          </h1>
        </div>
        {description && (
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-zinc-400">{description}</p>
        )}
      </div>
      {action ? <div className="flex shrink-0 flex-wrap items-center gap-2">{action}</div> : null}
    </div>
  );
}

const statTones = {
  orange: "border-orange-500/20 bg-orange-500/10 text-orange-200",
  amber: "border-amber-500/20 bg-amber-500/10 text-amber-200",
  green: "border-green-500/20 bg-green-500/10 text-green-200",
  sky: "border-sky-500/20 bg-sky-500/10 text-sky-200",
  rose: "border-rose-500/20 bg-rose-500/10 text-rose-200",
} as const;

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = "orange",
}: {
  label: string;
  value: string;
  hint?: string;
  icon?: ReactNode;
  tone?: keyof typeof statTones;
}) {
  return (
    <div className="brand-card group relative overflow-hidden p-5 transition duration-300 hover:-translate-y-0.5 hover:border-orange-500/30">
      <div
        className="pointer-events-none absolute -right-12 -top-12 h-32 w-32 rounded-full bg-orange-500/10 blur-2xl transition group-hover:bg-orange-500/20"
        aria-hidden="true"
      />
      <div className="relative flex items-start justify-between gap-3">
        <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-zinc-500">{label}</p>
        {icon ? (
          <span
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${statTones[tone]}`}
          >
            {icon}
          </span>
        ) : null}
      </div>
      <p className="relative mt-2.5 text-2xl font-semibold tracking-tight text-white">{value}</p>
      {hint && <p className="relative mt-1.5 text-xs leading-relaxed text-zinc-500">{hint}</p>}
    </div>
  );
}

export function SectionHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">{title}</h2>
        {description ? <p className="mt-1 text-sm text-zinc-500">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="group inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-orange-500/40 hover:text-white"
    >
      <ArrowLeft
        className="h-3.5 w-3.5 transition group-hover:-translate-x-0.5"
        aria-hidden="true"
      />
      {children}
    </Link>
  );
}

const statusStyles: Record<string, string> = {
  // orders
  new: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  under_review: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  awaiting_payment: "bg-orange-500/15 text-orange-300 border-orange-500/30",
  paid: "bg-green-500/15 text-green-300 border-green-500/30",
  in_progress: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  waiting_for_client: "bg-yellow-500/15 text-yellow-300 border-yellow-500/30",
  completed: "bg-green-500/15 text-green-300 border-green-500/30",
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
  active: "bg-green-500/15 text-green-300 border-green-500/30",
  past_due: "bg-red-500/15 text-red-300 border-red-500/30",
  expired: "bg-zinc-500/15 text-zinc-300 border-zinc-500/30",
  not_started: "bg-zinc-500/15 text-zinc-300 border-zinc-500/30",
  planning: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  testing: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  ready: "bg-green-500/15 text-green-300 border-green-400/30",
  on_hold: "bg-orange-500/15 text-orange-300 border-orange-500/30",
  open: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  waiting_for_customer: "bg-yellow-500/15 text-yellow-300 border-yellow-500/30",
  resolved: "bg-green-500/15 text-green-300 border-green-500/30",
  closed: "bg-zinc-500/15 text-zinc-300 border-zinc-500/30",
  // leads
  contacted: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  qualified: "bg-green-500/15 text-green-300 border-green-500/30",
  archived: "bg-zinc-500/15 text-zinc-300 border-zinc-500/30",
  // executions
  success: "bg-green-500/15 text-green-300 border-green-500/30",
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
  icon,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="brand-card relative overflow-hidden px-6 py-12 text-center">
      <div
        className="pointer-events-none absolute left-1/2 top-0 h-40 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full bg-orange-500/15 blur-3xl"
        aria-hidden="true"
      />
      <div className="relative mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-orange-500/20 bg-orange-500/10 text-orange-200">
        {icon ?? <Sparkles className="h-5 w-5" aria-hidden="true" />}
      </div>
      <h3 className="relative mt-4 text-base font-semibold text-white">{title}</h3>
      <p className="relative mx-auto mt-2 max-w-md text-sm leading-relaxed text-zinc-400">
        {description}
      </p>
      {action && <div className="relative mt-6 flex justify-center">{action}</div>}
    </div>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`brand-card p-6 ${className}`}>{children}</div>;
}
