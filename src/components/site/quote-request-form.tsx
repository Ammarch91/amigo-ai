"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

export function QuoteRequestForm({
  services,
  defaultServiceId,
}: {
  services: { id: number; title: string }[];
  defaultServiceId?: number | null;
}) {
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [form, setForm] = useState({
    customerName: "",
    email: "",
    businessName: "",
    country: "",
    websiteUrl: "",
    serviceId: defaultServiceId ? String(defaultServiceId) : "",
    requirements: "",
    notes: "",
  });

  function set(field: string, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (form.customerName.trim().length < 2) next.customerName = "Enter your full name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()))
      next.email = "Enter a valid email address.";
    if (form.requirements.trim().length < 10)
      next.requirements = "Describe what you need (at least 10 characters).";
    setErrors(next);
    if (Object.keys(next).length) return;

    setSubmitting(true);
    try {
      const res = await fetch("/api/quotes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          serviceId: form.serviceId ? Number(form.serviceId) : null,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Request failed.");
      setDone(json.data.orderNumber);
      toast.success("Quotation request sent");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Request failed.");
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <div className="brand-card p-8 text-center">
        <h2 className="text-2xl font-semibold text-white">Request received</h2>
        <p className="mt-3 text-sm text-zinc-400">
          Your reference is <span className="text-white">{done}</span>. We will review
          it and reply with a fixed price and timeline.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="brand-card grid gap-4 p-6 sm:grid-cols-2 sm:p-8">
      <Field label="Full name" value={form.customerName} onChange={(v) => set("customerName", v)} error={errors.customerName} autoComplete="name" required />
      <Field label="Email" type="email" value={form.email} onChange={(v) => set("email", v)} error={errors.email} autoComplete="email" required />
      <Field label="Business name" value={form.businessName} onChange={(v) => set("businessName", v)} error={errors.businessName} autoComplete="organization" />
      <Field label="Country" value={form.country} onChange={(v) => set("country", v)} error={errors.country} autoComplete="country-name" />
      <div className="sm:col-span-2">
        <Field label="Website URL" value={form.websiteUrl} onChange={(v) => set("websiteUrl", v)} error={errors.websiteUrl} autoComplete="url" placeholder="https://" />
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="quote-service" className="mb-1.5 block text-sm text-zinc-300">
          Service of interest
        </label>
        <select
          id="quote-service"
          value={form.serviceId}
          onChange={(e) => set("serviceId", e.target.value)}
          className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-3 text-sm text-white outline-none transition focus:border-violet-500"
        >
          <option value="">Not sure yet</option>
          {services.map((s) => (
            <option key={s.id} value={s.id}>
              {s.title}
            </option>
          ))}
        </select>
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="quote-req" className="mb-1.5 block text-sm text-zinc-300">
          What do you need? <span className="text-red-400">*</span>
        </label>
        <textarea
          id="quote-req"
          rows={5}
          value={form.requirements}
          onChange={(e) => set("requirements", e.target.value)}
          className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-3 text-sm text-white outline-none transition focus:border-violet-500"
        />
        {errors.requirements && <p className="mt-1.5 text-sm text-red-400">{errors.requirements}</p>}
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="quote-notes" className="mb-1.5 block text-sm text-zinc-300">
          Additional notes
        </label>
        <textarea
          id="quote-notes"
          rows={3}
          value={form.notes}
          onChange={(e) => set("notes", e.target.value)}
          className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-3 text-sm text-white outline-none transition focus:border-violet-500"
        />
      </div>
      <div className="sm:col-span-2">
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-5 py-2.5 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-60"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" /> Sending…
            </>
          ) : (
            "Request quotation"
          )}
        </button>
      </div>
    </form>
  );
}

function Field({
  label,
  value,
  onChange,
  error,
  type = "text",
  required,
  placeholder,
  autoComplete,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  type?: string;
  required?: boolean;
  placeholder?: string;
  autoComplete?: string;
}) {
  const id = label.toLowerCase().replace(/\s+/g, "-");
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm text-zinc-300">
        {label} {required && <span className="text-red-400">*</span>}
      </label>
      <input
        id={id}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-3 text-sm text-white outline-none transition focus:border-violet-500"
      />
      {error && <p className="mt-1.5 text-sm text-red-400">{error}</p>}
    </div>
  );
}
