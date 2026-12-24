"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Pencil, Plus, Trash2, X } from "lucide-react";

type Package = {
  id: number;
  serviceId: number | null;
  name: string;
  slug: string;
  tagline: string;
  description: string;
  billingType: string;
  setupPriceCents: number;
  priceCents: number;
  billingInterval: string | null;
  currency: string;
  features: string[];
  limitations: string[];
  deliveryDays: number | null;
  isPublished: boolean;
  isFeatured: boolean;
  sortOrder: number;
};

type ServiceOption = { id: number; title: string };

type FormState = {
  serviceId: string;
  name: string;
  slug: string;
  tagline: string;
  description: string;
  billingType: string;
  setupPrice: string;
  price: string;
  billingInterval: string;
  currency: string;
  features: string;
  limitations: string;
  deliveryDays: string;
  isPublished: boolean;
  isFeatured: boolean;
  sortOrder: string;
};

const empty: FormState = {
  serviceId: "",
  name: "",
  slug: "",
  tagline: "",
  description: "",
  billingType: "one_time",
  setupPrice: "0",
  price: "0",
  billingInterval: "month",
  currency: "USD",
  features: "",
  limitations: "",
  deliveryDays: "",
  isPublished: true,
  isFeatured: false,
  sortOrder: "0",
};

function centsToDollars(cents: number) {
  return String(cents / 100);
}

