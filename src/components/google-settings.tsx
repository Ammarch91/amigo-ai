"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { BookingManager } from "@/components/booking-manager";
import { useConfirm } from "@/components/ui/confirm-dialog";
import {
  CalendarClock,
  Check,
  CircleAlert,
  Copy,
  ExternalLink,
  Loader2,
  Mail,
  PlugZap,
  RotateCw,
  Send,
  Table2,
  Unplug,
} from "lucide-react";

type GoogleStatus = {
  configured: boolean;
  redirectUri: string;
  connection:
    | { connected: false }
    | { connected: true; email: string; scopeReady: boolean; connectedAt: string };
  settings: {
    bookingEnabled: boolean;
    notifyEnabled: boolean;
    notifyEmail: string;
    sheetId: string;
    timezone: string;
    durationMinutes: number;
    windowDays: number;
    workdayStartHour: number;
    workdayEndHour: number;
  };
  plan: {
    hasAccess: boolean;
    planName: string;
    features: { calendarBooking: boolean; gmailSheets: boolean };
  };
};

const inputClass =
  "w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white outline-none transition placeholder:text-zinc-600 focus:border-emerald-500 disabled:opacity-60";

const DURATIONS = [15, 30, 45, 60];
const HOURS = Array.from({ length: 25 }, (_, index) => index);

function Toggle({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition disabled:opacity-50 ${
        checked ? "border-emerald-400/60 bg-emerald-500/70" : "border-white/15 bg-white/10"
      }`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white transition ${
          checked ? "translate-x-6" : "translate-x-1"
        }`}
      />
    </button>
  );
}

