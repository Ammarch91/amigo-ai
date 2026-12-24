"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Pencil, Plus, Trash2, X } from "lucide-react";

type Service = {
  id: number;
  slug: string;
  title: string;
  shortDescription: string;
  description: string;
  icon: string;
  imageUrl: string | null;
  deliveryInfo: string;
  allowCustomQuote: boolean;
  isPublished: boolean;
  sortOrder: number;
};

const empty = {
  slug: "",
  title: "",
  shortDescription: "",
  description: "",
  icon: "Bot",
  imageUrl: "",
  deliveryInfo: "",
  allowCustomQuote: true,
  isPublished: true,
  sortOrder: 0,
};

export function ServicesManager({ services }: { services: Service[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<Service | "new" | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ ...empty, sortOrder: "0" });

  useEffect(() => {
    if (!editing) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setEditing(null);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [editing]);

  function open(service: Service | "new") {
    setEditing(service);
    setError(null);
    if (service === "new") {
      setForm({ ...empty, sortOrder: String(services.length * 10) });
    } else {
      setForm({
        slug: service.slug,
        title: service.title,
        shortDescription: service.shortDescription,
        description: service.description,
        icon: service.icon,
        imageUrl: service.imageUrl ?? "",
        deliveryInfo: service.deliveryInfo,
        allowCustomQuote: service.allowCustomQuote,
        isPublished: service.isPublished,
        sortOrder: String(service.sortOrder),
      });
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);
    try {
      const payload = { ...form, sortOrder: Number(form.sortOrder) || 0 };
      const res = await fetch("/api/admin/services", {
        method: editing === "new" ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editing === "new" ? payload : { id: (editing as Service).id, ...payload }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not save service.");
      toast.success(editing === "new" ? "Service created" : "Service updated");
      setEditing(null);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save service.");
    } finally {
      setPending(false);
    }
  }

  async function archive(service: Service) {
    if (!confirm(`Archive "${service.title}"? It will be hidden from the public website.`)) return;
    try {
      const res = await fetch(`/api/admin/services?id=${service.id}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not archive service.");
      toast.success("Service archived");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not archive service.");
    }
  }

  return (
    <div>
      <div className="mb-4 flex justify-end">
        <button
          type="button"
          onClick={() => open("new")}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2.5 text-sm font-medium text-white"
        >
          <Plus className="h-4 w-4" /> Add service
        </button>
      </div>

      {editing && (
        <div
          className="fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm sm:items-center sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={editing === "new" ? "New service" : `Edit ${(editing as Service).title}`}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setEditing(null);
          }}
        >
          <div className="brand-card my-auto max-h-[90vh] w-full max-w-2xl overflow-y-auto p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-white">
                {editing === "new" ? "New service" : `Edit ${(editing as Service).title}`}
              </h2>
              <button
                type="button"
                onClick={() => setEditing(null)}
                aria-label="Close dialog"
                className="rounded-lg border border-white/10 p-2 text-zinc-400 transition hover:border-white/25 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={save} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Title" value={form.title} onChange={(v) => setForm({ ...form, title: v })} required />
                <Field label="Slug" value={form.slug} onChange={(v) => setForm({ ...form, slug: v })} required placeholder="ai-chatbots" />
                <div className="sm:col-span-2">
                  <Field label="Short description" value={form.shortDescription} onChange={(v) => setForm({ ...form, shortDescription: v })} />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="sv-desc" className="mb-1.5 block text-sm text-zinc-300">Full description</label>
                  <textarea id="sv-desc" rows={4} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-3 text-sm text-white" />
                </div>
                <Field label="Icon name" value={form.icon} onChange={(v) => setForm({ ...form, icon: v })} />
                <Field label="Image URL" value={form.imageUrl} onChange={(v) => setForm({ ...form, imageUrl: v })} />
                <Field label="Delivery info" value={form.deliveryInfo} onChange={(v) => setForm({ ...form, deliveryInfo: v })} />
                <Field label="Sort order" type="number" value={form.sortOrder} onChange={(v) => setForm({ ...form, sortOrder: v })} />
              </div>
              <div className="flex flex-wrap gap-5 text-sm text-zinc-300">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={form.isPublished} onChange={(e) => setForm({ ...form, isPublished: e.target.checked })} />
                  Published
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={form.allowCustomQuote} onChange={(e) => setForm({ ...form, allowCustomQuote: e.target.checked })} />
                  Allow custom quotations
                </label>
              </div>
              {error && <p className="text-sm text-red-400">{error}</p>}
              <div className="flex justify-end gap-3 border-t border-white/10 pt-4">
                <button type="button" onClick={() => setEditing(null)} className="rounded-xl border border-white/15 px-4 py-2.5 text-sm text-white">Cancel</button>
                <button type="submit" disabled={pending} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50">
                  {pending && <Loader2 className="h-4 w-4 animate-spin" />} Save service
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {services.map((service) => (
          <div key={service.id} className="brand-card flex h-full flex-col justify-between gap-4 p-5">
            <div className="min-w-0">
              <p className="font-medium text-white">{service.title}</p>
              <p className="mt-1 break-words text-xs text-zinc-500">/{service.slug} · order {service.sortOrder}</p>
              <p className="mt-2 line-clamp-3 text-sm text-zinc-400">{service.shortDescription}</p>
            </div>
            <div className="flex items-center justify-between gap-2 border-t border-white/5 pt-3">
              <span className={`rounded-full border px-2.5 py-0.5 text-xs ${service.isPublished ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-300" : "border-zinc-500/30 bg-zinc-500/15 text-zinc-300"}`}>
                {service.isPublished ? "published" : "draft"}
              </span>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => open(service)} className="rounded-lg border border-white/15 p-2 text-zinc-300" aria-label={`Edit ${service.title}`}>
                  <Pencil className="h-4 w-4" />
                </button>
                {service.isPublished && (
                  <button type="button" onClick={() => archive(service)} className="rounded-lg border border-red-500/30 p-2 text-red-300" aria-label={`Archive ${service.title}`}>
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  required,
  placeholder,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  required?: boolean;
  placeholder?: string;
  type?: string;
}) {
  const id = `sv-${label.toLowerCase().replace(/\s+/g, "-")}`;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm text-zinc-300">{label}</label>
      <input
        id={id}
        type={type}
        required={required}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white"
      />
    </div>
  );
}
