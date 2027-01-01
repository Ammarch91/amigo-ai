import type { AnalyticsSeriesPoint } from "@/lib/conversations";

export function AnalyticsBars({
  daily,
  label = "Last 14 days",
}: {
  daily: AnalyticsSeriesPoint[];
  label?: string;
}) {
  const max = Math.max(1, ...daily.map((point) => point.count));
  const total = daily.reduce((sum, point) => sum + point.count, 0);

  return (
    <div className="brand-card relative overflow-hidden p-5">
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-emerald-700/[0.07] to-transparent"
        aria-hidden="true"
      />
      <div className="relative flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
            Conversations · {label}
          </p>
          <p className="mt-1 text-xs text-zinc-500">Daily chat volume</p>
        </div>
        <span className="rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-200">
          {total} in {daily.length} days
        </span>
      </div>
      <div className="relative mt-5 flex h-24 items-end gap-1.5">
        {daily.map((point) => {
          const height = Math.round((point.count / max) * 100);
          return (
            <div
              key={point.date}
              title={`${point.date}: ${point.count} conversation${point.count === 1 ? "" : "s"}`}
              className="group flex h-full flex-1 items-end"
            >
              <div
                className={`w-full rounded-t-md transition group-hover:opacity-90 ${
                  point.count > 0
                    ? "bg-gradient-to-t from-emerald-700 to-teal-400 shadow-[0_0_16px_-4px_rgba(52,211,153,0.6)]"
                    : "bg-white/[0.06]"
                }`}
                style={{ height: `${point.count > 0 ? Math.max(8, height) : 5}%` }}
              />
            </div>
          );
        })}
      </div>
      <div className="relative mt-2.5 flex justify-between text-[10px] text-zinc-600">
        <span>{daily[0]?.date.slice(5)}</span>
        <span>{daily[daily.length - 1]?.date.slice(5)}</span>
      </div>
    </div>
  );
}