function linesToArray(value: string) {
  return value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

export function PackagesManager({
  packages,
  services,
}: {
  packages: Package[];
  services: ServiceOption[];
}) {
  const router = useRouter();
  const [editing, setEditing] = useState<Package | "new" | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(empty);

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

  function open(pkg: Package | "new") {
    setEditing(pkg);
    setError(null);
    if (pkg === "new") {
      setForm({ ...empty, sortOrder: String(packages.length * 10) });
    } else {
      setForm({
        serviceId: pkg.serviceId ? String(pkg.serviceId) : "",
        name: pkg.name,
        slug: pkg.slug,
        tagline: pkg.tagline,
        description: pkg.description,
        billingType: pkg.billingType,
        setupPrice: centsToDollars(pkg.setupPriceCents),
        price: centsToDollars(pkg.priceCents),
        billingInterval: pkg.billingInterval ?? "month",
        currency: pkg.currency,
        features: pkg.features.join("\n"),
        limitations: pkg.limitations.join("\n"),
        deliveryDays: pkg.deliveryDays ? String(pkg.deliveryDays) : "",
        isPublished: pkg.isPublished,
        isFeatured: pkg.isFeatured,
        sortOrder: String(pkg.sortOrder),
      });
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);
    try {
      const payload = {
        serviceId: form.serviceId ? Number(form.serviceId) : null,
        name: form.name,
        slug: form.slug,
        tagline: form.tagline,
        description: form.description,
        billingType: form.billingType,
        setupPriceCents: Math.round((Number(form.setupPrice) || 0) * 100),
        priceCents: Math.round((Number(form.price) || 0) * 100),
        billingInterval: form.billingType === "recurring" ? form.billingInterval : null,
        currency: form.currency.toUpperCase(),
        features: linesToArray(form.features),
        limitations: linesToArray(form.limitations),
        deliveryDays: form.deliveryDays ? Number(form.deliveryDays) : null,
        isPublished: form.isPublished,
        isFeatured: form.isFeatured,
        sortOrder: Number(form.sortOrder) || 0,
      };
      const res = await fetch("/api/admin/packages", {
        method: editing === "new" ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editing === "new" ? payload : { id: (editing as Package).id, ...payload }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not save package.");
      toast.success(editing === "new" ? "Package created" : "Package updated");
      setEditing(null);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save package.");
    } finally {
      setPending(false);
    }
  }

  async function archive(pkg: Package) {
    if (!confirm(`Archive "${pkg.name}"? It will be hidden from the public pricing page.`)) return;
    try {
      const res = await fetch(`/api/admin/packages?id=${pkg.id}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not archive package.");
      toast.success("Package archived");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not archive package.");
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
          <Plus className="h-4 w-4" /> Add package
        </button>
      </div>

      {editing && (
        <div
          className="fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm sm:items-center sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={editing === "new" ? "New pricing package" : `Edit ${(editing as Package).name}`}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setEditing(null);
          }}
        >
          <div className="brand-card my-auto max-h-[90vh] w-full max-w-2xl overflow-y-auto p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-white">
                {editing === "new" ? "New pricing package" : `Edit ${(editing as Package).name}`}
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
                <Field label="Name" value={form.name} onChange={(v) => setForm({ ...form, name: v })} required />
                <Field label="Slug" value={form.slug} onChange={(v) => setForm({ ...form, slug: v })} required placeholder="business" />
                <div className="sm:col-span-2">
                  <Field label="Tagline" value={form.tagline} onChange={(v) => setForm({ ...form, tagline: v })} />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="pk-desc" className="mb-1.5 block text-sm text-zinc-300">Description</label>
                  <textarea id="pk-desc" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-3 text-sm text-white" />
                </div>
                <div>
                  <label htmlFor="pk-service" className="mb-1.5 block text-sm text-zinc-300">Service</label>
                  <select id="pk-service" value={form.serviceId} onChange={(e) => setForm({ ...form, serviceId: e.target.value })} className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white">
                    <option value="">No specific service</option>
                    {services.map((s) => (
                      <option key={s.id} value={s.id}>{s.title}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="pk-billing" className="mb-1.5 block text-sm text-zinc-300">Billing type</label>
                  <select id="pk-billing" value={form.billingType} onChange={(e) => setForm({ ...form, billingType: e.target.value })} className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white">
                    <option value="one_time">One-time</option>
                    <option value="recurring">Recurring (manually invoiced)</option>
                    <option value="custom_quote">Custom quote</option>
                  </select>
                </div>
                <Field label="Setup price (USD)" value={form.setupPrice} onChange={(v) => setForm({ ...form, setupPrice: v })} type="number" />
                <Field label="Recurring price (USD)" value={form.price} onChange={(v) => setForm({ ...form, price: v })} type="number" />
                {form.billingType === "recurring" && (
                  <div>
                    <label htmlFor="pk-interval" className="mb-1.5 block text-sm text-zinc-300">Billing interval</label>
                    <select id="pk-interval" value={form.billingInterval} onChange={(e) => setForm({ ...form, billingInterval: e.target.value })} className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white">
                      <option value="month">Monthly</option>
                      <option value="year">Yearly</option>
                    </select>
                  </div>
                )}
                <Field label="Currency" value={form.currency} onChange={(v) => setForm({ ...form, currency: v })} />
                <Field label="Delivery days" value={form.deliveryDays} onChange={(v) => setForm({ ...form, deliveryDays: v })} type="number" />
                <div className="sm:col-span-2">
                  <label htmlFor="pk-features" className="mb-1.5 block text-sm text-zinc-300">Features (one per line)</label>
                  <textarea id="pk-features" rows={4} value={form.features} onChange={(e) => setForm({ ...form, features: e.target.value })} className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-3 text-sm text-white" />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="pk-limitations" className="mb-1.5 block text-sm text-zinc-300">Limitations (one per line)</label>
                  <textarea id="pk-limitations" rows={3} value={form.limitations} onChange={(e) => setForm({ ...form, limitations: e.target.value })} className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-3 text-sm text-white" />
                </div>
                <Field label="Sort order" type="number" value={form.sortOrder} onChange={(v) => setForm({ ...form, sortOrder: v })} />
              </div>
              <div className="flex flex-wrap gap-5 text-sm text-zinc-300">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={form.isPublished} onChange={(e) => setForm({ ...form, isPublished: e.target.checked })} />
                  Published
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={form.isFeatured} onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })} />
                  Featured
                </label>
              </div>
              {error && <p className="text-sm text-red-400">{error}</p>}
              <div className="flex justify-end gap-3 border-t border-white/10 pt-4">
                <button type="button" onClick={() => setEditing(null)} className="rounded-xl border border-white/15 px-4 py-2.5 text-sm text-white">Cancel</button>
                <button type="submit" disabled={pending} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50">
                  {pending && <Loader2 className="h-4 w-4 animate-spin" />} Save package
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {packages.map((pkg) => (
          <div key={pkg.id} className="brand-card flex h-full flex-col justify-between gap-4 p-5">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-medium text-white">{pkg.name}</p>
                {pkg.isFeatured && (
                  <span className="rounded-full border border-violet-500/30 bg-violet-500/15 px-2 py-0.5 text-[10px] uppercase text-violet-300">featured</span>
                )}
              </div>
              <p className="mt-1 break-words text-xs text-zinc-500">
                {pkg.slug} · {pkg.billingType.replace(/_/g, " ")}
                {pkg.billingType === "recurring" && pkg.priceCents > 0
                  ? ` · $${(pkg.priceCents / 100).toFixed(0)}/${pkg.billingInterval ?? "month"}`
                  : ""}
                {pkg.setupPriceCents > 0 ? ` · $${(pkg.setupPriceCents / 100).toFixed(0)} setup` : ""}
              </p>
              <p className="mt-2 max-w-xl text-sm text-zinc-400">{pkg.tagline}</p>
            </div>
            <div className="flex items-center justify-between gap-2 border-t border-white/5 pt-3">
              <span className={`rounded-full border px-2.5 py-0.5 text-xs ${pkg.isPublished ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-300" : "border-zinc-500/30 bg-zinc-500/15 text-zinc-300"}`}>
                {pkg.isPublished ? "published" : "draft"}
              </span>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => open(pkg)} className="rounded-lg border border-white/15 p-2 text-zinc-300" aria-label={`Edit ${pkg.name}`}>
                  <Pencil className="h-4 w-4" />
                </button>
                {pkg.isPublished && (
                  <button type="button" onClick={() => archive(pkg)} className="rounded-lg border border-red-500/30 p-2 text-red-300" aria-label={`Archive ${pkg.name}`}>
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
  const id = `pk-${label.toLowerCase().replace(/\s+/g, "-")}`;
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
