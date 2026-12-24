"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCheck } from "lucide-react";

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
  const [pendingId, setPendingId] = useState<number | null>(null);
  const [markingAll, setMarkingAll] = useState(false);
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

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-zinc-400">{unread} unread of {notifications.length}</p>
        <button
          type="button"
          onClick={markAll}
          disabled={markingAll || unread === 0}
          className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-4 py-2 text-sm text-zinc-200 disabled:opacity-50"
        >
          <CheckCheck className="h-4 w-4" /> Mark all read
        </button>
      </div>

      <div className="space-y-2">
        {notifications.map((n) => (
          <div
            key={n.id}
            className={`brand-card flex flex-wrap items-start justify-between gap-3 p-4 ${n.readAt ? "opacity-70" : ""}`}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                {!n.readAt && <span className="h-2 w-2 shrink-0 rounded-full bg-violet-400" />}
                <p className="font-medium text-white">{n.title}</p>
              </div>
              {n.body && <p className="mt-1 text-sm text-zinc-400">{n.body}</p>}
              <p className="mt-1 text-xs text-zinc-500">
                {n.type.replace(/_/g, " ")} · {new Date(n.createdAt).toLocaleString("en-US")}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {n.link && (
                <a href={n.link} className="rounded-lg border border-white/15 px-3 py-1.5 text-xs text-zinc-300">
                  Open
                </a>
              )}
              {!n.readAt && (
                <button
                  type="button"
                  onClick={() => markRead(n.id)}
                  disabled={pendingId === n.id}
                  className="rounded-lg border border-violet-500/30 px-3 py-1.5 text-xs text-violet-300 disabled:opacity-50"
                >
                  Mark read
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
