"use client";

import { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, CheckCircle2, Loader2 } from "lucide-react";

type Service = {
  id: number;
  title: string;
  slug: string;
  shortDescription: string;
};

type Package = {
  id: number;
  name: string;
  slug: string;
  tagline: string;
  billingType: string;
  setupPriceCents: number;
  priceCents: number;
  billingInterval: string | null;
  currency: string;
  features: string[];
  limitations: string[];
  serviceId: number | null;
  serviceTitle?: string | null;
};

function money(cents: number, currency: string) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
  }).format(cents / 100);
}

export function OrderForm({
  services,
  packages,
  defaultServiceId,
  defaultPackageId,
  defaultPaymentType,
}: {
  services: Service[];
  packages: Package[];
  defaultServiceId?: number | null;
  defaultPackageId?: number | null;
  defaultPaymentType?: "one_time" | "recurring" | "custom_quote";
}) {
  const router = useRouter();
  const params = useSearchParams();

  const [step, setStep] = useState(1);
  const [serviceId, setServiceId] = useState<number | null>(defaultServiceId ?? null);
  const [packageId, setPackageId] = useState<number | null>(defaultPackageId ?? null);
  const [paymentType, setPaymentType] = useState<"one_time" | "recurring" | "custom_quote">(
    defaultPaymentType ?? "one_time",
  );
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [form, setForm] = useState({
    customerName: "",
    email: "",
    businessName: "",
    country: "",
    websiteUrl: "",
    requirements: "",
    notes: "",
  });

  const selectedService = useMemo(
    () => services.find((s) => s.id === serviceId) ?? null,
    [services, serviceId],
  );
  const selectedPackage = useMemo(
    () => packages.find((p) => p.id === packageId) ?? null,
    [packages, packageId],
  );

  const currency = selectedPackage?.currency ?? "USD";
  const dueNow =
    paymentType === "recurring"
      ? selectedPackage?.setupPriceCents ?? 0
      : paymentType === "one_time"
        ? (selectedPackage?.priceCents ?? 0) + (selectedPackage?.setupPriceCents ?? 0)
        : 0;
  const recurring = paymentType === "recurring" ? selectedPackage?.priceCents ?? 0 : 0;
  const availablePackages = packages.filter(
    (p) => p.serviceId === null || p.serviceId === serviceId,
  );

  function set(field: string, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  function validateStepOne() {
    const next: Record<string, string> = {};
    if (!serviceId) next.serviceId = "Choose the service you need.";
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function validatePackageStep() {
    const next: Record<string, string> = {};
    if (paymentType !== "custom_quote" && !packageId) {
      next.packageId = "Choose a package, or request a custom quotation.";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function validateStepTwo() {
    const next: Record<string, string> = {};
    if (form.customerName.trim().length < 2) next.customerName = "Enter your full name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()))
      next.email = "Enter a valid email address.";
    if (form.requirements.trim().length < 10)
      next.requirements = "Tell us a little about what you need (at least 10 characters).";
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function submit() {
    if (!validateStepTwo()) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          serviceId,
          packageId: paymentType === "custom_quote" ? null : packageId,
          paymentType,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        if (json.issues) {
          const mapped: Record<string, string> = {};
          for (const issue of json.issues) mapped[issue.path] = issue.message;
          setErrors(mapped);
        }
        throw new Error(json.error ?? "We could not submit your order.");
      }
      toast.success("Order submitted");
      router.push(`/order/${json.data.orderNumber}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "We could not submit your order.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
      <div className="brand-card p-6 sm:p-8">
        <ol className="mb-8 flex items-center gap-3 text-sm">
          {["Service", "Package", "Details"].map((label, index) => {
            const n = index + 1;
            return (
              <li key={label} className="flex items-center gap-3">
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold ${
                    step >= n
                      ? "bg-gradient-to-br from-violet-600 to-fuchsia-600 text-white"
                      : "border border-white/15 text-zinc-500"
                  }`}
                >
                  {step > n ? <CheckCircle2 className="h-4 w-4" /> : n}
                </span>
                <span className={step >= n ? "text-white" : "text-zinc-500"}>{label}</span>
                {index < 2 && <span className="h-px w-6 bg-white/10 sm:w-12" />}
              </li>
            );
          })}
        </ol>

        {step === 1 && (
          <div>
            <h2 className="text-xl font-semibold text-white">Which service do you need?</h2>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {services.map((service) => (
                <button
                  key={service.id}
                  type="button"
                  onClick={() => {
                    setServiceId(service.id);
                    setPackageId(null);
                  }}
                  className={`rounded-xl border p-4 text-left transition ${
                    serviceId === service.id
                      ? "border-violet-500 bg-violet-500/10"
                      : "border-white/10 hover:border-white/25"
                  }`}
                >
                  <span className="block text-sm font-medium text-white">{service.title}</span>
                  <span className="mt-1 block text-xs leading-relaxed text-zinc-400">
                    {service.shortDescription}
                  </span>
                </button>
              ))}
            </div>
            {errors.serviceId && (
              <p className="mt-3 text-sm text-red-400">{errors.serviceId}</p>
            )}
          </div>
        )}

        {step === 2 && (
          <div>
            <h2 className="text-xl font-semibold text-white">Choose how you want to pay</h2>
            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              {(
                [
                  { value: "one_time", label: "One-time", hint: "Pay once for the build" },
                  { value: "recurring", label: "Monthly", hint: "Setup + monthly plan" },
                  { value: "custom_quote", label: "Custom quote", hint: "We price it for you" },
                ] as const
              ).map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => {
                    setPaymentType(option.value);
                    if (option.value === "custom_quote") setPackageId(null);
                  }}
                  className={`rounded-xl border p-4 text-left transition ${
                    paymentType === option.value
                      ? "border-violet-500 bg-violet-500/10"
                      : "border-white/10 hover:border-white/25"
                  }`}
                >
                  <span className="block text-sm font-medium text-white">{option.label}</span>
                  <span className="mt-1 block text-xs text-zinc-400">{option.hint}</span>
                </button>
              ))}
            </div>

            {paymentType !== "custom_quote" && (
              <div className="mt-7">
                <h3 className="text-sm font-medium text-zinc-300">Available packages</h3>
                <div className="mt-3 space-y-3">
                  {availablePackages.map((pkg) => (
                      <button
                        key={pkg.id}
                        type="button"
                        onClick={() => setPackageId(pkg.id)}
                        className={`w-full rounded-xl border p-4 text-left transition ${
                          packageId === pkg.id
                            ? "border-violet-500 bg-violet-500/10"
                            : "border-white/10 hover:border-white/25"
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-medium text-white">{pkg.name}</span>
                          <span className="text-sm text-violet-300">
                            {pkg.billingType === "recurring"
                              ? `${money(pkg.priceCents, pkg.currency)} /${pkg.billingInterval ?? "month"}`
                              : `${money(pkg.priceCents, pkg.currency)} one-time`}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-zinc-400">{pkg.tagline}</p>
                        {pkg.setupPriceCents > 0 && (
                          <p className="mt-1 text-xs text-zinc-500">
                            Includes {money(pkg.setupPriceCents, pkg.currency)} setup
                          </p>
                        )}
                      </button>
                    ))}
                </div>
                {availablePackages.length === 0 && (
                  <p className="rounded-xl border border-white/10 bg-white/[0.02] p-4 text-sm text-zinc-400">
                    No fixed packages are listed for this service yet. Choose{" "}
                    <button
                      type="button"
                      onClick={() => {
                        setPaymentType("custom_quote");
                        setPackageId(null);
                        setErrors({});
                      }}
                      className="font-medium text-violet-300 underline underline-offset-2"
                    >
                      Custom quote
                    </button>{" "}
                    and we will price it for you.
                  </p>
                )}
                {errors.packageId && (
                  <p className="mt-3 text-sm text-red-400">{errors.packageId}</p>
                )}
              </div>
            )}

            {paymentType === "custom_quote" && (
              <p className="mt-5 rounded-xl border border-white/10 bg-white/[0.02] p-4 text-sm text-zinc-400">
                We will review your requirements and reply with a fixed price,
                timeline and payment request. No payment is taken now.
              </p>
            )}
          </div>
        )}

        {step === 3 && (
          <div>
            <h2 className="text-xl font-semibold text-white">Your details</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <Field
                label="Full name"
                value={form.customerName}
                onChange={(v) => set("customerName", v)}
                error={errors.customerName}
                autoComplete="name"
                required
              />
              <Field
                label="Email"
                type="email"
                value={form.email}
                onChange={(v) => set("email", v)}
                error={errors.email}
                autoComplete="email"
                required
              />
              <Field
                label="Business name"
                value={form.businessName}
                onChange={(v) => set("businessName", v)}
                error={errors.businessName}
                autoComplete="organization"
              />
              <Field
                label="Country"
                value={form.country}
                onChange={(v) => set("country", v)}
                error={errors.country}
                autoComplete="country-name"
              />
              <div className="sm:col-span-2">
                <Field
                  label="Website URL"
                  value={form.websiteUrl}
                  onChange={(v) => set("websiteUrl", v)}
                  error={errors.websiteUrl}
                  autoComplete="url"
                  placeholder="https://"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-sm text-zinc-300" htmlFor="requirements">
                  Business requirements <span className="text-red-400">*</span>
                </label>
                <textarea
                  id="requirements"
                  rows={5}
                  value={form.requirements}
                  onChange={(e) => set("requirements", e.target.value)}
                  placeholder="What should the bot or automation do? Which tools should it connect to?"
                  className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-3 text-sm text-white outline-none transition focus:border-violet-500"
                />
                {errors.requirements && (
                  <p className="mt-1.5 text-sm text-red-400">{errors.requirements}</p>
                )}
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-sm text-zinc-300" htmlFor="notes">
                  Additional notes
                </label>
                <textarea
                  id="notes"
                  rows={3}
                  value={form.notes}
                  onChange={(e) => set("notes", e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-3 text-sm text-white outline-none transition focus:border-violet-500"
                />
              </div>
            </div>
          </div>
        )}

        <div className="mt-8 flex items-center justify-between border-t border-white/10 pt-6">
          <button
            type="button"
            onClick={() => setStep((s) => Math.max(1, s - 1))}
            disabled={step === 1 || submitting}
            className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-4 py-2.5 text-sm text-white transition hover:bg-white/5 disabled:opacity-40"
          >
            <ArrowLeft className="h-4 w-4" /> Back
          </button>

          {step < 3 ? (
            <button
              type="button"
              onClick={() => {
                if (step === 1 ? validateStepOne() : validatePackageStep()) {
                  setErrors({});
                  setStep((s) => s + 1);
                }
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-5 py-2.5 text-sm font-medium text-white transition hover:opacity-90"
            >
              Continue <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={submit}
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-5 py-2.5 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Submitting…
                </>
              ) : (
                "Place order"
              )}
            </button>
          )}
        </div>
      </div>

      <aside className="brand-card h-fit p-6">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">
          Order summary
        </h2>
        <dl className="mt-5 space-y-3 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-zinc-400">Service</dt>
            <dd className="text-right text-white">{selectedService?.title ?? "—"}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-zinc-400">Package</dt>
            <dd className="text-right text-white">
              {paymentType === "custom_quote" ? "Custom quotation" : selectedPackage?.name ?? "Not selected yet"}
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-zinc-400">Billing</dt>
            <dd className="text-right text-white">
              {paymentType === "recurring"
                ? `Recurring (${selectedPackage?.billingInterval ?? "monthly"})`
                : paymentType === "one_time"
                  ? "One-time"
                  : "To be quoted"}
            </dd>
          </div>
          <div className="flex justify-between gap-4 border-t border-white/10 pt-3">
            <dt className="text-zinc-400">Due after approval</dt>
            <dd className="text-right text-white">{money(dueNow, currency)}</dd>
          </div>
          {recurring > 0 && (
            <div className="flex justify-between gap-4">
              <dt className="text-zinc-400">Then per month</dt>
              <dd className="text-right text-white">{money(recurring, currency)}</dd>
            </div>
          )}
        </dl>
        <p className="mt-5 rounded-lg border border-white/10 bg-white/[0.02] p-3 text-xs leading-relaxed text-zinc-500">
          Payment is requested by our team after the scope is confirmed. You will
          receive a Payoneer payment reference and instructions.
        </p>
      </aside>
    </div>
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
      <label className="mb-1.5 block text-sm text-zinc-300" htmlFor={id}>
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