export function GoogleSettings({ projectId }: { projectId: number }) {
  const confirm = useConfirm();
  const apiBase = `/api/google/status?projectId=${projectId}`;
  const [status, setStatus] = useState<GoogleStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [testing, setTesting] = useState(false);
  const [copied, setCopied] = useState(false);

  const [form, setForm] = useState<GoogleStatus["settings"] | null>(null);

  const timezones = useMemo(() => {
    try {
      const values = (
        Intl as unknown as { supportedValuesOf?: (key: string) => string[] }
      ).supportedValuesOf?.("timeZone");
      return values ?? [];
    } catch {
      return [];
    }
  }, []);

  const load = useCallback(async () => {
    try {
      const res = await fetch(apiBase, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not load Google settings.");
      const data = json.data as GoogleStatus;
      setStatus(data);
      setForm(data.settings);
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Could not load Google settings.");
    } finally {
      setLoading(false);
    }
  }, [apiBase]);

  useEffect(() => {
    let active = true;
    async function run() {
      try {
        const res = await fetch(apiBase, { cache: "no-store" });
        const json = await res.json();
        if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not load Google settings.");
        const data = json.data as GoogleStatus;
        if (active) {
          setStatus(data);
          setForm(data.settings);
          setLoadError(null);
        }
      } catch (err) {
        if (active) {
          setLoadError(err instanceof Error ? err.message : "Could not load Google settings.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void run();
    return () => {
      active = false;
    };
  }, [apiBase]);

  useEffect(() => {
    const param = new URLSearchParams(window.location.search).get("google");
    if (!param) return;
    const messages: Record<string, [string, "success" | "error"]> = {
      connected: ["Google account connected", "success"],
      denied: ["Google access was cancelled", "error"],
      error: ["Google connection failed. Please try again.", "error"],
      invalid_state: ["That connection link expired. Please try again.", "error"],
      not_configured: ["Google isn't configured on this server yet.", "error"],
    };
    const entry = messages[param];
    if (entry) toast[entry[1]](entry[0]);
    const url = new URL(window.location.href);
    url.searchParams.delete("google");
    window.history.replaceState({}, "", url.toString());
  }, []);

  function update<K extends keyof GoogleStatus["settings"]>(
    key: K,
    value: GoogleStatus["settings"][K],
  ) {
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev));
  }

  async function save() {
    if (!form) return;
    setSaving(true);
    try {
      const allowBooking = Boolean(
        status?.plan?.hasAccess && status.plan.features.calendarBooking,
      );
      const allowGmail = Boolean(
        status?.plan?.hasAccess && status.plan.features.gmailSheets,
      );
      const payload = {
        ...form,
        bookingEnabled: allowBooking ? form.bookingEnabled : false,
        notifyEnabled: allowGmail ? form.notifyEnabled : false,
        sheetId: allowGmail ? form.sheetId : "",
      };
      const res = await fetch(`/api/account/projects/${projectId}/google`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not save Google settings.");
      setStatus((prev) => (prev ? { ...prev, settings: json.data.settings } : prev));
      setForm(json.data.settings);
      toast.success("Google settings saved");
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save Google settings.");
    } finally {
      setSaving(false);
    }
  }

  async function disconnect() {
    const confirmed = await confirm({
      title: "Disconnect Google?",
      description:
        "Booking and email notifications will stop until you reconnect your Google account.",
      confirmLabel: "Disconnect Google",
      cancelLabel: "Keep connected",
      tone: "danger",
    });
    if (!confirmed) return;
    setDisconnecting(true);
    try {
      const res = await fetch("/api/google/disconnect", { method: "POST" });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not disconnect.");
      toast.success("Google disconnected");
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not disconnect.");
    } finally {
      setDisconnecting(false);
    }
  }

  async function sendTest() {
    setTesting(true);
    try {
      const res = await fetch(`/api/account/projects/${projectId}/google/test`, { method: "POST" });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Test email failed.");
      toast.success(`Test email sent to ${json.data.to}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Test email failed.");
    } finally {
      setTesting(false);
    }
  }

  async function copyRedirect() {
    if (!status) return;
    try {
      await navigator.clipboard.writeText(status.redirectUri);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy. Select the URL manually.");
    }
  }

  if (loading) {
    return (
      <section className="brand-card flex items-center gap-2 p-6 text-sm text-zinc-400">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading Google integration…
      </section>
    );
  }

  if (loadError || !status || !form) {
    return (
      <section className="brand-card p-6">
        <p className="flex items-center gap-2 text-sm text-red-400">
          <CircleAlert className="h-4 w-4" /> {loadError ?? "Could not load Google settings."}
        </p>
        <button
          type="button"
          onClick={() => {
            setLoading(true);
            void load();
          }}
          className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs text-white transition hover:bg-white/5"
        >
          <RotateCw className="h-3.5 w-3.5" /> Try again
        </button>
      </section>
    );
  }

  const connected = status.connection.connected;
  const canBook = status.plan.hasAccess && status.plan.features.calendarBooking;
  const canGmail = status.plan.hasAccess && status.plan.features.gmailSheets;

  return (
    <section className="space-y-5">
      <div className="brand-card p-6">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300">
            <PlugZap className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-white">Google workspace</h2>
            <p className="mt-1 text-sm text-zinc-400">
              Let your published assistant book calls on your calendar and send every
              new lead to Gmail or a Google Sheet.
            </p>
          </div>
        </div>

        {!status.configured ? (
          <div className="mt-5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm">
            <p className="font-medium text-amber-200">Server setup required</p>
            <ol className="mt-2 list-decimal space-y-2 pl-5 text-amber-100/80">
              <li>
                In Google Cloud Console create an OAuth client of type{" "}
                <span className="text-white">Web application</span>.
              </li>
              <li>
                Add this authorized redirect URI:
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <code className="max-w-full break-all rounded-lg bg-black/40 px-3 py-2 text-xs text-emerald-200">
                    {status.redirectUri}
                  </code>
                  <button
                    type="button"
                    onClick={() => void copyRedirect()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs text-white transition hover:bg-white/5"
                  >
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? "Copied" : "Copy"}
                  </button>
                </div>
              </li>
              <li>
                Set <code className="text-emerald-200">GOOGLE_CLIENT_ID</code> and{" "}
                <code className="text-emerald-200">GOOGLE_CLIENT_SECRET</code> in the app
                environment, then reload this page.
              </li>
            </ol>
            <p className="mt-3 text-xs text-amber-100/70">
              While the OAuth app is in testing mode, only Google accounts added as test
              users can connect. This stays on Google&apos;s free tier.
            </p>
          </div>
        ) : !connected ? (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.02] px-4 py-4">
            <div className="text-sm text-zinc-400">
              No Google account is connected for this project yet.
            </div>
            <a
              href={`/api/google/connect?projectId=${projectId}`}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-700 to-teal-700 px-4 py-2.5 text-sm font-medium text-white transition hover:opacity-90"
            >
              <ExternalLink className="h-4 w-4" /> Connect Google account
            </a>
            <div className="w-full border-t border-white/5 pt-3">
              <p className="text-xs text-zinc-500">
                Google error <span className="text-zinc-300">redirect_uri_mismatch</span>? Add this
                exact URI under Authorized redirect URIs for your OAuth client:
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <code className="max-w-full break-all rounded-lg bg-black/40 px-3 py-2 text-xs text-emerald-200">
                  {status.redirectUri}
                </code>
                <button
                  type="button"
                  onClick={() => void copyRedirect()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs text-white transition hover:bg-white/5"
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? "Copied" : "Copy"}
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.02] px-4 py-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="truncate text-sm font-medium text-white">
                  {status.connection.email || "Connected account"}
                </p>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                    status.connection.scopeReady
                      ? "bg-emerald-500/15 text-emerald-300"
                      : "bg-amber-500/15 text-amber-300"
                  }`}
                >
                  {status.connection.scopeReady ? "Permissions granted" : "Reconnect needed"}
                </span>
              </div>
              <p className="mt-1 text-xs text-zinc-500">
                Calendar, Gmail and Sheets access is stored encrypted on this server.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {!status.connection.scopeReady && (
                <a
                  href={`/api/google/connect?projectId=${projectId}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-200 transition hover:bg-emerald-500/20"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> Reconnect
                </a>
              )}
              <button
                type="button"
                onClick={() => void disconnect()}
                disabled={disconnecting}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 px-3 py-1.5 text-xs text-red-300 transition hover:bg-red-500/10 disabled:opacity-60"
              >
                {disconnecting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Unplug className="h-3.5 w-3.5" />
                )}
                Disconnect
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="brand-card p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300">
                <CalendarClock className="h-4.5 w-4.5" />
              </span>
              <div>
                <h3 className="text-sm font-semibold text-white">Calendar booking</h3>
                <p className="mt-0.5 text-xs text-zinc-500">
                  Offer free slots from your calendar in the public chat.
                </p>
              </div>
            </div>
            <Toggle
              checked={canBook && form.bookingEnabled}
              onChange={(value) => update("bookingEnabled", value)}
              label="Enable calendar booking"
              disabled={!connected || !canBook}
            />
          </div>
          {!canBook ? (
            <p className="mt-3 text-xs text-emerald-300">
              Calendar booking isn&apos;t included in your plan.{" "}
              <Link href="/dashboard/plan" className="underline hover:text-emerald-200">
                Upgrade to unlock
              </Link>
            </p>
          ) : null}

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="google-timezone" className="mb-1.5 block text-xs text-zinc-400">
                Timezone
              </label>
              <input
                id="google-timezone"
                list="google-timezones"
                value={form.timezone}
                onChange={(event) => update("timezone", event.target.value)}
                className={inputClass}
                placeholder="America/New_York"
              />
              <datalist id="google-timezones">
                {timezones.map((zone) => (
                  <option key={zone} value={zone} />
                ))}
              </datalist>
            </div>
            <div>
              <label htmlFor="google-duration" className="mb-1.5 block text-xs text-zinc-400">
                Meeting length
              </label>
              <select
                id="google-duration"
                value={form.durationMinutes}
                onChange={(event) => update("durationMinutes", Number(event.target.value))}
                className={inputClass}
              >
                {DURATIONS.map((minutes) => (
                  <option key={minutes} value={minutes}>
                    {minutes} minutes
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="google-window" className="mb-1.5 block text-xs text-zinc-400">
                Show slots for
              </label>
              <select
                id="google-window"
                value={form.windowDays}
                onChange={(event) => update("windowDays", Number(event.target.value))}
                className={inputClass}
              >
                {[7, 14, 21, 30].map((days) => (
                  <option key={days} value={days}>
                    Next {days} days
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="google-start" className="mb-1.5 block text-xs text-zinc-400">
                Day starts
              </label>
              <select
                id="google-start"
                value={form.workdayStartHour}
                onChange={(event) => update("workdayStartHour", Number(event.target.value))}
                className={inputClass}
              >
                {HOURS.slice(0, 24).map((hour) => (
                  <option key={hour} value={hour}>
                    {String(hour).padStart(2, "0")}:00
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="google-end" className="mb-1.5 block text-xs text-zinc-400">
                Day ends
              </label>
              <select
                id="google-end"
                value={form.workdayEndHour}
                onChange={(event) => update("workdayEndHour", Number(event.target.value))}
                className={inputClass}
              >
                {HOURS.slice(1).map((hour) => (
                  <option key={hour} value={hour}>
                    {String(hour).padStart(2, "0")}:00
                  </option>
                ))}
              </select>
            </div>
          </div>
          <p className="mt-3 text-xs text-zinc-500">
            Weekdays only. Slots already busy on your calendar are hidden automatically.
          </p>
        </div>

        <div className="brand-card p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300">
                <Mail className="h-4.5 w-4.5" />
              </span>
              <div>
                <h3 className="text-sm font-semibold text-white">Lead notifications</h3>
                <p className="mt-0.5 text-xs text-zinc-500">
                  Email each new lead and optionally log it to a sheet.
                </p>
              </div>
            </div>
            <Toggle
              checked={canGmail && form.notifyEnabled}
              onChange={(value) => update("notifyEnabled", value)}
              label="Enable lead notifications"
              disabled={!connected || !canGmail}
            />
          </div>
          {!canGmail ? (
            <p className="mt-3 text-xs text-emerald-300">
              Gmail and Google Sheets notifications aren&apos;t included in your plan.{" "}
              <Link href="/dashboard/plan" className="underline hover:text-emerald-200">
                Upgrade to unlock
              </Link>
            </p>
          ) : null}

          <div className="mt-4 grid gap-3">
            <div>
              <label htmlFor="google-notify-email" className="mb-1.5 block text-xs text-zinc-400">
                Send to <span className="text-zinc-600">(defaults to the connected account)</span>
              </label>
              <input
                id="google-notify-email"
                type="email"
                value={canGmail ? form.notifyEmail : ""}
                onChange={(event) => update("notifyEmail", event.target.value)}
                className={inputClass}
                placeholder="sales@yourbusiness.com"
                disabled={!canGmail}
              />
            </div>
            <div>
              <label htmlFor="google-sheet" className="mb-1.5 block text-xs text-zinc-400">
                Google Sheet ID <span className="text-zinc-600">(optional)</span>
              </label>
              <input
                id="google-sheet"
                value={canGmail ? form.sheetId : ""}
                onChange={(event) => update("sheetId", event.target.value)}
                className={inputClass}
                placeholder="1AbC… from the sheet URL"
                disabled={!canGmail}
              />
              <p className="mt-1.5 flex items-center gap-1.5 text-xs text-zinc-500">
                <Table2 className="h-3.5 w-3.5" /> Rows are appended to Sheet1. Share the sheet
                with your connected Google account as an editor.
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void sendTest()}
              disabled={testing || !connected}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs text-white transition hover:bg-white/5 disabled:opacity-50"
            >
              {testing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              Send test email
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-zinc-500">
          Automation only runs for this project once saved and the assistant is published.
        </p>
        <button
          type="button"
          onClick={() => void save()}
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-700 to-teal-700 px-5 py-2.5 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-60"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
          Save Google settings
        </button>
      </div>

      <BookingManager projectId={projectId} />
    </section>
  );
}
