"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCheck, Check, ExternalLink, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { formatDateTime, timeAgo } from "@/lib/format";
import type { CustomerNotification } from "@/lib/notifications";
import { notificationIcon, notificationTone } from "./notification-meta";

export function NotificationList({
  items: initialItems,
  unread: initialUnread,
}: {
  items: CustomerNotification[];
  unread: number;
}) {
  const [items, setItems] = useState(initialItems);
  const [unread, setUnread] = useState(initialUnread);
  const [markingAll, setMarkingAll] = useState(false);
  const [pendingId, setPendingId] = useState<number | null>(null);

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

  async function markOne(id: number) {
    setPendingId(id);
    try {
      const res = await fetch("/api/account/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "read", id }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not mark it as read.");
      setItems((current) =>
        current.map((item) =>
          item.id === id ? { ...item, readAt: item.readAt ?? new Date().toISOString() } : item,
        ),
      );
      setUnread((count) => Math.max(0, count - 1));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not mark it as read.");
    } finally {
      setPendingId(null);
    }
  }

  return (
    <div className="brand-card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] px-5 py-3.5">
        <p className="text-sm text-zinc-400">
          {unread > 0 ? (
            <>
              <span className="font-medium text-white">{unread}</span> unread
            </>
          ) : (
            "All caught up"
          )}
        </p>
        <button
          type="button"
          onClick={markAll}
          disabled={markingAll || unread === 0}
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-violet-500/30 hover:text-white disabled:cursor-not-allowed disabled:text-zinc-600"
        >
          {markingAll ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          Mark all read
        </button>
      </div>

      <ul className="divide-y divide-white/[0.06]">
        {items.map((item) => {
          const Icon = notificationIcon(item.type);
          const unreadItem = !item.readAt;
          return (
            <li
              key={item.id}
              className={`flex items-start gap-3 px-5 py-4 ${unreadItem ? "bg-violet-500/[0.04]" : ""}`}
            >
              <span
                className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${notificationTone(item.type)}`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className={`text-sm ${unreadItem ? "font-medium text-white" : "text-zinc-300"}`}>
                    {item.title}
                  </p>
                  <span className="text-[11px] text-zinc-500" title={formatDateTime(item.createdAt)}>
                    {timeAgo(item.createdAt)}
                  </span>
                </div>
                {item.body ? (
                  <p className="mt-1 text-sm leading-relaxed text-zinc-500">{item.body}</p>
                ) : null}
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  {item.link ? (
                    <Link
                      href={item.link}
                      onClick={() => {
                        if (unreadItem) void markOne(item.id);
                      }}
                      className="inline-flex items-center gap-1 text-xs font-medium text-violet-300 transition hover:text-violet-200"
                    >
                      Open
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </Link>
                  ) : null}
                  {unreadItem ? (
                    <button
                      type="button"
                      onClick={() => void markOne(item.id)}
                      disabled={pendingId === item.id}
                      className="inline-flex items-center gap-1 text-xs text-zinc-500 transition hover:text-zinc-300 disabled:opacity-60"
                    >
                      {pendingId === item.id ? (
                        <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                      ) : (
                        <Check className="h-3 w-3" aria-hidden="true" />
                      )}
                      Mark read
                    </button>
                  ) : null}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
