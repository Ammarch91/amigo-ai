"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Building2, Loader2, Mail, Wrench } from "lucide-react";
import { SectionHeader } from "@/components/ui-blocks";
import type { MaintenanceSettings } from "@/lib/maintenance";

type Settings = {
  businessName: string;
  legalName: string;
  email: string;
  phone: string;
  website: string;
  address: string;
  defaultCurrency: string;
  taxEnabled: boolean;
  taxRateBps: number;
  invoicePrefix: string;
  invoiceTerms: string;
  orderPrefix: string;
  emailNotifications: {
    enabled: boolean;
    provider: string;
    fromAddress: string;
  };
  maintenance: MaintenanceSettings;
};

export function SettingsForm({ settings }: { settings: Settings }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [tab, setTab] = useState<"business" | "email" | "maintenance">("business");
  const [form, setForm] = useState({
    ...settings,
    maintenance: settings.maintenance ?? {
      enabled: false,
      title: "",
      message: "",
      expectedReturn: "",
    },
    taxRatePercent: String((settings.taxRateBps / 100).toFixed(2)),
  });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    try {
      const payload = {
        business: {
          businessName: form.businessName,
          legalName: form.legalName,
          email: form.email,
          phone: form.phone,
          website: form.website,
          address: form.address,
          defaultCurrency: form.defaultCurrency.toUpperCase(),
          taxEnabled: form.taxEnabled,
          taxRateBps: Math.round((Number(form.taxRatePercent) || 0) * 100),
          invoicePrefix: form.invoicePrefix,
          invoiceTerms: form.invoiceTerms,
          orderPrefix: form.orderPrefix,
        },
        email: form.emailNotifications,
        maintenance: form.maintenance,
      };
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "save_settings", settings: payload }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not save settings.");
      toast.success(
        tab === "maintenance"
          ? form.maintenance.enabled
            ? "Maintenance mode is ON — the website and dashboard now show the maintenance page."
            : "Maintenance mode is OFF — the website and dashboard are live again."
          : "Settings saved",
      );
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save settings.");
    } finally {
      setPending(false);
    }
  }

  const tabs = [
    { id: "business", label: "Business", icon: Building2 },
    { id: "email", label: "Email", icon: Mail },
    { id: "maintenance", label: "Maintenance", icon: Wrench },
  ] as const;

  return (
    <form onSubmit={save} className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-medium transition ${
                tab === t.id
                  ? "border-orange-500/40 bg-orange-500/15 text-white shadow-[0_12px_30px_-18px_rgba(249,115,22,0.9)]"
                  : "border-white/10 text-zinc-400 hover:border-orange-500/30 hover:bg-white/[0.03] hover:text-white"
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {t.label}
            </button>
          );
        })}
      </div>

      {tab === "business" && (
        <div className="brand-card space-y-5 p-6">
          <SectionHeader title="Business profile" description="Used on invoices and customer-facing documents." />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Business name" value={form.businessName} onChange={(v) => setForm({ ...form, businessName: v })} />
            <Field label="Legal name" value={form.legalName} onChange={(v) => setForm({ ...form, legalName: v })} />
            <Field label="Email" value={form.email} onChange={(v) => setForm({ ...form, email: v })} />
            <Field label="Phone" value={form.phone} onChange={(v) => setForm({ ...form, phone: v })} />
            <Field label="Website" value={form.website} onChange={(v) => setForm({ ...form, website: v })} />
            <Field label="Default currency" value={form.defaultCurrency} onChange={(v) => setForm({ ...form, defaultCurrency: v })} />
            <Field label="Order prefix" value={form.orderPrefix} onChange={(v) => setForm({ ...form, orderPrefix: v })} />
            <Field label="Invoice prefix" value={form.invoicePrefix} onChange={(v) => setForm({ ...form, invoicePrefix: v })} />
            <Field label="Tax rate (%)" type="number" value={form.taxRatePercent} onChange={(v) => setForm({ ...form, taxRatePercent: v })} />
          </div>
          <div>
            <label htmlFor="st-address" className="mb-1.5 block text-sm text-zinc-300">Business address</label>
            <textarea id="st-address" rows={3} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="brand-input" />
          </div>
          <div>
            <label htmlFor="st-terms" className="mb-1.5 block text-sm text-zinc-300">Invoice terms</label>
            <textarea id="st-terms" rows={3} value={form.invoiceTerms} onChange={(e) => setForm({ ...form, invoiceTerms: e.target.value })} className="brand-input" />
          </div>
          <label className="flex items-center gap-2.5 text-sm text-zinc-300">
            <input type="checkbox" checked={form.taxEnabled} onChange={(e) => setForm({ ...form, taxEnabled: e.target.checked })} className="h-4 w-4 rounded border-white/20 bg-white/[0.04] accent-orange-500" />
            Apply tax to new invoices
          </label>
        </div>
      )}

      {tab === "email" && (
        <div className="brand-card space-y-5 p-6">
          <SectionHeader title="Email notifications" description="Outbound email provider and sender identity." />
          <p className="rounded-xl border border-white/10 bg-white/[0.02] p-4 text-sm leading-relaxed text-zinc-400">
            Emails are sent with Resend when notifications are enabled below and RESEND_API_KEY is set.
            Without a provider key, messages are logged to the server console and never marked as delivered.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="st-provider" className="mb-1.5 block text-sm text-zinc-300">Provider</label>
              <select
                id="st-provider"
                value={form.emailNotifications.provider}
                onChange={(e) => setForm({ ...form, emailNotifications: { ...form.emailNotifications, provider: e.target.value } })}
                className="brand-input"
              >
                <option value="console">Console (log only)</option>
                <option value="resend">Resend</option>
              </select>
            </div>
            <Field label="From address" value={form.emailNotifications.fromAddress} onChange={(v) => setForm({ ...form, emailNotifications: { ...form.emailNotifications, fromAddress: v } })} />
          </div>
          <label className="flex items-center gap-2.5 text-sm text-zinc-300">
            <input type="checkbox" checked={form.emailNotifications.enabled} onChange={(e) => setForm({ ...form, emailNotifications: { ...form.emailNotifications, enabled: e.target.checked } })} className="h-4 w-4 rounded border-white/20 bg-white/[0.04] accent-orange-500" />
            Enable email notifications
          </label>
        </div>
      )}

      {tab === "maintenance" && (
        <div className="brand-card space-y-5 p-6">
          <SectionHeader
            title="Maintenance mode"
            description="Show a maintenance page on the public website and the client dashboard while you work. The admin panel, APIs and embedded widgets stay available."
          />

          <div
            className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 ${
              form.maintenance.enabled
                ? "border-amber-500/30 bg-amber-500/10"
                : "border-white/10 bg-white/[0.02]"
            }`}
          >
            <div>
              <p className="text-sm font-medium text-white">
                {form.maintenance.enabled ? "Maintenance mode is ON" : "Maintenance mode is OFF"}
              </p>
              <p className="mt-1 text-xs text-zinc-400">
                {form.maintenance.enabled
                  ? "Visitors on the website and signed-in customers on the dashboard see the maintenance page."
                  : "The website and dashboard are live and serving normal traffic."}
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
                form.maintenance.enabled
                  ? "border-amber-500/40 bg-amber-500/15 text-amber-200"
                  : "border-green-500/30 bg-green-500/15 text-green-200"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  form.maintenance.enabled ? "bg-amber-400" : "bg-green-400"
                }`}
                aria-hidden="true"
              />
              {form.maintenance.enabled ? "Active" : "Live"}
            </span>
          </div>

          <label className="flex items-start gap-2.5 text-sm text-zinc-300">
            <input
              type="checkbox"
              checked={form.maintenance.enabled}
              onChange={(e) =>
                setForm({
                  ...form,
                  maintenance: { ...form.maintenance, enabled: e.target.checked },
                })
              }
              className="mt-0.5 h-4 w-4 rounded border-white/20 bg-white/[0.04] accent-orange-500"
            />
            <span>
              Enable maintenance mode
              <span className="mt-0.5 block text-xs text-zinc-500">
                Takes effect immediately after saving. Admins can still sign in at /admin/login.
              </span>
            </span>
          </label>

          <div>
            <label htmlFor="st-maintenance-title" className="mb-1.5 block text-sm text-zinc-300">
              Page title
            </label>
            <input
              id="st-maintenance-title"
              type="text"
              maxLength={120}
              value={form.maintenance.title}
              onChange={(e) =>
                setForm({
                  ...form,
                  maintenance: { ...form.maintenance, title: e.target.value },
                })
              }
              placeholder="We're carrying out scheduled maintenance"
              className="brand-input"
            />
          </div>

          <div>
            <label htmlFor="st-maintenance-message" className="mb-1.5 block text-sm text-zinc-300">
              Message
            </label>
            <textarea
              id="st-maintenance-message"
              rows={5}
              maxLength={1200}
              value={form.maintenance.message}
              onChange={(e) =>
                setForm({
                  ...form,
                  maintenance: { ...form.maintenance, message: e.target.value },
                })
              }
              placeholder="Tell visitors what is happening and that their data is safe."
              className="brand-input"
            />
          </div>

          <div>
            <label htmlFor="st-maintenance-return" className="mb-1.5 block text-sm text-zinc-300">
              Expected return (optional)
            </label>
            <input
              id="st-maintenance-return"
              type="text"
              maxLength={160}
              value={form.maintenance.expectedReturn}
              onChange={(e) =>
                setForm({
                  ...form,
                  maintenance: { ...form.maintenance, expectedReturn: e.target.value },
                })
              }
              placeholder="e.g. Today at 18:00 UTC, or back within 30 minutes"
              className="brand-input"
            />
          </div>
        </div>
      )}

      <div className="flex gap-3">
        <button type="submit" disabled={pending} className="brand-btn-primary">
          {pending && <Loader2 className="h-4 w-4 animate-spin" />}
          {tab === "maintenance" ? "Save maintenance settings" : "Save settings"}
        </button>
      </div>
    </form>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  placeholder?: string;
}) {
  const id = `st-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm text-zinc-300">{label}</label>
      <input
        id={id}
        type={type}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="brand-input"
      />
    </div>
  );
}
