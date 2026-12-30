"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Trash2 } from "lucide-react";
import { useConfirm } from "@/components/ui/confirm-dialog";

export function AssistantDeleteButton({
  projectId,
  title,
  compact = false,
  redirectAfterDelete = true,
}: {
  projectId: number;
  title: string;
  compact?: boolean;
  redirectAfterDelete?: boolean;
}) {
  const router = useRouter();
  const confirm = useConfirm();
  const [pending, setPending] = useState(false);

  async function remove() {
    const confirmed = await confirm({
      title: `Delete "${title}"?`,
      description:
        "This permanently removes the assistant, its conversations, leads and bookings. This cannot be undone.",
      confirmLabel: "Delete assistant",
      tone: "danger",
    });
    if (!confirmed) return;

    setPending(true);
    try {
      const res = await fetch(`/api/admin/projects?id=${projectId}`, { method: "DELETE" });
      const json = await res.json();
      if (res.status === 401 || res.status === 403) {
        window.location.href = "/admin/login";
        return;
      }
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not delete assistant.");
      toast.success("Assistant deleted");
      if (redirectAfterDelete) router.push("/admin/projects");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete assistant.");
    } finally {
      setPending(false);
    }
  }

  if (compact) {
    return (
      <button
        type="button"
        onClick={remove}
        disabled={pending}
        title={`Delete ${title}`}
        aria-label={`Delete ${title}`}
        className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1.5 text-xs font-medium text-red-300 transition hover:bg-red-500/20 disabled:opacity-50"
      >
        {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
        Delete
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={remove}
      disabled={pending}
      className="inline-flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2 text-sm font-medium text-red-300 transition hover:bg-red-500/20 disabled:opacity-50"
    >
      {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
      Delete assistant
    </button>
  );
}
