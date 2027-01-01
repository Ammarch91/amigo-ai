import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

export const PAGE_SIZE = 10;

export function parsePage(value?: string) {
  const n = Number(value);
  return Number.isFinite(n) && n >= 1 ? Math.floor(n) : 1;
}

export function Pager({
  page,
  total,
  basePath,
  query = {},
  pageSize = PAGE_SIZE,
}: {
  page: number;
  total: number;
  basePath: string;
  query?: Record<string, string | undefined>;
  pageSize?: number;
}) {
  if (total === 0) return null;

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(Math.max(page, 1), totalPages);
  const from = (current - 1) * pageSize + 1;
  const to = Math.min(total, current * pageSize);

  function href(target: number) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      if (value) params.set(key, value);
    }
    if (target > 1) params.set("page", String(target));
    const qs = params.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  }

  const pages: number[] = [];
  const start = Math.max(1, Math.min(current - 2, totalPages - 4));
  const end = Math.min(totalPages, start + 4);
  for (let i = start; i <= end; i++) pages.push(i);

  const baseBtn =
    "inline-flex h-9 min-w-9 items-center justify-center rounded-lg border px-2.5 text-sm transition";

  return (
    <div className="flex flex-col gap-3 border-t border-white/[0.07] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-xs text-zinc-500">
        Showing <span className="text-zinc-300">{from}</span>–<span className="text-zinc-300">{to}</span> of{" "}
        <span className="text-zinc-300">{total}</span>
      </p>
      <nav className="flex flex-wrap items-center gap-1.5" aria-label="Pagination">
        {current > 1 ? (
          <Link
            href={href(current - 1)}
            aria-label="Previous page"
            className={`${baseBtn} border-white/10 bg-white/[0.02] text-zinc-300 hover:border-emerald-500/40 hover:bg-white/[0.05] hover:text-white`}
          >
            <ChevronLeft className="h-4 w-4" />
          </Link>
        ) : (
          <span aria-disabled="true" className={`${baseBtn} border-white/5 text-zinc-600`}>
            <ChevronLeft className="h-4 w-4" />
          </span>
        )}
        {pages.map((p) =>
          p === current ? (
            <span
              key={p}
              aria-current="page"
              className={`${baseBtn} border-emerald-500/50 bg-emerald-500/15 font-medium text-white`}
            >
              {p}
            </span>
          ) : (
            <Link
              key={p}
              href={href(p)}
              className={`${baseBtn} border-white/10 bg-white/[0.02] text-zinc-300 hover:border-emerald-500/40 hover:bg-white/[0.05] hover:text-white`}
            >
              {p}
            </Link>
          ),
        )}
        {current < totalPages ? (
          <Link
            href={href(current + 1)}
            aria-label="Next page"
            className={`${baseBtn} border-white/10 bg-white/[0.02] text-zinc-300 hover:border-emerald-500/40 hover:bg-white/[0.05] hover:text-white`}
          >
            <ChevronRight className="h-4 w-4" />
          </Link>
        ) : (
          <span aria-disabled="true" className={`${baseBtn} border-white/5 text-zinc-600`}>
            <ChevronRight className="h-4 w-4" />
          </span>
        )}
      </nav>
    </div>
  );
}
