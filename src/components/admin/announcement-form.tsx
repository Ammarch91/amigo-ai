"use client";

import { useState } from "react";
import { Loader2, Megaphone } from "lucide-react";
import { toast } from "sonner";

export function AnnouncementForm() {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [link, setLink] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    setSending(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/notifications/broadcast", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, body, link }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not send the announcement.");
      const sent = Number(json.data?.sent ?? 0);
      toast.success(`Announcement sent to ${sent} customer${sent === 1 ? "" : "s"}`);
      setTitle("");
      setBody("");
      setLink("");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not send the announcement.";
      setError(message);
      toast.error(message);
    } finally {
      setSending(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <div>
        <label htmlFor="announcement-title" className="mb-1.5 block text-xs text-zinc-400">
          Title
        </label>
        <input
          id="announcement-title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={120}
          required
          placeholder="Scheduled maintenance on Sunday"
          className="brand-input"
        />
      </div>
      <div>
        <label htmlFor="announcement-body" className="mb-1.5 block text-xs text-zinc-400">
          Message <span className="text-zinc-600">(optional)</span>
        </label>
        <textarea
          id="announcement-body"
          value={body}
          onChange={(event) => setBody(event.target.value)}
          maxLength={600}
          rows={3}
          placeholder="A short note shown under the title in every customer's bell."
          className="brand-input resize-y"
        />
      </div>
      <div>
        <label htmlFor="announcement-link" className="mb-1.5 block text-xs text-zinc-400">
          In-app link <span className="text-zinc-600">(optional)</span>
        </label>
        <input
          id="announcement-link"
          value={link}
          onChange={(event) => setLink(event.target.value)}
          maxLength={300}
          placeholder="/dashboard/plan"
          className="brand-input"
        />
      </div>
      {error ? (
        <p className="text-xs text-red-300" role="alert">
          {error}
        </p>
      ) : null}
      <button type="submit" disabled={sending} className="brand-btn-primary py-2 text-sm">
        {sending ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          <Megaphone className="h-4 w-4" aria-hidden="true" />
        )}
        Send to all customers
      </button>
    </form>
  );
}
