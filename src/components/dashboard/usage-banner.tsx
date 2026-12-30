import Link from "next/link";
import { ArrowRight, Gauge, TriangleAlert } from "lucide-react";
import { Progress } from "@/components/ui/progress";

export function UsageBanner({
  used,
  limit,
}: {
  used: number;
  limit: number | null;
}) {
  if (limit === null || limit <= 0) return null;

  const percent = Math.min(100, Math.round((used / limit) * 100));
  if (percent < 80) return null;

  const reached = used >= limit;
  const remaining = Math.max(0, limit - used);
  const Icon = reached ? TriangleAlert : Gauge;

  return (
    <section
      role="status"
      className={`mb-6 overflow-hidden rounded-2xl border p-5 ${
        reached
          ? "border-red-500/40 bg-red-500/[0.08]"
          : "border-amber-500/40 bg-amber-500/[0.07]"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <span
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
              reached
                ? "border-red-500/30 bg-red-500/15 text-red-300"
                : "border-amber-500/30 bg-amber-500/15 text-amber-300"
            }`}
          >
            <Icon className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p
              className={`text-sm font-semibold ${
                reached ? "text-red-200" : "text-amber-200"
              }`}
            >
              {reached
                ? "Your assistant has paused — conversation limit reached"
                : `${percent}% of your monthly conversations used`}
            </p>
            <p className="mt-1 max-w-2xl text-sm leading-relaxed text-zinc-300">
              {reached
                ? `You've used all ${limit.toLocaleString()} conversations included this month. New chats are paused until next month or until you upgrade — existing conversations keep working.`
                : `${used.toLocaleString()} of ${limit.toLocaleString()} conversations used this month. ${remaining.toLocaleString()} left before new chats pause.`}
            </p>
          </div>
        </div>
        <Link href="/dashboard/plan#plans" className="brand-btn-primary shrink-0">
          Upgrade plan <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
      <Progress
        value={percent}
        className="mt-4 bg-white/10 [&>[data-slot=progress-indicator]]:bg-gradient-to-r [&>[data-slot=progress-indicator]]:from-amber-500 [&>[data-slot=progress-indicator]]:to-red-500"
      />
    </section>
  );
}
