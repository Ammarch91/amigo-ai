"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Archive, Loader2, RotateCcw } from "lucide-react";

export function ConversationStatusButton({
  conversationId,
  status,
}: {
  conversationId: number;
  status: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const next = status === "archived" ? "open" : "archived";

  async function toggle() {
    setBusy(true);
    try {
      const res = await fetch(`/api/account/conversations/${conversationId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not update the conversation.");
      toast.success(next === "archived" ? "Conversation archived" : "Conversation reopened");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update the conversation.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={() => void toggle()}
      disabled={busy}
      className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-4 py-2 text-sm text-white transition hover:bg-white/5 disabled:opacity-50"
    >
      {busy ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : next === "archived" ? (
        <Archive className="h-4 w-4" />
      ) : (
        <RotateCcw className="h-4 w-4" />
      )}
      {next === "archived" ? "Archive" : "Reopen"}
    </button>
  );
}
