"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Building2, Loader2, Mail, Wallet } from "lucide-react";
import { SectionHeader } from "@/components/ui-blocks";

type Settings = {
  businessName: string;
  legalName: string;
  email: string;
  phone: string;
  website: string;
  logoUrl: string;
  address: string;
  country: string;
  supportedCurrencies: string[];
  defaultCurrency: string;
  taxEnabled: boolean;
  taxRateBps: number;
  invoicePrefix: string;
  invoiceTerms: string;
  orderPrefix: string;
  payoneer: {
    enabled: boolean;
    accountName: string;
    accountEmail: string;
    paymentLink: string;
    paymentInstructions: string;
    referencePrefix: string;
    mode: "manual_request" | "payment_link";
  };
  emailNotifications: {
    enabled: boolean;
    provider: string;
    fromAddress: string;
  };
};

export function SettingsForm({ settings }: { settings: Settings }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [tab, setTab] = useState<"business" | "payoneer" | "email">("business");
  const [form, setForm] = useState({
    ...settings,
    supportedCurrencies: settings.supportedCurrencies.join(", "),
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
          logoUrl: form.logoUrl,
          address: form.address,
          country: form.country,
          supportedCurrencies: form.supportedCurrencies
            .split(",")
            .map((c) => c.trim().toUpperCase())
            .filter((c) => c.length === 3),
          defaultCurrency: form.defaultCurrency.toUpperCase(),
          taxEnabled: form.taxEnabled,
          taxRateBps: Math.round((Number(form.taxRatePercent) || 0) * 100),
          invoicePrefix: form.invoicePrefix,
          invoiceTerms: form.invoiceTerms,
          orderPrefix: form.orderPrefix,
        },
        payoneer: form.payoneer,
        email: form.emailNotifications,
      };
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "save_settings", settings: payload }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not save settings.");
      toast.success("Settings saved");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save settings.");
    } finally {
      setPending(false);
    }
  }

  const tabs = [
    { id: "business", label: "Business", icon: Building2 },
    { id: "payoneer", label: "Payoneer", icon: Wallet },
    { id: "email", label: "Email", icon: Mail },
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
                  ? "border-violet-500/40 bg-violet-500/15 text-white shadow-[0_12px_30px_-18px_rgba(139,92,246,0.9)]"
                  : "border-white/10 text-zinc-400 hover:border-violet-500/30 hover:bg-white/[0.03] hover:text-white"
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
            <Field label="Logo URL" value={form.logoUrl} onChange={(v) => setForm({ ...form, logoUrl: v })} />
            <Field label="Country" value={form.country} onChange={(v) => setForm({ ...form, country: v })} />
            <Field label="Supported currencies (comma separated)" value={form.supportedCurrencies} onChange={(v) => setForm({ ...form, supportedCurrencies: v })} placeholder="USD, EUR" />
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
            <input type="checkbox" checked={form.taxEnabled} onChange={(e) => setForm({ ...form, taxEnabled: e.target.checked })} className="h-4 w-4 rounded border-white/20 bg-white/[0.04] accent-violet-500" />
            Apply tax to new invoices
          </label>
        </div>
      )}

      {tab === "payoneer" && (
        <div className="brand-card space-y-5 p-6">
          <SectionHeader title="Payoneer collection" description="Customer payment instructions and reference settings." />
          <div className="rounded-xl border border-amber-500/25 bg-amber-500/[0.05] p-4 text-sm leading-relaxed text-amber-200/90">
            No Payoneer API is connected. Payments are verified manually: you confirm the transfer in Payoneer,
            then record and verify it in the Payments screen. Recurring plans are manually invoiced and never
            auto-charged. Never store card numbers or CVVs.
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Account name" value={form.payoneer.accountName} onChange={(v) => setForm({ ...form, payoneer: { ...form.payoneer, accountName: v } })} />
            <Field label="Account email" value={form.payoneer.accountEmail} onChange={(v) => setForm({ ...form, payoneer: { ...form.payoneer, accountEmail: v } })} />
            <Field label="Payment link (optional)" value={form.payoneer.paymentLink} onChange={(v) => setForm({ ...form, payoneer: { ...form.payoneer, paymentLink: v } })} />
            <Field label="Reference prefix" value={form.payoneer.referencePrefix} onChange={(v) => setForm({ ...form, payoneer: { ...form.payoneer, referencePrefix: v } })} />
            <div>
              <label htmlFor="st-mode" className="mb-1.5 block text-sm text-zinc-300">Collection mode</label>
              <select id="st-mode" value={form.payoneer.mode} onChange={(e) => setForm({ ...form, payoneer: { ...form.payoneer, mode: e.target.value as "manual_request" | "payment_link" } })} className="brand-input">
                <option value="manual_request">Manual payment request</option>
                <option value="payment_link">Payment link</option>
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="st-instructions" className="mb-1.5 block text-sm text-zinc-300">Payment instructions</label>
            <textarea id="st-instructions" rows={4} value={form.payoneer.paymentInstructions} onChange={(e) => setForm({ ...form, payoneer: { ...form.payoneer, paymentInstructions: e.target.value } })} className="brand-input" />
          </div>
          <label className="flex items-center gap-2.5 text-sm text-zinc-300">
            <input type="checkbox" checked={form.payoneer.enabled} onChange={(e) => setForm({ ...form, payoneer: { ...form.payoneer, enabled: e.target.checked } })} className="h-4 w-4 rounded border-white/20 bg-white/[0.04] accent-violet-500" />
            Show Payoneer instructions to customers at checkout
          </label>
        </div>
      )}

      {tab === "email" && (
        <div className="brand-card space-y-5 p-6">
          <SectionHeader title="Email notifications" description="Outbound email provider and sender identity." />
          <p className="rounded-xl border border-white/10 bg-white/[0.02] p-4 text-sm leading-relaxed text-zinc-400">
            Email currently logs to the server console. Enable a provider by setting EMAIL_PROVIDER and
            RESEND_API_KEY in the environment — no messages are marked as delivered unless the provider succeeds.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Provider" value={form.emailNotifications.provider} onChange={(v) => setForm({ ...form, emailNotifications: { ...form.emailNotifications, provider: v } })} placeholder="console" />
            <Field label="From address" value={form.emailNotifications.fromAddress} onChange={(v) => setForm({ ...form, emailNotifications: { ...form.emailNotifications, fromAddress: v } })} />
          </div>
          <label className="flex items-center gap-2.5 text-sm text-zinc-300">
            <input type="checkbox" checked={form.emailNotifications.enabled} onChange={(e) => setForm({ ...form, emailNotifications: { ...form.emailNotifications, enabled: e.target.checked } })} className="h-4 w-4 rounded border-white/20 bg-white/[0.04] accent-violet-500" />
            Enable email notifications
          </label>
        </div>
      )}

      <div className="flex gap-3">
        <button type="submit" disabled={pending} className="brand-btn-primary">
          {pending && <Loader2 className="h-4 w-4 animate-spin" />} Save settings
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
