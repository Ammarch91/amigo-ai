"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Plus } from "lucide-react";

type Milestone = {
  id: number;
  title: string;
  description: string;
  status: string;
  dueDate: string | null;
};

const STATUSES = ["not_started", "planning", "in_progress", "waiting_for_client", "testing", "completed", "on_hold"];

export function ProjectEditor({
  project,
  milestones,
  orders = [],
}: {
  project: {
    id: number;
    title: string;
    description: string;
    status: string;
    progress: number;
    deadline: string | null;
    internalNotes: string | null;
    orderId: number | null;
  };
  milestones: Milestone[];
  orders?: { id: number; label: string }[];
}) {
  const router = useRouter();
  const [pending, setPending] = useState<string | null>(null);
  const [form, setForm] = useState({
    title: project.title,
    description: project.description,
    status: project.status,
    progress: String(project.progress),
    deadline: project.deadline ?? "",
    internalNotes: project.internalNotes ?? "",
    orderId: project.orderId ? String(project.orderId) : "",
  });
  const [milestoneTitle, setMilestoneTitle] = useState("");
  const [milestoneDue, setMilestoneDue] = useState("");

  async function patch(body: Record<string, unknown>, label: string) {
    setPending(label);
    try {
      const res = await fetch("/api/admin/projects", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: project.id, ...body }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not update project.");
      toast.success("Project updated");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update project.");
    } finally {
      setPending(null);
    }
  }

  async function addMilestone(e: React.FormEvent) {
    e.preventDefault();
    if (milestoneTitle.trim().length < 2) {
      toast.error("Enter a milestone title.");
      return;
    }
    setPending("milestone");
    try {
      const res = await fetch("/api/admin/milestones", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: project.id,
          title: milestoneTitle.trim(),
          dueDate: milestoneDue || null,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not add milestone.");
      toast.success("Milestone added");
      setMilestoneTitle("");
      setMilestoneDue("");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not add milestone.");
    } finally {
      setPending(null);
    }
  }

  async function setMilestoneStatus(id: number, status: string) {
    setPending(`ms-${id}`);
    try {
      const res = await fetch("/api/admin/milestones", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not update milestone.");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update milestone.");
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="brand-card space-y-4 p-6">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">Project details</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="pe-title" className="mb-1.5 block text-sm text-zinc-300">Title</label>
            <input id="pe-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-3 text-sm text-white" />
          </div>
          <div>
            <label htmlFor="pe-status" className="mb-1.5 block text-sm text-zinc-300">Status</label>
            <select id="pe-status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-3 text-sm text-white">
              {STATUSES.map((s) => <option key={s} value={s}>{s.replace(/_/g, " ")}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="pe-progress" className="mb-1.5 block text-sm text-zinc-300">Progress (%)</label>
            <input id="pe-progress" type="number" min="0" max="100" value={form.progress} onChange={(e) => setForm({ ...form, progress: e.target.value })} className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-3 text-sm text-white" />
          </div>
          <div>
            <label htmlFor="pe-deadline" className="mb-1.5 block text-sm text-zinc-300">Deadline</label>
            <input id="pe-deadline" type="date" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-3 text-sm text-white" />
          </div>
          <div>
            <label htmlFor="pe-order" className="mb-1.5 block text-sm text-zinc-300">Linked order</label>
            <select id="pe-order" value={form.orderId} onChange={(e) => setForm({ ...form, orderId: e.target.value })} className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-3 text-sm text-white">
              <option value="">No order linked</option>
              {orders.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="pe-desc" className="mb-1.5 block text-sm text-zinc-300">Description</label>
            <textarea id="pe-desc" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-3 text-sm text-white" />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="pe-notes" className="mb-1.5 block text-sm text-zinc-300">Internal notes (private)</label>
            <textarea id="pe-notes" rows={3} value={form.internalNotes} onChange={(e) => setForm({ ...form, internalNotes: e.target.value })} className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-3 text-sm text-white" />
          </div>
        </div>
        <button
          type="button"
          disabled={pending !== null}
          onClick={() =>
            patch(
              {
                title: form.title,
                description: form.description,
                status: form.status,
                progress: Number(form.progress),
                deadline: form.deadline || null,
                internalNotes: form.internalNotes,
                orderId: form.orderId ? Number(form.orderId) : null,
              },
              "save",
            )
          }
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50"
        >
          {pending === "save" && <Loader2 className="h-4 w-4 animate-spin" />} Save project
        </button>
      </div>

      <div className="brand-card p-6">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">Milestones</h2>
        <ul className="mt-4 space-y-2">
          {milestones.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 p-3.5">
              <div>
                <p className="text-sm font-medium text-white">{m.title}</p>
                {m.dueDate && <p className="text-xs text-zinc-500">Due {m.dueDate}</p>}
              </div>
              <select
                value={m.status}
                disabled={pending === `ms-${m.id}`}
                onChange={(e) => setMilestoneStatus(m.id, e.target.value)}
                className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-xs text-white"
              >
                <option value="pending">Pending</option>
                <option value="in_progress">In progress</option>
                <option value="completed">Completed</option>
              </select>
            </li>
          ))}
          {milestones.length === 0 && <li className="text-sm text-zinc-500">No milestones yet.</li>}
        </ul>
        <form onSubmit={addMilestone} className="mt-4 flex flex-wrap items-end gap-3 border-t border-white/10 pt-4">
          <div className="flex-1">
            <label htmlFor="ms-title" className="mb-1.5 block text-sm text-zinc-300">New milestone</label>
            <input id="ms-title" value={milestoneTitle} onChange={(e) => setMilestoneTitle(e.target.value)} className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white" />
          </div>
          <div>
            <label htmlFor="ms-due" className="mb-1.5 block text-sm text-zinc-300">Due</label>
            <input id="ms-due" type="date" value={milestoneDue} onChange={(e) => setMilestoneDue(e.target.value)} className="rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white" />
          </div>
          <button type="submit" disabled={pending === "milestone"} className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-4 py-2.5 text-sm text-white disabled:opacity-50">
            {pending === "milestone" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Add
          </button>
        </form>
      </div>
    </div>
  );
}
