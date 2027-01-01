import { ScrollText, Search, ShieldCheck } from "lucide-react";
import { Card, EmptyState, PageHeader } from "@/components/ui-blocks";
import { listAuditLogs, distinctAuditEntityTypes } from "@/lib/audit";
import { formatDateTime } from "@/lib/format";

export const metadata = { title: "Audit log — Admin" };

const ROLE_TONE: Record<string, string> = {
  admin: "border-emerald-500/30 bg-emerald-500/10 text-emerald-200",
  customer: "border-sky-500/30 bg-sky-500/10 text-sky-200",
  system: "border-white/10 bg-white/[0.04] text-zinc-300",
};

export default async function AdminAuditPage({
  searchParams,
}: {
  searchParams: Promise<{ action?: string; entity?: string }>;
}) {
  const params = await searchParams;
  const action = params.action?.trim() ?? "";
  const entity = params.entity?.trim() ?? "";

  const [rows, entityTypes] = await Promise.all([
    listAuditLogs({ action, entityType: entity, limit: 200 }),
    distinctAuditEntityTypes(),
  ]);

  return (
    <div>
      <PageHeader
        eyebrow="Operations"
        title="Audit log"
        icon={<ScrollText className="h-5 w-5" aria-hidden="true" />}
        description="Every admin and system action, newest first. Useful for support investigations and security reviews."
      />

      <Card className="mb-6">
        <form method="get" className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1.5 text-xs text-zinc-400">
            Action prefix
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500"
                aria-hidden="true"
              />
              <input
                type="text"
                name="action"
                defaultValue={action}
                placeholder="e.g. billing, notifications"
                className="brand-input w-56 pl-9"
              />
            </div>
          </label>

          <label className="flex flex-col gap-1.5 text-xs text-zinc-400">
            Entity type
            <select name="entity" defaultValue={entity} className="brand-input w-44">
              <option value="">All entities</option>
              {entityTypes.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </label>

          <button type="submit" className="brand-btn-primary px-4 py-2 text-sm">
            Apply filters
          </button>
          {action || entity ? (
            <a href="/admin/audit" className="brand-btn-secondary px-4 py-2 text-sm">
              Clear
            </a>
          ) : null}
        </form>
      </Card>

      {rows.length === 0 ? (
        <EmptyState
          icon={<ShieldCheck className="h-5 w-5" aria-hidden="true" />}
          title="No audit entries"
          description="Entries appear here as admins change plans, verify domains, publish assistants and take other actions."
        />
      ) : (
        <Card className="overflow-hidden p-0">
          <div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-3">
            <p className="text-sm text-zinc-400">
              Showing <span className="font-medium text-white">{rows.length}</span> most recent
              entries
            </p>
            <p className="text-xs text-zinc-600">Newest first</p>
          </div>
          <ul className="divide-y divide-white/[0.06]">
            {rows.map((row) => (
              <li key={row.id} className="px-5 py-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-emerald-200">{row.action}</span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide ${
                        ROLE_TONE[row.actorRole] ?? ROLE_TONE.system
                      }`}
                    >
                      {row.actorRole}
                    </span>
                  </div>
                  <span className="text-[11px] text-zinc-500">{formatDateTime(row.createdAt)}</span>
                </div>
                <p className="mt-1 text-xs text-zinc-500">
                  {row.entityType}
                  {row.entityId ? ` · #${row.entityId}` : ""}
                  {row.actorId ? ` · actor ${row.actorId.slice(0, 8)}…` : ""}
                  {row.ip ? ` · ${row.ip}` : ""}
                </p>
                {Object.keys(row.metadata).length > 0 ? (
                  <pre className="mt-2 overflow-x-auto rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-[11px] leading-relaxed text-zinc-400">
                    {JSON.stringify(row.metadata, null, 2)}
                  </pre>
                ) : null}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
