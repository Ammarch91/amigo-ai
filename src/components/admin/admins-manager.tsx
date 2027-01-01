"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, ShieldCheck, ShieldOff, UserPlus, UserMinus, ShieldAlert, RotateCcw } from "lucide-react";
import { SectionHeader, Card } from "@/components/ui-blocks";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { formatDate } from "@/lib/format";

export type AdminUser = {
  id: string;
  name: string;
  email: string;
  role: string | null;
  banned: boolean;
  banReason: string | null;
  twoFactorEnabled: boolean;
  createdAt: string;
};

type Action = "demote" | "ban" | "unban";

function initials(name: string, email: string) {
  const source = name?.trim() || email;
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return source.slice(0, 2).toUpperCase();
}

export function AdminsManager({
  admins,
  currentUserId,
}: {
  admins: AdminUser[];
  currentUserId: string;
}) {
  const router = useRouter();
  const confirm = useConfirm();

  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [creating, setCreating] = useState(false);
  const [pending, setPending] = useState<{ id: string; action: Action } | null>(null);

  async function createAdmin(e: React.FormEvent) {
    e.preventDefault();
    if (creating) return;
    setCreating(true);
    try {
      const res = await fetch("/api/admin/admins", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not add admin.");
      toast.success(json.data?.promoted ? "Existing account promoted to admin" : "Admin user created");
      setForm({ name: "", email: "", password: "" });
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not add admin.");
    } finally {
      setCreating(false);
    }
  }

  async function runAction(admin: AdminUser, action: Action) {
    if (pending) return;
    if (action === "demote") {
      const agreed = await confirm({
        title: `Remove admin access?`,
        description: `${admin.name} will be moved back to a customer account and signed out of the admin panel.`,
        confirmLabel: "Remove admin",
        tone: "danger",
      });
      if (!agreed) return;
    }
    if (action === "ban") {
      const agreed = await confirm({
        title: `Suspend ${admin.name}?`,
        description: "They will be signed out immediately and blocked from signing in until restored.",
        confirmLabel: "Suspend account",
        tone: "danger",
      });
      if (!agreed) return;
    }

    setPending({ id: admin.id, action });
    try {
      const res = await fetch("/api/admin/admins", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: admin.id, action }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not update admin.");
      toast.success(
        action === "demote"
          ? "Admin access removed"
          : action === "ban"
            ? "Admin suspended"
            : "Admin restored",
      );
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update admin.");
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="lg:col-span-1">
        <Card>
          <SectionHeader title="Add admin" description="Create a new admin or promote an existing account." />
          <form onSubmit={createAdmin} className="space-y-4">
            <div>
              <label htmlFor="admin-name" className="mb-1.5 block text-sm text-zinc-300">Full name</label>
              <input
                id="admin-name"
                required
                autoComplete="name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="brand-input"
                placeholder="Jane Cooper"
              />
            </div>
            <div>
              <label htmlFor="admin-email" className="mb-1.5 block text-sm text-zinc-300">Email</label>
              <input
                id="admin-email"
                required
                type="email"
                autoComplete="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="brand-input"
                placeholder="jane@company.com"
              />
            </div>
            <div>
              <label htmlFor="admin-password" className="mb-1.5 block text-sm text-zinc-300">Temporary password</label>
              <input
                id="admin-password"
                required
                type="password"
                minLength={8}
                autoComplete="new-password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="brand-input"
                placeholder="At least 8 characters"
              />
            </div>
            <button type="submit" disabled={creating} className="brand-btn-primary w-full">
              {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
              Add admin
            </button>
            <p className="text-xs leading-relaxed text-zinc-500">
              If the email already has an account, it is promoted to admin and keeps its existing password.
            </p>
          </form>
        </Card>
      </div>

      <div className="lg:col-span-2">
        <Card>
          <SectionHeader title="Admin team" description="Everyone with access to this panel." />
          <ul className="space-y-3">
            {admins.map((admin) => {
              const isSelf = admin.id === currentUserId;
              const rowBusy = pending?.id === admin.id;
              return (
                <li
                  key={admin.id}
                  className="flex flex-col gap-3 rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500/30 to-teal-500/20 text-xs font-semibold text-white">
                      {initials(admin.name, admin.email)}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-medium text-white">{admin.name || "Admin"}</p>
                        {isSelf ? (
                          <span className="rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-200">
                            You
                          </span>
                        ) : null}
                        {admin.banned ? (
                          <span className="rounded-full border border-amber-500/30 bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-300">
                            Suspended
                          </span>
                        ) : (
                          <span className="rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-300">
                            Active
                          </span>
                        )}
                        {admin.twoFactorEnabled ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-sky-500/30 bg-sky-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-sky-300">
                            <ShieldCheck className="h-3 w-3" aria-hidden="true" /> 2FA
                          </span>
                        ) : null}
                      </div>
                      <p className="truncate text-xs text-zinc-500">{admin.email}</p>
                      <p className="mt-1 text-[11px] text-zinc-600">
                        Added {formatDate(admin.createdAt)}
                        {admin.banned && admin.banReason ? ` · ${admin.banReason}` : ""}
                      </p>
                    </div>
                  </div>

                  {!isSelf ? (
                    <div className="flex shrink-0 items-center gap-2">
                      {admin.banned ? (
                        <button
                          type="button"
                          disabled={rowBusy}
                          onClick={() => runAction(admin, "unban")}
                          className="brand-btn-secondary text-xs"
                        >
                          {rowBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RotateCcw className="h-3.5 w-3.5" />}
                          Restore
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={rowBusy}
                          onClick={() => runAction(admin, "ban")}
                          className="brand-btn-secondary text-xs"
                        >
                          {rowBusy && pending?.action === "ban" ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <ShieldAlert className="h-3.5 w-3.5" />
                          )}
                          Suspend
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={rowBusy}
                        onClick={() => runAction(admin, "demote")}
                        className="brand-btn-secondary text-xs"
                      >
                        {rowBusy && pending?.action === "demote" ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <UserMinus className="h-3.5 w-3.5" />
                        )}
                        Remove
                      </button>
                    </div>
                  ) : (
                    <span className="inline-flex shrink-0 items-center gap-1.5 text-xs text-zinc-500">
                      <ShieldOff className="h-3.5 w-3.5" aria-hidden="true" /> This is your account
                    </span>
                  )}
                </li>
              );
            })}
            {admins.length === 0 ? (
              <li className="rounded-xl border border-dashed border-white/10 p-6 text-center text-sm text-zinc-500">
                No admin users yet. Add the first one with the form.
              </li>
            ) : null}
          </ul>
        </Card>
      </div>
    </div>
  );
}
