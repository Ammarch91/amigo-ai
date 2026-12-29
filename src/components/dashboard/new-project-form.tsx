"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowRight, Loader2, Plus, X } from "lucide-react";

export function NewProjectForm({ hasAccess }: { hasAccess: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!hasAccess) {
    return (
      <Link
        href="/dashboard/plan"
        className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2.5 text-sm font-medium text-white transition hover:opacity-90"
      >
        Choose a plan to create an assistant <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </Link>
    );
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2.5 text-sm font-medium text-white transition hover:opacity-90"
      >
        <Plus className="h-4 w-4" aria-hidden="true" /> New assistant
      </button>
    );
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/account/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, description }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not create your assistant.");
      toast.success("Assistant created");
      const id = json.data.id as number;
      setOpen(false);
      router.push(`/dashboard/projects/${id}`);
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not create your assistant.";
      setError(message);
      toast.error(message);
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="brand-card w-full p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-white">Create a new AI assistant</h2>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 transition hover:bg-white/5 hover:text-zinc-300"
          aria-label="Cancel"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="assistant-title" className="mb-1.5 block text-sm text-zinc-300">
            Assistant name <span className="text-red-400">*</span>
          </label>
          <input
            id="assistant-title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Acme Support Bot"
            required
            minLength={2}
            maxLength={120}
            className="w-full rounded-xl border border-white/10 bg-[#070510] px-4 py-2.5 text-sm text-white outline-none transition placeholder:text-zinc-600 focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20"
          />
        </div>
        <div>
          <label htmlFor="assistant-description" className="mb-1.5 block text-sm text-zinc-300">
            What should it do? <span className="text-zinc-500">(optional)</span>
          </label>
          <input
            id="assistant-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Answer FAQs, capture leads and book calls"
            maxLength={2000}
            className="w-full rounded-xl border border-white/10 bg-[#070510] px-4 py-2.5 text-sm text-white outline-none transition placeholder:text-zinc-600 focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20"
          />
        </div>
      </div>
      {error ? (
        <p role="alert" className="mt-3 text-sm text-red-400">
          {error}
        </p>
      ) : null}
      <div className="mt-4 flex items-center gap-3">
        <button
          type="submit"
          disabled={pending || title.trim().length < 2}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2.5 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-60"
        >
          {pending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          Create assistant
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="rounded-xl border border-white/15 px-4 py-2.5 text-sm text-white transition hover:bg-white/5"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
