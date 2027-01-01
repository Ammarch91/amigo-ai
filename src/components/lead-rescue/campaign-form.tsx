"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Eye,
  Loader2,
  Plus,
  Save,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";

export type CampaignConfig = {
  enabled: boolean;
  steps: { hours: number; subject: string; body: string }[];
  maxEmails: number;
  dailyLimit: number;
  tone: string;
  timezone: string;
  workdayStartHour: number;
  workdayEndHour: number;
  fromName: string;
};

const TIMEZONES = [
  "UTC",
  "Europe/London",
  "Europe/Dublin",
  "Europe/Paris",
  "Europe/Berlin",
  "Europe/Madrid",
  "Europe/Rome",
  "Europe/Amsterdam",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "America/Sao_Paulo",
  "Asia/Dubai",
  "Asia/Karachi",
  "Asia/Kolkata",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Australia/Sydney",
];

const TONES = ["", "friendly", "professional", "casual", "enthusiastic", "concise"];

function hourLabel(hours: number) {
  if (hours % 24 === 0) {
    const days = hours / 24;
    return `${days} day${days === 1 ? "" : "s"}`;
  }
  if (hours > 24) {
    const days = Math.floor(hours / 24);
    const rest = hours % 24;
    return `${days}d ${rest}h`;
  }
  return `${hours} hour${hours === 1 ? "" : "s"}`;
}

function sourceLabel(source: string) {
  if (source === "ai") return "AI personalised";
  if (source === "template") return "Your template";
  return "Fallback copy";
}

