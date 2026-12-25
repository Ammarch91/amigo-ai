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
    <div className="brand-card p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
          Conversations · {label}
        </p>
        <p className="text-xs text-zinc-400">
          {total} in {daily.length} days
        </p>
      </div>
      <div className="mt-4 flex h-20 items-end gap-1">
        {daily.map((point) => {
          const height = Math.round((point.count / max) * 100);
          return (
            <div
              key={point.date}
              title={`${point.date}: ${point.count} conversation${point.count === 1 ? "" : "s"}`}
              className="flex flex-1 items-end"
            >
              <div
                className={`w-full rounded-t-sm ${
                  point.count > 0
                    ? "bg-gradient-to-t from-violet-600 to-fuchsia-500"
                    : "bg-white/[0.06]"
                }`}
                style={{ height: `${point.count > 0 ? Math.max(8, height) : 4}%` }}
              />
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex justify-between text-[10px] text-zinc-600">
        <span>{daily[0]?.date.slice(5)}</span>
        <span>{daily[daily.length - 1]?.date.slice(5)}</span>
      </div>
    </div>
  );
}
