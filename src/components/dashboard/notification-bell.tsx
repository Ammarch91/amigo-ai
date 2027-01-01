"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { timeAgo } from "@/lib/format";
import type { CustomerNotification } from "@/lib/notifications";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { notificationIcon, notificationTone } from "./notification-meta";

export function NotificationBell({ align = "right" }: { align?: "left" | "right" }) {
  const router = useRouter();
  const confirm = useConfirm();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<CustomerNotification[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [markingAll, setMarkingAll] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [deletingAll, setDeletingAll] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/account/notifications", { cache: "no-store" });
      if (res.status === 401 || res.status === 403) return;
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not load notifications.");
      setItems((json.data.items ?? []) as CustomerNotification[]);
      setUnread(Number(json.data.unread ?? 0));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load notifications.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const kickoff = setTimeout(() => void load(), 0);
    const timer = setInterval(() => void load(), 60_000);
    return () => {
      clearTimeout(kickoff);
      clearInterval(timer);
    };
  }, [load]);

  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: MouseEvent) {
      const target = event.target as Node;
      if (panelRef.current?.contains(target) || buttonRef.current?.contains(target)) return;
      setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  function toggle() {
    setOpen((value) => !value);
    if (!open) void load();
  }

  async function markAll() {
    if (markingAll || unread === 0) return;
    setMarkingAll(true);
    try {
      const res = await fetch("/api/account/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "read_all" }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not mark notifications read.");
      const now = new Date().toISOString();
      setItems((current) => current.map((item) => ({ ...item, readAt: item.readAt ?? now })));
      setUnread(0);
      toast.success("All notifications marked as read");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not mark notifications read.");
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
      const res = await fetch("/api/account/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete", id }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not delete the notification.");
      setItems((current) => {
        const removed = current.find((row) => row.id === id);
        if (removed && !removed.readAt) setUnread((count) => Math.max(0, count - 1));
        return current.filter((row) => row.id !== id);
      });
      toast.success("Notification deleted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete the notification.");
    } finally {
      setDeletingId(null);
    }
  }

  async function deleteAll() {
    const confirmed = await confirm({
      title: "Delete all notifications?",
      description: "Every notification will be permanently removed. This cannot be undone.",
      confirmLabel: "Delete all",
      tone: "danger",
    });
    if (!confirmed) return;
    setDeletingAll(true);
    try {
      const res = await fetch("/api/account/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete_all" }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not delete notifications.");
      setItems([]);
      setUnread(0);
      toast.success("All notifications deleted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete notifications.");
    } finally {
      setDeletingAll(false);
    }
  }

  function openItem(item: CustomerNotification) {
    setOpen(false);
    if (!item.readAt) {
      setItems((current) =>
        current.map((row) => (row.id === item.id ? { ...row, readAt: new Date().toISOString() } : row)),
      );
      setUnread((count) => Math.max(0, count - 1));
      void fetch("/api/account/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "read", id: item.id }),
      }).catch(() => undefined);
    }
    if (item.link) router.push(item.link);
    else router.refresh();
  }

  const Icon = Bell;
  const alignClass = align === "left" ? "left-0" : "right-0";

  return (
    <div className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={toggle}
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
        aria-expanded={open}
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] text-zinc-300 transition hover:border-emerald-500/40 hover:text-white"
      >
        <Icon className="h-4 w-4" aria-hidden="true" />
        {unread > 0 ? (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-gradient-to-br from-emerald-700 to-teal-700 px-1 text-[10px] font-semibold leading-none text-white">
            {unread > 99 ? "99+" : unread}
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          ref={panelRef}
          className={`brand-popover absolute ${alignClass} top-full z-[60] mt-2 w-[22rem] max-w-[calc(100vw-2rem)] overflow-hidden p-0`}
        >
          <div className="flex items-center justify-between gap-2 border-b border-white/[0.07] px-4 py-3">
            <p className="text-sm font-semibold text-white">Notifications</p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={markAll}
                disabled={markingAll || unread === 0}
                className="inline-flex items-center gap-1.5 text-xs text-emerald-300 transition hover:text-emerald-200 disabled:cursor-not-allowed disabled:text-zinc-600"
              >
                {markingAll ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                Mark all read
              </button>
              <button
                type="button"
                onClick={deleteAll}
                disabled={deletingAll || items.length === 0}
                aria-label="Delete all notifications"
                title="Delete all notifications"
                className="inline-flex items-center text-xs text-red-300/80 transition hover:text-red-200 disabled:cursor-not-allowed disabled:text-zinc-600"
              >
                {deletingAll ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <div className="brand-scroll max-h-[22rem] overflow-y-auto">
            {loading ? (
              <div className="flex items-center justify-center gap-2 px-4 py-8 text-sm text-zinc-500">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Loading…
              </div>
            ) : error ? (
              <div className="px-4 py-6 text-center">
                <p className="text-sm text-red-300">{error}</p>
                <button
                  type="button"
                  onClick={() => void load()}
                  className="mt-2 text-xs text-emerald-300 hover:text-emerald-200"
                >
                  Try again
                </button>
              </div>
            ) : items.length === 0 ? (
              <div className="px-4 py-8 text-center">
                <Bell className="mx-auto h-5 w-5 text-zinc-600" aria-hidden="true" />
                <p className="mt-2 text-sm text-zinc-400">You&apos;re all caught up.</p>
                <p className="mt-1 text-xs text-zinc-600">
                  New leads, bookings and account updates show up here.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-white/[0.06]">
                {items.map((item) => {
                  const ItemIcon = notificationIcon(item.type);
                  return (
                    <li
                      key={item.id}
                      className={`flex items-start gap-1 pr-2 transition hover:bg-white/[0.03] ${
                        item.readAt ? "" : "bg-emerald-500/[0.05]"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => openItem(item)}
                        className="flex min-w-0 flex-1 items-start gap-3 px-4 py-3 text-left"
                      >
                        <span
                          className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${notificationTone(item.type)}`}
                        >
                          <ItemIcon className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-start justify-between gap-2">
                            <span
                              className={`text-sm ${item.readAt ? "text-zinc-300" : "font-medium text-white"}`}
                            >
                              {item.title}
                            </span>
                            {!item.readAt ? (
                              <span
                                className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400"
                                aria-label="Unread"
                              />
                            ) : null}
                          </span>
                          {item.body ? (
                            <span className="mt-0.5 line-clamp-2 block text-xs leading-relaxed text-zinc-500">
                              {item.body}
                            </span>
                          ) : null}
                          <span className="mt-1 block text-[11px] text-zinc-600">
                            {timeAgo(item.createdAt)}
                          </span>
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteOne(item.id)}
                        disabled={deletingId === item.id}
                        aria-label="Delete notification"
                        title="Delete notification"
                        className="mt-3 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-zinc-600 transition hover:bg-red-500/10 hover:text-red-300 disabled:opacity-60"
                      >
                        {deletingId === item.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="border-t border-white/[0.07] px-4 py-2.5">
            <Link
              href="/dashboard/notifications"
              onClick={() => setOpen(false)}
              className="text-xs font-medium text-emerald-300 transition hover:text-emerald-200"
            >
              View all notifications
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