export function CampaignForm({
  projectId,
  initial,
  canPreview,
  deliveryReady,
}: {
  projectId: number;
  initial: CampaignConfig;
  canPreview: boolean;
  deliveryReady: boolean;
}) {
  const router = useRouter();
  const [form, setForm] = useState<CampaignConfig>(initial);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState<number | null>(null);
  const [preview, setPreview] = useState<{
    subject: string;
    body: string;
    source: string;
    stepIndex: number;
  } | null>(null);

  function updateStep(index: number, patch: Partial<CampaignConfig["steps"][number]>) {
    setForm((current) => ({
      ...current,
      steps: current.steps.map((step, i) => (i === index ? { ...step, ...patch } : step)),
    }));
  }

  function addStep() {
    setForm((current) => {
      if (current.steps.length >= 5) return current;
      const last = current.steps[current.steps.length - 1];
      const hours = (last?.hours ?? 0) + 48;
      return {
        ...current,
        steps: [...current.steps, { hours, subject: "", body: "" }],
      };
    });
  }

  function removeStep(index: number) {
    setForm((current) => ({
      ...current,
      steps: current.steps.filter((_, i) => i !== index),
    }));
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;
    setError(null);

    if (form.steps.length === 0) {
      setError("Add at least one follow-up email.");
      return;
    }
    for (let i = 1; i < form.steps.length; i += 1) {
      if (form.steps[i].hours <= form.steps[i - 1].hours) {
        setError("Each follow-up delay must be later than the previous one.");
        return;
      }
    }
    if (form.workdayEndHour <= form.workdayStartHour) {
      setError("The sending window must end after it starts.");
      return;
    }

    setPending(true);
    try {
      const res = await fetch(`/api/account/projects/${projectId}/lead-rescue`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (res.status === 401 || res.status === 403) {
        router.push("/auth/sign-in");
        return;
      }
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not save the campaign.");
      toast.success(form.enabled ? "Lead Rescue is live" : "Lead Rescue settings saved");
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not save the campaign.";
      setError(message);
      toast.error(message);
    } finally {
      setPending(false);
    }
  }

  async function loadPreview(stepIndex: number) {
    if (previewLoading !== null) return;
    setPreviewLoading(stepIndex);
    setError(null);
    try {
      const res = await fetch("/api/account/lead-rescue/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, stepIndex }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not draft a preview.");
      setPreview({
        subject: json.data.subject,
        body: json.data.body,
        source: json.data.source,
        stepIndex,
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not draft a preview.");
    } finally {
      setPreviewLoading(null);
    }
  }

  return (
    <form onSubmit={save} className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-white/[0.08] bg-white/[0.02] p-4">
        <div className="min-w-0">
          <p className="text-sm font-medium text-white">
            {form.enabled ? "Autopilot is on" : "Autopilot is off"}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-zinc-500">
            {form.enabled
              ? "New leads are enrolled automatically and followed up until they book, reply or unsubscribe."
              : "Turn this on to enrol new leads and start the follow-up sequence."}
          </p>
        </div>
        <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm text-zinc-300">
          <input
            type="checkbox"
            checked={form.enabled}
            onChange={(e) => setForm({ ...form, enabled: e.target.checked })}
            className="h-4 w-4 rounded border-white/20 bg-white/[0.04] accent-emerald-500"
          />
          Enable
        </label>
      </div>

      {!deliveryReady ? (
        <p className="rounded-2xl border border-amber-500/25 bg-amber-500/[0.06] px-4 py-3 text-xs leading-relaxed text-amber-200">
          No email delivery is connected yet, so follow-ups are logged instead of sent. Connect
          Gmail in Integrations (Growth plan and above) or ask your admin to enable an email
          provider.
        </p>
      ) : null}

      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-white">Follow-up sequence</p>
            <p className="mt-0.5 text-xs text-zinc-500">
              The first delay starts at lead capture; later delays start after the previous
              email is sent.
            </p>
          </div>
          {form.steps.length < 5 ? (
            <button type="button" onClick={addStep} className="brand-btn-secondary px-3 py-1.5 text-xs">
              <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add step
            </button>
          ) : null}
        </div>

        {form.steps.map((step, index) => (
          <div key={index} className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
            <div className="flex flex-wrap items-end gap-3">
              <div className="w-full sm:w-[150px]">
                <label
                  htmlFor={`step-hours-${index}`}
                  className="mb-1.5 block text-xs text-zinc-400"
                >
                  Delay (hours)
                </label>
                <input
                  id={`step-hours-${index}`}
                  type="number"
                  min={1}
                  max={1440}
                  value={step.hours}
                  onChange={(e) => updateStep(index, { hours: Number(e.target.value) || 1 })}
                  className="brand-input"
                />
              </div>
              <p className="pb-2.5 text-xs text-zinc-500">
                Email {index + 1} · {hourLabel(step.hours)}
              </p>
              <div className="ml-auto flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => loadPreview(index)}
                  disabled={!canPreview || previewLoading !== null}
                  title={canPreview ? "Preview the personalised email" : "Capture a lead first"}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-xs text-zinc-300 transition hover:border-emerald-500/30 hover:text-white disabled:opacity-50"
                >
                  {previewLoading === index ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  Preview
                </button>
                {form.steps.length > 1 ? (
                  <button
                    type="button"
                    onClick={() => removeStep(index)}
                    aria-label={`Remove follow-up ${index + 1}`}
                    className="rounded-lg border border-white/10 p-1.5 text-zinc-500 transition hover:border-red-500/30 hover:text-red-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                ) : null}
              </div>
            </div>

            <div className="mt-3 grid gap-3">
              <div>
                <label
                  htmlFor={`step-subject-${index}`}
                  className="mb-1.5 block text-xs text-zinc-400"
                >
                  Subject (optional)
                </label>
                <input
                  id={`step-subject-${index}`}
                  value={step.subject}
                  onChange={(e) => updateStep(index, { subject: e.target.value })}
                  placeholder="Leave blank to let AI write it"
                  className="brand-input"
                />
              </div>
              <div>
                <label
                  htmlFor={`step-body-${index}`}
                  className="mb-1.5 block text-xs text-zinc-400"
                >
                  Email body (optional)
                </label>
                <textarea
                  id={`step-body-${index}`}
                  rows={3}
                  value={step.body}
                  onChange={(e) => updateStep(index, { body: e.target.value })}
                  placeholder="Leave blank to let AI write a personalised email from your business info. Or write your own and use {first_name}, {business_name} and {agent_name}."
                  className="brand-input"
                />
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
        <p className="text-sm font-medium text-white">Guardrails</p>
        <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="rescue-max-emails" className="mb-1.5 block text-xs text-zinc-400">
              Max emails per lead
            </label>
            <input
              id="rescue-max-emails"
              type="number"
              min={1}
              max={5}
              value={form.maxEmails}
              onChange={(e) => setForm({ ...form, maxEmails: Number(e.target.value) || 1 })}
              className="brand-input"
            />
          </div>
          <div>
            <label htmlFor="rescue-daily-limit" className="mb-1.5 block text-xs text-zinc-400">
              Daily send limit
            </label>
            <input
              id="rescue-daily-limit"
              type="number"
              min={1}
              max={200}
              value={form.dailyLimit}
              onChange={(e) => setForm({ ...form, dailyLimit: Number(e.target.value) || 1 })}
              className="brand-input"
            />
          </div>
          <div>
            <label htmlFor="rescue-window-start" className="mb-1.5 block text-xs text-zinc-400">
              Send window start
            </label>
            <select
              id="rescue-window-start"
              value={form.workdayStartHour}
              onChange={(e) => setForm({ ...form, workdayStartHour: Number(e.target.value) })}
              className="brand-input"
            >
              {Array.from({ length: 24 }, (_, hour) => (
                <option key={hour} value={hour}>
                  {String(hour).padStart(2, "0")}:00
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="rescue-window-end" className="mb-1.5 block text-xs text-zinc-400">
              Send window end
            </label>
            <select
              id="rescue-window-end"
              value={form.workdayEndHour}
              onChange={(e) => setForm({ ...form, workdayEndHour: Number(e.target.value) })}
              className="brand-input"
            >
              {Array.from({ length: 24 }, (_, i) => i + 1).map((hour) => (
                <option key={hour} value={hour}>
                  {String(hour === 24 ? 0 : hour).padStart(2, "0")}:00
                  {hour === 24 ? " (midnight)" : ""}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="rescue-timezone" className="mb-1.5 block text-xs text-zinc-400">
              Timezone
            </label>
            <input
              id="rescue-timezone"
              list="rescue-timezones"
              value={form.timezone}
              onChange={(e) => setForm({ ...form, timezone: e.target.value })}
              className="brand-input"
              placeholder="Europe/London"
            />
            <datalist id="rescue-timezones">
              {TIMEZONES.map((timezone) => (
                <option key={timezone} value={timezone} />
              ))}
            </datalist>
          </div>
          <div>
            <label htmlFor="rescue-tone" className="mb-1.5 block text-xs text-zinc-400">
              AI tone
            </label>
            <select
              id="rescue-tone"
              value={form.tone}
              onChange={(e) => setForm({ ...form, tone: e.target.value })}
              className="brand-input"
            >
              {TONES.map((tone) => (
                <option key={tone} value={tone}>
                  {tone ? tone.charAt(0).toUpperCase() + tone.slice(1) : "Use assistant tone"}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="rescue-from-name" className="mb-1.5 block text-xs text-zinc-400">
              Sign-off name (optional)
            </label>
            <input
              id="rescue-from-name"
              value={form.fromName}
              onChange={(e) => setForm({ ...form, fromName: e.target.value })}
              placeholder="e.g. Sarah from Amigo"
              className="brand-input"
            />
          </div>
        </div>
        <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-zinc-500">
          <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-300" aria-hidden="true" />
          Emails are personalised only from your assistant&apos;s business info — nothing is
          invented. Every email includes an unsubscribe link, and sequences stop automatically on
          booking, reply, status change or unsubscribe.
        </p>
      </div>

      {error ? (
        <p className="rounded-xl border border-red-500/25 bg-red-500/[0.06] px-3.5 py-2.5 text-sm text-red-300">
          {error}
        </p>
      ) : null}

      <div className="flex justify-end">
        <button type="submit" disabled={pending} className="brand-btn-primary">
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {pending ? "Saving…" : "Save campaign"}
        </button>
      </div>

      {preview ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4 backdrop-blur-sm sm:items-center">
          <div className="brand-panel max-h-[85vh] w-full max-w-xl overflow-y-auto p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="brand-eyebrow">Email preview · step {preview.stepIndex + 1}</p>
                <p className="mt-2 text-sm font-medium text-white">{preview.subject}</p>
                <span className="mt-1 inline-flex rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-emerald-200">
                  {sourceLabel(preview.source)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPreview(null)}
                aria-label="Close preview"
                className="rounded-lg border border-white/10 p-2 text-zinc-400 transition hover:border-emerald-500/40 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <pre className="mt-4 whitespace-pre-wrap break-words rounded-xl border border-white/[0.07] bg-white/[0.02] p-4 font-sans text-sm leading-relaxed text-zinc-300">
              {preview.body}
            </pre>
            <p className="mt-3 text-xs text-zinc-500">
              The unsubscribe footer is added automatically when the email is sent.
            </p>
          </div>
        </div>
      ) : null}
    </form>
  );
}
