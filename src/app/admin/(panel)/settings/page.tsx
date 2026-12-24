import { getSession } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { PageHeader, Card } from "@/components/ui-blocks";
import { SettingsForm } from "@/components/admin/settings-form";

export const metadata = { title: "Settings — Admin" };

function StatusRow({ label, ok, note }: { label: string; ok: boolean; note: string }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-white/5 py-2.5 last:border-0">
      <div>
        <p className="text-sm text-zinc-200">{label}</p>
        <p className="text-xs text-zinc-500">{note}</p>
      </div>
      <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs ${ok ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-300" : "border-amber-500/30 bg-amber-500/15 text-amber-300"}`}>
        {ok ? "configured" : "not configured"}
      </span>
    </div>
  );
}

export default async function AdminSettingsPage() {
  const [settings, session] = await Promise.all([getSettings(), getSession()]);
  const admin = session?.user;

  return (
    <div>
      <PageHeader
        title="Settings"
        description="Business profile, Payoneer payment instructions, invoicing and email."
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <SettingsForm settings={settings} />
        </div>

        <div className="space-y-6">
          <Card>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">Integration status</h2>
            <div className="mt-3">
              <StatusRow label="PostgreSQL database" ok note="Connected via Drizzle ORM." />
              <StatusRow
                label="Payoneer"
                ok={Boolean(settings.payoneer.enabled && (settings.payoneer.accountEmail || settings.payoneer.paymentLink))}
                note="Manual verification only — no official Payoneer API is connected."
              />
              <StatusRow
                label="Email provider"
                ok={settings.emailNotifications.provider !== "console"}
                note={settings.emailNotifications.provider === "console" ? "Logging to server console." : `Provider: ${settings.emailNotifications.provider}`}
              />
              <StatusRow label="Authentication" ok note="Better Auth with admin + 2FA support." />
            </div>
          </Card>

          <Card>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">Signed in as</h2>
            <p className="mt-3 text-sm text-white">{admin?.name ?? "Admin"}</p>
            <p className="text-xs text-zinc-500">{admin?.email ?? ""}</p>
            <p className="mt-2 text-xs text-zinc-500">
              Role: <span className="capitalize text-zinc-300">{admin?.role ?? "admin"}</span>
            </p>
          </Card>

          <Card>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">Security notes</h2>
            <ul className="mt-3 space-y-1.5 text-xs text-zinc-500">
              <li>Admin access is enforced server-side on every admin page and API route.</li>
              <li>Only verified (paid) payments are counted as revenue.</li>
              <li>Card numbers and CVVs are never collected or stored.</li>
              <li>Recurring plans are manually invoiced — never auto-charged.</li>
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
