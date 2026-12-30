"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

export function TicketReplyForm({ ticketId }: { ticketId: number }) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (body.trim().length < 2) {
      setError("Write a message first.");
      return;
    }
    setPending(true);
    try {
      const res = await fetch(`/api/support/${ticketId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: body.trim() }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not send reply.");
      setBody("");
      toast.success("Reply sent");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send reply.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <label htmlFor="reply" className="block text-sm text-zinc-300">Reply</label>
      <textarea
        id="reply"
        rows={3}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        className="brand-input resize-y"
      />
      {error && <p className="text-sm text-red-400">{error}</p>}
      <button
        type="submit"
        disabled={pending}
        className="brand-btn-primary"
      >
        {pending ? <><Loader2 className="h-4 w-4 animate-spin" /> Sending…</> : "Send reply"}
      </button>
    </form>
  );
}
