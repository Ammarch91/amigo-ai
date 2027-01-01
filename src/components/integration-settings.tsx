"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { useConfirm } from "@/components/ui/confirm-dialog";
import {
  Check,
  CircleAlert,
  Copy,
  KeyRound,
  Loader2,
  Plus,
  Power,
  RotateCw,
  Send,
  Trash2,
  Webhook,
} from "lucide-react";

type Delivery = {
  id: number;
  event: string;
  status: string;
  responseStatus: number | null;
  error: string;
  durationMs: number;
  createdAt: string;
};

type WebhookRecord = {
  id: number;
  url: string;
  description: string;
  isActive: boolean;
  secretPreview: string;
  lastDeliveryAt: string | null;
  lastDeliveryStatus: string | null;
  createdAt: string;
  deliveries: Delivery[];
};

type ListData = {
  webhooks: WebhookRecord[];
  max: number;
  unlimited: boolean;
  featureEnabled: boolean;
  planName: string;
};

const inputClass =
  "w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white outline-none transition placeholder:text-zinc-600 focus:border-emerald-500";

function formatWhen(value: string | null) {
  if (!value) return "No deliveries yet";
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function IntegrationSettings({ apiBase }: { apiBase: string }) {
  const confirm = useConfirm();
  const [data, setData] = useState<ListData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [url, setUrl] = useState("");
  const [description, setDescription] = useState("");
  const [creating, setCreating] = useState(false);
  const [newSecret, setNewSecret] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [testResult, setTestResult] = useState<Record<number, string>>({});

  const load = useCallback(async () => {
    try {
      const res = await fetch(apiBase);
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not load webhooks.");
      setData(json.data as ListData);
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Could not load webhooks.");
    } finally {
      setLoading(false);
    }
  }, [apiBase]);

  useEffect(() => {
    let active = true;
    async function run() {
      try {
        const res = await fetch(apiBase);
        const json = await res.json();
        if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not load webhooks.");
        if (active) {
          setData(json.data as ListData);
          setLoadError(null);
        }
      } catch (err) {
        if (active) {
          setLoadError(err instanceof Error ? err.message : "Could not load webhooks.");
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

  async function copySecret(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy. Select the secret manually.");
    }
  }

  async function createWebhook(event: React.FormEvent) {
    event.preventDefault();
    setCreating(true);
    try {
      const res = await fetch(apiBase, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: url.trim(), description: description.trim() }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not add the webhook.");
      setNewSecret(json.data.secret as string);
      setUrl("");
      setDescription("");
      toast.success("Webhook added");
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not add the webhook.");
    } finally {
      setCreating(false);
    }
  }

  async function patchWebhook(
    webhook: WebhookRecord,
    body: Record<string, unknown>,
    label: string,
  ) {
    setBusyId(webhook.id);
    try {
      const res = await fetch(`${apiBase}/${webhook.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not update the webhook.");
      if (typeof json.data?.secret === "string") setNewSecret(json.data.secret);
      toast.success(label);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update the webhook.");
    } finally {
      setBusyId(null);
    }
  }

  async function testWebhook(webhook: WebhookRecord) {
    setBusyId(webhook.id);
    setTestResult((prev) => ({ ...prev, [webhook.id]: "" }));
    try {
      const res = await fetch(`${apiBase}/${webhook.id}/test`, { method: "POST" });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Test delivery failed.");
      const result = json.data as { status: string; responseStatus: number | null; error: string };
      const message =
        result.status === "success"
          ? `Endpoint replied ${result.responseStatus ?? 200}`
          : result.error || "Endpoint did not accept the delivery.";
      setTestResult((prev) => ({ ...prev, [webhook.id]: message }));
      if (result.status === "success") toast.success("Test delivery sent");
      else toast.error("Test delivery failed");
      await load();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Test delivery failed.";
      setTestResult((prev) => ({ ...prev, [webhook.id]: message }));
      toast.error(message);
    } finally {
      setBusyId(null);
    }
  }

  async function removeWebhook(webhook: WebhookRecord) {
    const confirmed = await confirm({
      title: "Delete this webhook?",
      description: "Deleting the webhook also removes its delivery history. This cannot be undone.",
      confirmLabel: "Delete webhook",
      tone: "danger",
    });
    if (!confirmed) return;
    setBusyId(webhook.id);
    try {
      const res = await fetch(`${apiBase}/${webhook.id}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not delete the webhook.");
      toast.success("Webhook deleted");
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete the webhook.");
    } finally {
      setBusyId(null);
    }
  }

  async function rotateSecret(webhook: WebhookRecord) {
    const confirmed = await confirm({
      title: "Rotate the signing secret?",
      description:
        "Any integration still using the old secret will be rejected until you update it with the new secret.",
      confirmLabel: "Rotate secret",
      tone: "danger",
    });
    if (!confirmed) return;
    await patchWebhook(webhook, { rotateSecret: true }, "Signing secret rotated");
  }

  const webhooksEnabled = data?.featureEnabled !== false;
  const atLimit = Boolean(
    data && data.featureEnabled && !data.unlimited && data.webhooks.length >= data.max,
  );

  return (
    <div className="space-y-5">
      <section className="brand-card p-6">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300">
            <Webhook className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-lg font-semibold text-white">Outbound webhooks</h2>
            <p className="mt-1 text-sm text-zinc-400">
              Send every new lead to your CRM, automation tool or messaging relay
              with a signed HTTP request.
            </p>
            {data ? (
              <p className="mt-1.5 text-xs text-zinc-500">
                {!data.featureEnabled
                  ? `Webhooks aren't included in your ${data.planName} plan.`
                  : data.unlimited
                    ? `Unlimited webhooks on ${data.planName}.`
                    : `${data.webhooks.length} of ${data.max} webhooks used on ${data.planName}.`}
              </p>
            ) : null}
          </div>
        </div>

        {data && !data.featureEnabled ? (
          <p className="mt-4 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
            Outbound webhooks aren&apos;t included in your current plan.{" "}
            <Link href="/dashboard/plan" className="underline hover:text-white">
              Upgrade to unlock
            </Link>
          </p>
        ) : null}

        <form onSubmit={createWebhook} className="mt-5 grid gap-3 sm:grid-cols-[1fr_auto]">
          <div className="grid gap-3">
            <div>
              <label htmlFor="webhook-url" className="mb-1.5 block text-sm text-zinc-300">
                Endpoint URL
              </label>
              <input
                id="webhook-url"
                type="url"
                required
                value={url}
                onChange={(event) => setUrl(event.target.value)}
                placeholder="https://example.com/hooks/amigo"
                className={inputClass}
                disabled={!webhooksEnabled}
              />
            </div>
            <div>
              <label htmlFor="webhook-label" className="mb-1.5 block text-sm text-zinc-300">
                Label <span className="text-zinc-500">(optional)</span>
              </label>
              <input
                id="webhook-label"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="CRM intake"
                maxLength={120}
                className={inputClass}
                disabled={!webhooksEnabled}
              />
            </div>
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={creating || atLimit || !webhooksEnabled}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-700 to-teal-700 px-5 py-2.5 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-60 sm:w-auto"
            >
              {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              Add webhook
            </button>
          </div>
        </form>
        {atLimit ? (
          <p className="mt-3 text-sm text-amber-300/90">
            You have reached the limit of {data?.max} webhook
            {data?.max === 1 ? "" : "s"} for this project.{" "}
            <Link href="/dashboard/plan" className="underline hover:text-amber-200">
              Upgrade for more
            </Link>
          </p>
        ) : null}

        {newSecret ? (
          <div className="mt-5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4">
            <div className="flex items-start gap-2">
              <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-sm font-medium text-white">
                  Signing secret — copy it now
                </p>
                <p className="mt-1 text-xs text-zinc-400">
                  This is only shown once. Verify the X-Amigo-Signature header
                  with this secret.
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <code className="max-w-full break-all rounded-lg bg-black/40 px-3 py-2 text-xs text-emerald-200">
                    {newSecret}
                  </code>
                  <button
                    type="button"
                    onClick={() => copySecret(newSecret)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs text-white transition hover:bg-white/5"
                  >
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? "Copied" : "Copy"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </section>

      <section className="brand-card p-6">
        <h2 className="text-sm font-semibold text-white">How to verify deliveries</h2>
        <ul className="mt-3 space-y-2 text-sm text-zinc-400">
          <li>
            <code className="text-emerald-200">X-Amigo-Event</code> is the event
            name, currently <code className="text-emerald-200">lead.created</code>{" "}
            or <code className="text-emerald-200">webhook.test</code>.
          </li>
          <li>
            <code className="text-emerald-200">X-Amigo-Signature</code> is an
            HMAC SHA-256 of the raw request body using your signing secret.
          </li>
          <li>Deliveries time out after 7 seconds. Reply with a 2xx status to acknowledge.</li>
        </ul>
      </section>

      <section className="space-y-4">
        {loading ? (
          <div className="brand-card flex items-center gap-2 p-6 text-sm text-zinc-400">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading webhooks…
          </div>
        ) : loadError ? (
          <div className="brand-card p-6">
            <p className="flex items-center gap-2 text-sm text-red-400">
              <CircleAlert className="h-4 w-4" /> {loadError}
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
          </div>
        ) : data && data.webhooks.length > 0 ? (
          data.webhooks.map((webhook) => {
            const busy = busyId === webhook.id;
            return (
              <div key={webhook.id} className="brand-card p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="break-all text-sm font-medium text-white">{webhook.url}</p>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                          webhook.isActive
                            ? "bg-emerald-500/15 text-emerald-300"
                            : "bg-white/10 text-zinc-400"
                        }`}
                      >
                        {webhook.isActive ? "Active" : "Paused"}
                      </span>
                    </div>
                    {webhook.description ? (
                      <p className="mt-1 text-xs text-zinc-500">{webhook.description}</p>
                    ) : null}
                    <p className="mt-2 text-xs text-zinc-500">
                      Secret {webhook.secretPreview} · Last delivery{" "}
                      {formatWhen(webhook.lastDeliveryAt)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void testWebhook(webhook)}
                      disabled={busy}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs text-white transition hover:bg-white/5 disabled:opacity-60"
                    >
                      {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                      Test
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void patchWebhook(
                          webhook,
                          { isActive: !webhook.isActive },
                          webhook.isActive ? "Webhook paused" : "Webhook activated",
                        )
                      }
                      disabled={busy}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs text-white transition hover:bg-white/5 disabled:opacity-60"
                    >
                      <Power className="h-3.5 w-3.5" />
                      {webhook.isActive ? "Pause" : "Activate"}
                    </button>
                    <button
                      type="button"
                      onClick={() => void rotateSecret(webhook)}
                      disabled={busy}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs text-white transition hover:bg-white/5 disabled:opacity-60"
                    >
                      <RotateCw className="h-3.5 w-3.5" />
                      Rotate secret
                    </button>
                    <button
                      type="button"
                      onClick={() => void removeWebhook(webhook)}
                      disabled={busy}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 px-3 py-1.5 text-xs text-red-300 transition hover:bg-red-500/10 disabled:opacity-60"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  </div>
                </div>

                {testResult[webhook.id] ? (
                  <p className="mt-3 text-xs text-zinc-400" aria-live="polite">
                    Test result: {testResult[webhook.id]}
                  </p>
                ) : null}

                {webhook.deliveries.length > 0 ? (
                  <div className="mt-4 border-t border-white/10 pt-3">
                    <p className="text-[11px] uppercase tracking-wider text-zinc-500">
                      Recent deliveries
                    </p>
                    <ul className="mt-2 space-y-1.5">
                      {webhook.deliveries.map((delivery) => (
                        <li
                          key={delivery.id}
                          className="flex flex-wrap items-center justify-between gap-2 text-xs"
                        >
                          <span className="flex items-center gap-2">
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                delivery.status === "success" ? "bg-emerald-400" : "bg-red-400"
                              }`}
                            />
                            <span className="text-zinc-300">{delivery.event}</span>
                            <span className="text-zinc-500">
                              {delivery.responseStatus ?? "no response"}
                              {delivery.error ? ` · ${delivery.error}` : ""}
                            </span>
                          </span>
                          <span className="text-zinc-500">
                            {delivery.durationMs}ms · {formatWhen(delivery.createdAt)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            );
          })
        ) : (
          <div className="brand-card p-6 text-sm text-zinc-400">
            No webhooks yet. Add one above to receive a signed request for every
            new lead.
          </div>
        )}
      </section>
    </div>
  );
}
