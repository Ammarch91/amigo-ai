"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Check, Copy, ExternalLink, Loader2 } from "lucide-react";
import { widgetSnippet } from "@/lib/widget";

type WidgetPosition = {
  side: "left" | "right";
  vertical: "top" | "bottom";
};

type WidgetConfig = {
  enabled: boolean;
  published: boolean;
  domains: string[];
  position: WidgetPosition;
};

const inputClass =
  "w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white outline-none transition placeholder:text-zinc-600 focus:border-emerald-500 disabled:opacity-60";

export function WidgetSettings({
  projectId,
  apiBase,
  origin,
}: {
  projectId: number;
  apiBase: string;
  origin: string;
}) {
  const [config, setConfig] = useState<WidgetConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [enabled, setEnabled] = useState(true);
  const [domains, setDomains] = useState("");
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch(apiBase, { cache: "no-store" })
      .then(async (res) => {
        const body = await res.json().catch(() => null);
        if (!res.ok || !body?.ok) {
          throw new Error(body?.error || "Could not load widget settings.");
        }
        return body.data as WidgetConfig;
      })
      .then((data) => {
        if (cancelled) return;
        setConfig(data);
        setEnabled(data.enabled);
        setDomains(data.domains.join("\n"));
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setLoadError(err instanceof Error ? err.message : "Could not load widget settings.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [apiBase]);

  useEffect(() => {
    function refreshPosition() {
      if (document.visibilityState === "hidden") return;
      fetch(apiBase, { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .then((body) => {
          if (!body?.ok) return;
          const data = body.data as WidgetConfig;
          setConfig((prev) => (prev ? { ...prev, position: data.position } : prev));
        })
        .catch(() => {
          /* keep the last known snippet if the refresh fails */
        });
    }
    window.addEventListener("focus", refreshPosition);
    document.addEventListener("visibilitychange", refreshPosition);
    return () => {
      window.removeEventListener("focus", refreshPosition);
      document.removeEventListener("visibilitychange", refreshPosition);
    };
  }, [apiBase]);

  const snippet = origin
    ? widgetSnippet(origin, projectId, config?.position)
    : "";

  const nextDomains = domains
    .split(/[\s,;]+/)
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
  const dirty =
    config !== null &&
    (config.enabled !== enabled ||
      nextDomains.join(",") !== config.domains.join(","));

  async function save() {
    setSaving(true);
    try {
      const res = await fetch(apiBase, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ enabled, domains }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.ok) {
        throw new Error(body?.error || "Could not save the widget.");
      }
      const data = body.data as WidgetConfig;
      setConfig(data);
      setEnabled(data.enabled);
      setDomains(data.domains.join("\n"));
      toast.success("Widget settings saved.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save the widget.");
    } finally {
      setSaving(false);
    }
  }

  async function copySnippet() {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
      toast.success("Snippet copied — paste it before </body>.");
    } catch {
      toast.error("Could not copy. Select the snippet and copy it manually.");
    }
  }

  return (
    <section className="brand-card p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="brand-eyebrow">Embed</p>
          <h2 className="mt-1.5 text-lg font-semibold text-white">Website chat widget</h2>
          <p className="mt-1 max-w-xl text-sm leading-relaxed text-zinc-400">
            One script tag adds a floating chat bubble to your site. The bubble opens the same
            assistant, leads and booking flow your hosted page uses.
          </p>
        </div>
        <Link
          href={`/a/${projectId}`}
          target="_blank"
          className="brand-btn-secondary px-3 py-1.5 text-xs"
        >
          Hosted page <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      {loading ? (
        <div className="mt-5 flex items-center gap-2 text-sm text-zinc-400">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Loading widget settings…
        </div>
      ) : loadError ? (
        <div className="mt-5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {loadError}
        </div>
      ) : (
        <div className="mt-5 space-y-5">
          {!config?.published && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
              This assistant isn&apos;t published yet. The widget stays hidden until its status is
              set to <span className="font-medium">Ready</span> in the builder below.
            </div>
          )}

          <div className="flex items-start justify-between gap-4 rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3">
            <div className="min-w-0">
              <p className="text-sm font-medium text-white">Show the widget</p>
              <p className="mt-0.5 text-xs text-zinc-500">
                Turn it off to hide the bubble on every site without removing your snippet.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={enabled}
              aria-label="Show the widget"
              onClick={() => setEnabled((value) => !value)}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition ${
                enabled ? "border-emerald-400/60 bg-emerald-500/70" : "border-white/15 bg-white/10"
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition ${
                  enabled ? "translate-x-6" : "translate-x-1"
                }`}
              />
            </button>
          </div>

          <div>
            <label htmlFor="widget-domains" className="text-sm font-medium text-white">
              Allowed websites
            </label>
            <p className="mt-0.5 text-xs text-zinc-500">
              One per line. Leave empty to allow any site. Use{" "}
              <code className="text-zinc-400">*.example.com</code> to include every subdomain.
            </p>
            <textarea
              id="widget-domains"
              value={domains}
              onChange={(event) => setDomains(event.target.value)}
              rows={3}
              spellCheck={false}
              placeholder={"acme.com\n*.acme.co.uk"}
              className={`${inputClass} mt-2 font-mono text-xs`}
            />
          </div>

          <div>
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-medium text-white">Embed snippet</p>
              <button
                type="button"
                onClick={() => void copySnippet()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1.5 text-xs text-zinc-300 transition hover:border-emerald-500/40 hover:text-white"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" /> Copy
                  </>
                )}
              </button>
            </div>
            <pre className="brand-scroll mt-2 overflow-x-auto rounded-xl border border-white/10 bg-black/40 p-3 text-[11px] leading-relaxed text-zinc-300">
              <code>{snippet}</code>
            </pre>
            <p className="mt-1.5 text-xs text-zinc-500">
              Paste it just before <code className="text-zinc-400">&lt;/body&gt;</code>. Optional
              attributes:{" "}
              <code className="text-zinc-400">data-accent=&quot;#059669&quot;</code>. Position comes
              from Workspace branding; remove{" "}
              <code className="text-zinc-400">data-position</code> /{" "}
              <code className="text-zinc-400">data-vertical</code> to follow it automatically.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void save()}
              disabled={saving || !dirty}
              className="brand-btn-primary px-4 py-2 text-sm"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
              {saving ? "Saving…" : "Save widget settings"}
            </button>
            {dirty && !saving ? (
              <span className="text-xs text-zinc-500">Unsaved changes</span>
            ) : null}
            {nextDomains.length > 0 ? (
              <span className="text-xs text-zinc-500">
                Restricted to {nextDomains.length} site{nextDomains.length === 1 ? "" : "s"}
              </span>
            ) : (
              <span className="text-xs text-zinc-500">Any website can embed it</span>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
