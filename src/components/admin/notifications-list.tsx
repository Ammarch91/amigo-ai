"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCheck, Loader2, Trash2 } from "lucide-react";
import { useConfirm } from "@/components/ui/confirm-dialog";

type Notification = {
  id: number;
  type: string;
  title: string;
  body: string;
  link: string | null;
  readAt: string | null;
  createdAt: string;
};

export function NotificationsList({ notifications }: { notifications: Notification[] }) {
  const router = useRouter();
  const confirm = useConfirm();
  const [pendingId, setPendingId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [markingAll, setMarkingAll] = useState(false);
  const [deletingAll, setDeletingAll] = useState(false);
  const unread = notifications.filter((n) => !n.readAt).length;

  async function markRead(id: number) {
    setPendingId(id);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "mark_read", id }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not mark as read.");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not mark as read.");
    } finally {
      setPendingId(null);
    }
  }

  async function markAll() {
    setMarkingAll(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "mark_all_read" }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not mark all as read.");
      toast.success("All notifications marked as read");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not mark all as read.");
    } finally {
      setMarkingAll(false);
    }
  }

  async function deleteOne(id: number) {
    const confirmed = await confirm({
      title: "Delete this notification?",
      description: "This notification will be permanently removed. This cannot be undone.",
      confirmLabel: "Delete notification",
      tone: "danger",
    });
    if (!confirmed) return;
    setDeletingId(id);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete", id }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not delete the notification.");
      toast.success("Notification deleted");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete the notification.");
    } finally {
      setDeletingId(null);
    }
  }

  async function deleteAll() {
    const confirmed = await confirm({
      title: "Delete all notifications?",
      description: "Every admin notification will be permanently removed. This cannot be undone.",
      confirmLabel: "Delete all",
      tone: "danger",
    });
    if (!confirmed) return;
    setDeletingAll(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete_all" }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not delete notifications.");
      toast.success("All notifications deleted");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete notifications.");
    } finally {
      setDeletingAll(false);
    }
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-zinc-400">{unread} unread of {notifications.length}</p>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={markAll}
            disabled={markingAll || unread === 0}
            className="brand-btn-secondary py-2"
          >
            {markingAll ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCheck className="h-4 w-4" />} Mark all read
          </button>
          <button
            type="button"
            onClick={deleteAll}
            disabled={deletingAll}
            className="inline-flex items-center gap-2 rounded-xl border border-red-500/30 px-4 py-2 text-sm text-red-300 transition hover:bg-red-500/10 disabled:opacity-50"
          >
            {deletingAll ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />} Delete all
          </button>
        </div>
      </div>

      <div className="space-y-2">
        {notifications.map((n) => (
          <div
            key={n.id}
            className={`brand-card flex flex-wrap items-start justify-between gap-3 p-4 transition ${n.readAt ? "opacity-70" : ""}`}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                {!n.readAt && <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400" />}
                <p className="font-medium text-white">{n.title}</p>
              </div>
              {n.body && <p className="mt-1 text-sm text-zinc-400">{n.body}</p>}
              <p className="mt-1 text-xs text-zinc-500">
                {n.type.replace(/_/g, " ")} · {new Date(n.createdAt).toLocaleString("en-US")}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {n.link && (
                <a href={n.link} className="rounded-lg border border-white/15 bg-white/[0.02] px-3 py-1.5 text-xs text-zinc-300 transition hover:border-emerald-500/40 hover:text-white">
                  Open
                </a>
              )}
              {!n.readAt && (
                <button
                  type="button"
                  onClick={() => markRead(n.id)}
                  disabled={pendingId === n.id}
                  className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-300 transition hover:bg-emerald-500/15 disabled:opacity-50"
                >
                  {pendingId === n.id ? (
                    <span className="inline-flex items-center gap-1.5">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" /> Marking…
                    </span>
                  ) : (
                    "Mark read"
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={() => deleteOne(n.id)}
                disabled={deletingId === n.id}
                aria-label="Delete notification"
                className="inline-flex items-center gap-1 rounded-lg border border-red-500/30 px-3 py-1.5 text-xs text-red-300 transition hover:bg-red-500/10 disabled:opacity-50"
              >
                {deletingId === n.id ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" />
                )}{" "}
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
