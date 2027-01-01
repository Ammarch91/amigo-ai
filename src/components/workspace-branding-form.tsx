"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { toast } from "sonner";
import {
  Check,
  CircleAlert,
  Copy,
  Globe,
  Loader2,
  MessageCircle,
  MessageSquareText,
  Move,
  Paintbrush,
  Palette,
  RotateCw,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
} from "lucide-react";
import type { ChatDesign, ChatDesignPreset } from "@/lib/chat-design";
import {
  CHAT_DESIGN_PRESETS,
  CHAT_DISCLAIMER_MAX,
  CHAT_TEASER_MAX,
  CHAT_WELCOME_MAX,
  DEFAULT_CHAT_DESIGN,
  DEFAULT_DISCLAIMER_TEXT,
  DEFAULT_WELCOME_MESSAGE,
} from "@/lib/chat-design";
import { ChatBrandPreview } from "@/components/chat-brand-preview";
import { widgetSnippet } from "@/lib/widget";

type Workspace = {
  brandName: string;
  logoUrl: string;
  primaryColor: string;
  accentColor: string;
  supportEmail: string;
  chatFooterNote: string;
  welcomeMessage: string;
  chatDesign: ChatDesign;
  hideBranding: boolean;
  customDomain: string;
  domainToken: string;
  domainVerifiedAt: string | null;
  logoAssetId: number | null;
  logoPreviewUrl: string;
};

type ProjectLink = { id: number; title: string; ready: boolean };

type TabId = "general" | "logo" | "colors" | "domain";

const TABS: { id: TabId; label: string; icon: typeof Palette }[] = [
  { id: "general", label: "General", icon: Palette },
  { id: "logo", label: "Logo & welcome", icon: MessageSquareText },
  { id: "colors", label: "Colors & appearance", icon: Paintbrush },
  { id: "domain", label: "Domain", icon: Globe },
];

const COLOR_KEYS = [
  "panelBackground",
  "windowBackground",
  "headerBackground",
  "headerText",
  "textColor",
  "botBubbleBackground",
  "inputBackground",
  "inputText",
  "sendButtonBackground",
  "sendButtonText",
  "borderColor",
] as const;

const inputClass = "brand-input";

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
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition disabled:cursor-not-allowed disabled:opacity-50 ${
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

function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  disabled,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  return (
    <div>
      <p className="mb-1.5 block text-sm text-zinc-300">{label}</p>
      <div
        role="group"
        aria-label={label}
        className="flex flex-wrap gap-1 rounded-xl border border-white/10 bg-black/20 p-1"
      >
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            disabled={disabled}
            aria-pressed={value === option.value}
            onClick={() => onChange(option.value)}
            className={`flex-1 rounded-lg px-2 py-1.5 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${
              value === option.value
                ? "bg-emerald-500/20 text-emerald-200 ring-1 ring-inset ring-emerald-500/40"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function ColorField({
  id,
  label,
  value,
  fallback,
  onChange,
  disabled,
}: {
  id: string;
  label: string;
  value: string;
  fallback: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-xs text-zinc-400">
        {label}
      </label>
      <div className="flex items-center gap-2">
        <input
          id={id}
          type="color"
          value={/^#[0-9a-fA-F]{6}$/.test(value) ? value : fallback}
          onChange={(event) => onChange(event.target.value)}
          disabled={disabled}
          className="h-10 w-11 shrink-0 cursor-pointer rounded-lg border border-white/10 bg-transparent disabled:opacity-50"
        />
        <input
          aria-label={`${label} hex value`}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          maxLength={7}
          disabled={disabled}
          className={`${inputClass} font-mono text-xs`}
        />
        <button
          type="button"
          onClick={() => onChange(fallback)}
          disabled={disabled}
          aria-label={`Reset ${label}`}
          title="Reset to default"
          className="rounded-lg border border-white/10 p-2 text-zinc-400 transition hover:border-emerald-500/40 hover:text-white disabled:opacity-40"
        >
          <RotateCw className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

export function WorkspaceBrandingForm({
  initialWorkspace,
  projects,
  plan,
  embedOrigin,
  embedProjectId,
}: {
  initialWorkspace: Workspace;
  projects: ProjectLink[];
  plan: { hasAccess: boolean; planName: string; whiteLabel: boolean; customDomain: boolean };
  embedOrigin: string;
  embedProjectId: number | null;
}) {
  const [form, setForm] = useState(initialWorkspace);
  const [tab, setTab] = useState<TabId>("general");
  const [saving, setSaving] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [verifyNote, setVerifyNote] = useState<string | null>(null);
  const [removingDomain, setRemovingDomain] = useState(false);
  const [copied, setCopied] = useState(false);
  const [snippetCopied, setSnippetCopied] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const snippetProject = projects.find((project) => project.id === embedProjectId) ?? null;
  const snippet = embedProjectId
    ? widgetSnippet(embedOrigin, embedProjectId, {
        side: form.chatDesign.launcherSide,
        vertical: form.chatDesign.launcherVertical,
      })
    : "";

  async function copySnippet() {
    if (!snippet) return;
    try {
      await navigator.clipboard.writeText(snippet);
      setSnippetCopied(true);
      window.setTimeout(() => setSnippetCopied(false), 2000);
      toast.success("Snippet copied — paste it before </body>.");
    } catch {
      toast.error("Could not copy. Select the snippet and copy it manually.");
    }
  }

  const brandLabel = form.brandName.trim() || "Your brand";
  const logoPreview = form.logoUrl.trim() || form.logoPreviewUrl;

  function update<K extends keyof Workspace>(key: K, value: Workspace[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function updateDesign(patch: Partial<ChatDesign>) {
    setForm((prev) => ({ ...prev, chatDesign: { ...prev.chatDesign, ...patch } }));
  }

  function applyPreset(preset: ChatDesignPreset) {
    setForm((prev) => ({
      ...prev,
      primaryColor: preset.primaryColor,
      accentColor: preset.accentColor,
      chatDesign: { ...prev.chatDesign, ...preset.design },
    }));
    toast.success(`Applied the ${preset.name} look`);
  }

  function resetColors() {
    setForm((prev) => {
      const chatDesign = { ...prev.chatDesign };
      for (const key of COLOR_KEYS) chatDesign[key] = DEFAULT_CHAT_DESIGN[key];
      chatDesign.sendButtonStyle = DEFAULT_CHAT_DESIGN.sendButtonStyle;
      return { ...prev, chatDesign };
    });
    toast.success("Colours reset to the Amigo default");
  }

  async function uploadLogo(file: File) {
    setLogoError(null);
    setUploading(true);
    try {
      const prepared = await prepareLogo(file);
      if (prepared.size > 1024 * 1024) {
        throw new Error("That image is still too large after resizing. Try a simpler logo.");
      }
      const body = new FormData();
      body.append("file", prepared);
      const res = await fetch("/api/account/workspace/logo", { method: "POST", body });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) throw new Error(json?.error ?? "Could not upload that logo.");
      setForm((prev) => ({
        ...prev,
        logoAssetId: json.data.assetId,
        logoPreviewUrl: json.data.url,
        logoUrl: "",
      }));
      toast.success("Logo uploaded");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not upload that logo.";
      setLogoError(message);
      toast.error(message);
    } finally {
      setUploading(false);
    }
  }

  async function removeLogo() {
    setLogoError(null);
    setUploading(true);
    try {
      const res = await fetch("/api/account/workspace/logo", { method: "DELETE" });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) throw new Error(json?.error ?? "Could not remove the logo.");
      setForm((prev) => ({ ...prev, logoAssetId: null, logoPreviewUrl: "", logoUrl: "" }));
      toast.success("Logo removed");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not remove the logo.";
      setLogoError(message);
      toast.error(message);
    } finally {
      setUploading(false);
    }
  }

  function handleLogoFile(file: File | null | undefined) {
    if (!file) return;
    void uploadLogo(file);
  }

  async function copyToken() {
    try {
      await navigator.clipboard.writeText(form.domainToken);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy. Select the value manually.");
    }
  }

  async function save() {
    setSaving(true);
    try {
      const res = await fetch("/api/account/workspace", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brandName: form.brandName,
          logoUrl: form.logoUrl,
          primaryColor: form.primaryColor,
          accentColor: form.accentColor,
          supportEmail: form.supportEmail,
          chatFooterNote: form.chatFooterNote,
          welcomeMessage: form.welcomeMessage,
          chatDesign: form.chatDesign,
          hideBranding: plan.whiteLabel ? form.hideBranding : false,
          customDomain: plan.customDomain ? form.customDomain : "",
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not save branding.");
      setForm(json.data.workspace as Workspace);
      setVerifyNote(null);
      toast.success("Workspace branding saved");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save branding.");
    } finally {
      setSaving(false);
    }
  }

  async function verifyDomain() {
    setVerifying(true);
    setVerifyNote(null);
    try {
      const res = await fetch("/api/account/workspace/verify-domain", { method: "POST" });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setVerifyNote(json.error ?? "Could not verify the domain yet.");
        toast.error("Domain not verified yet");
        return;
      }
      setForm(json.data.workspace as Workspace);
      toast.success("Domain verified");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not verify the domain yet.";
      setVerifyNote(message);
      toast.error(message);
    } finally {
      setVerifying(false);
    }
  }

  async function removeDomain() {
    setRemovingDomain(true);
    setVerifyNote(null);
    try {
      const res = await fetch("/api/account/workspace/domain", { method: "DELETE" });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not remove the domain.");
      setForm(json.data.workspace as Workspace);
      toast.success("Custom domain removed");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not remove the domain.";
      setVerifyNote(message);
      toast.error(message);
    } finally {
      setRemovingDomain(false);
    }
  }

  return (
    <div className="space-y-6">
      <div
        role="tablist"
        aria-label="Branding sections"
        className="brand-card flex gap-1 overflow-x-auto p-1.5"
      >
        {TABS.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={`branding-tab-${item.id}`}
              aria-selected={active}
              onClick={() => setTab(item.id)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition ${
                active
                  ? "bg-emerald-500/15 text-white ring-1 ring-inset ring-emerald-500/40"
                  : "text-zinc-400 hover:bg-white/5 hover:text-white"
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {item.label}
            </button>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div
          role="tabpanel"
          id={`branding-panel-${tab}`}
          aria-labelledby={`branding-tab-${tab}`}
          className="space-y-6"
        >
          {tab === "general" ? (
            <>
              <section className="brand-card p-6">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300">
                    <Palette className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <h2 className="text-lg font-semibold text-white">Brand identity</h2>
                    <p className="mt-1 text-sm text-zinc-400">
                      Used on your published chat pages and the embedded widget.
                    </p>
                  </div>
                </div>

                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="brand-name" className="mb-1.5 block text-sm text-zinc-300">
                      Brand name
                    </label>
                    <input
                      id="brand-name"
                      value={form.brandName}
                      onChange={(event) => update("brandName", event.target.value)}
                      placeholder="Acme Support"
                      maxLength={80}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="brand-email" className="mb-1.5 block text-sm text-zinc-300">
                      Support email
                    </label>
                    <input
                      id="brand-email"
                      type="email"
                      value={form.supportEmail}
                      onChange={(event) => update("supportEmail", event.target.value)}
                      placeholder="help@acme.com"
                      className={inputClass}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="brand-footer" className="mb-1.5 block text-sm text-zinc-300">
                      Chat footer note <span className="text-zinc-500">(optional)</span>
                    </label>
                    <input
                      id="brand-footer"
                      value={form.chatFooterNote}
                      onChange={(event) => update("chatFooterNote", event.target.value)}
                      placeholder="Replies are AI-generated. For urgent help email help@acme.com."
                      maxLength={200}
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3">
                  <div>
                    <p className="text-sm text-zinc-200">Hide Amigo branding</p>
                    <p className="mt-0.5 text-xs text-zinc-500">
                      Removes “Powered by Amigo AI” from your public chat footer.
                    </p>
                    {!plan.whiteLabel ? (
                      <p className="mt-1 text-xs text-emerald-300">
                        White-label branding isn&apos;t included in your plan.{" "}
                        <Link href="/dashboard/plan" className="underline hover:text-emerald-200">
                          Upgrade to unlock
                        </Link>
                      </p>
                    ) : null}
                  </div>
                  <Toggle
                    checked={plan.whiteLabel && form.hideBranding}
                    onChange={(value) => update("hideBranding", value)}
                    label="Hide Amigo branding"
                    disabled={!plan.whiteLabel}
                  />
                </div>
              </section>

              <section className="brand-card p-6">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300">
                    <Sparkles className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <h2 className="text-lg font-semibold text-white">AI disclaimer</h2>
                    <p className="mt-1 text-sm text-zinc-400">
                      Shown under the message box. Keeping it sets visitor expectations and covers
                      you when the model gets something wrong.
                    </p>
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3">
                  <p className="text-sm text-zinc-200">Show the AI disclaimer</p>
                  <Toggle
                    checked={form.chatDesign.showDisclaimer}
                    onChange={(value) => updateDesign({ showDisclaimer: value })}
                    label="Show AI disclaimer"
                  />
                </div>

                <label
                  htmlFor="brand-disclaimer"
                  className="mb-1.5 mt-4 block text-sm text-zinc-300"
                >
                  Disclaimer text
                </label>
                <textarea
                  id="brand-disclaimer"
                  value={form.chatDesign.disclaimerText}
                  onChange={(event) => updateDesign({ disclaimerText: event.target.value })}
                  maxLength={CHAT_DISCLAIMER_MAX}
                  rows={2}
                  disabled={!form.chatDesign.showDisclaimer}
                  className={`${inputClass} resize-none disabled:opacity-50`}
                />
                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <p className="text-xs text-zinc-500">
                    {form.chatDesign.disclaimerText.length}/{CHAT_DISCLAIMER_MAX}
                  </p>
                  <button
                    type="button"
                    onClick={() => updateDesign({ disclaimerText: DEFAULT_DISCLAIMER_TEXT })}
                    className="inline-flex items-center gap-1.5 text-xs text-emerald-300 hover:text-emerald-200"
                  >
                    <Sparkles className="h-3 w-3" aria-hidden="true" /> Use default text
                  </button>
                </div>
              </section>
            </>
          ) : null}

          {tab === "logo" ? (
            <>
              <section className="brand-card p-6">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-500/15 text-teal-300">
                    <MessageSquareText className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <h2 className="text-lg font-semibold text-white">Business logo</h2>
                    <p className="mt-1 text-sm text-zinc-400">
                      Shown in the chat header, as the assistant avatar and — optionally — on the
                      floating chat bubble.
                    </p>
                  </div>
                </div>

                <div className="mt-5">
                  <div
                    onDragOver={(event) => {
                      event.preventDefault();
                      setDragOver(true);
                    }}
                    onDragLeave={() => setDragOver(false)}
                    onDrop={(event) => {
                      event.preventDefault();
                      setDragOver(false);
                      handleLogoFile(event.dataTransfer.files?.[0]);
                    }}
                    className={`flex items-center gap-4 rounded-xl border border-dashed p-4 transition ${
                      dragOver
                        ? "border-emerald-400/60 bg-emerald-500/10"
                        : "border-white/15 bg-black/20"
                    }`}
                  >
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-white/[0.06]">
                      {logoPreview ? (
                        <Image
                          src={logoPreview}
                          alt="Current logo"
                          width={64}
                          height={64}
                          className="h-16 w-16 object-contain p-1.5"
                          unoptimized
                        />
                      ) : (
                        <span
                          className="flex h-full w-full items-center justify-center text-lg font-semibold text-white"
                          style={{
                            backgroundImage: `linear-gradient(135deg, ${form.primaryColor}, ${form.accentColor})`,
                          }}
                        >
                          {brandLabel.slice(0, 1).toUpperCase()}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <label
                          htmlFor="logo-file"
                          className={`brand-btn-secondary cursor-pointer px-3 py-1.5 text-xs ${
                            uploading ? "pointer-events-none opacity-60" : ""
                          }`}
                        >
                          {uploading ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          {uploading ? "Uploading…" : logoPreview ? "Replace logo" : "Upload logo"}
                        </label>
                        <input
                          id="logo-file"
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="sr-only"
                          disabled={uploading}
                          onChange={(event) => {
                            handleLogoFile(event.target.files?.[0]);
                            event.target.value = "";
                          }}
                        />
                        {logoPreview ? (
                          <button
                            type="button"
                            onClick={() => void removeLogo()}
                            disabled={uploading}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1.5 text-xs text-zinc-300 transition hover:border-red-500/40 hover:text-red-200 disabled:opacity-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Remove
                          </button>
                        ) : null}
                      </div>
                      <p className="mt-1.5 text-xs text-zinc-500">
                        PNG, JPG or WebP up to 1 MB. Square works best — larger images are resized
                        to 512px. Drag and drop works too.
                      </p>
                      {logoError ? (
                        <p className="mt-1 text-xs text-red-300" role="alert">
                          {logoError}
                        </p>
                      ) : null}
                    </div>
                  </div>
                  <label htmlFor="brand-logo" className="mb-1.5 mt-3 block text-xs text-zinc-400">
                    Or use an image URL
                  </label>
                  <input
                    id="brand-logo"
                    value={form.logoUrl}
                    onChange={(event) => update("logoUrl", event.target.value)}
                    placeholder="https://acme.com/logo.png"
                    className={inputClass}
                  />
                </div>
              </section>

              <section className="brand-card p-6">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300">
                    <Sparkles className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <h2 className="text-lg font-semibold text-white">Welcome message</h2>
                    <p className="mt-1 text-sm text-zinc-400">
                      The first bubble every visitor sees when they open your chat — like
                      “Welcome! How can I help you today?”.
                    </p>
                  </div>
                </div>

                <label htmlFor="brand-welcome" className="mb-1.5 mt-5 block text-sm text-zinc-300">
                  Welcome text
                </label>
                <textarea
                  id="brand-welcome"
                  value={form.welcomeMessage}
                  onChange={(event) => update("welcomeMessage", event.target.value)}
                  placeholder={DEFAULT_WELCOME_MESSAGE}
                  maxLength={CHAT_WELCOME_MAX}
                  rows={3}
                  className={`${inputClass} resize-none`}
                />
                <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-zinc-500">
                    {form.welcomeMessage.length}/{CHAT_WELCOME_MAX} · Leave blank to use each
                    assistant&apos;s own greeting.
                  </p>
                  <button
                    type="button"
                    onClick={() => update("welcomeMessage", DEFAULT_WELCOME_MESSAGE)}
                    className="inline-flex items-center gap-1.5 text-xs text-emerald-300 hover:text-emerald-200"
                  >
                    <Sparkles className="h-3 w-3" aria-hidden="true" /> Use recommended text
                  </button>
                </div>
              </section>

              <section className="brand-card p-6">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-500/15 text-teal-300">
                    <MessageCircle className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <h2 className="text-lg font-semibold text-white">Chat bubble</h2>
                    <p className="mt-1 text-sm text-zinc-400">
                      The floating button on your website. Greet visitors before they click.
                    </p>
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3">
                  <div>
                    <p className="text-sm text-zinc-200">Show my logo on the bubble</p>
                    <p className="mt-0.5 text-xs text-zinc-500">
                      {logoPreview
                        ? "Uses the logo above instead of the chat icon."
                        : "Upload a logo above to show it here."}
                    </p>
                  </div>
                  <Toggle
                    checked={form.chatDesign.showLauncherLogo}
                    onChange={(value) => updateDesign({ showLauncherLogo: value })}
                    label="Show my logo on the chat bubble"
                  />
                </div>

                <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3">
                  <div>
                    <p className="text-sm text-zinc-200">Greet visitors next to the bubble</p>
                    <p className="mt-0.5 text-xs text-zinc-500">
                      Shows your message automatically so visitors do not need to click first.
                    </p>
                  </div>
                  <Toggle
                    checked={form.chatDesign.showTeaser}
                    onChange={(value) => updateDesign({ showTeaser: value })}
                    label="Greet visitors next to the bubble"
                  />
                </div>

                <label htmlFor="brand-teaser" className="mb-1.5 mt-4 block text-sm text-zinc-300">
                  Bubble message
                </label>
                <textarea
                  id="brand-teaser"
                  value={form.chatDesign.teaserText}
                  onChange={(event) => updateDesign({ teaserText: event.target.value })}
                  placeholder={form.welcomeMessage.trim() || DEFAULT_WELCOME_MESSAGE}
                  maxLength={CHAT_TEASER_MAX}
                  rows={2}
                  disabled={!form.chatDesign.showTeaser}
                  className={`${inputClass} resize-none disabled:opacity-50`}
                />
                <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-zinc-500">
                    {form.chatDesign.teaserText.length}/{CHAT_TEASER_MAX} · Leave blank to reuse your
                    welcome message.
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      updateDesign({
                        teaserText: form.welcomeMessage.trim() || DEFAULT_WELCOME_MESSAGE,
                      })
                    }
                    className="inline-flex items-center gap-1.5 text-xs text-emerald-300 hover:text-emerald-200"
                  >
                    <Sparkles className="h-3 w-3" aria-hidden="true" /> Use welcome message
                  </button>
                </div>
              </section>
            </>
          ) : null}

          {tab === "colors" ? (
            <>
              <section className="brand-card p-6">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-500/15 text-teal-300">
                    <Wand2 className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <h2 className="text-lg font-semibold text-white">Design presets</h2>
                    <p className="mt-1 text-sm text-zinc-400">
                      One click sets the palette, bubbles, backdrop and font. Fine-tune everything
                      below.
                    </p>
                  </div>
                </div>

                <div className="mt-5 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                  {CHAT_DESIGN_PRESETS.map((preset) => {
                    const active =
                      preset.primaryColor.toLowerCase() === form.primaryColor.toLowerCase() &&
                      preset.accentColor.toLowerCase() === form.accentColor.toLowerCase() &&
                      preset.design.bubbleStyle === form.chatDesign.bubbleStyle &&
                      preset.design.surface === form.chatDesign.surface &&
                      preset.design.font === form.chatDesign.font &&
                      preset.design.panelBackground === form.chatDesign.panelBackground;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => applyPreset(preset)}
                        aria-pressed={active}
                        className={`rounded-xl border p-2.5 text-left transition ${
                          active
                            ? "border-emerald-400/60 bg-emerald-500/10"
                            : "border-white/10 bg-black/20 hover:border-white/25"
                        }`}
                      >
                        <span
                          className="flex h-8 w-full items-center justify-center overflow-hidden rounded-lg border border-white/10"
                          style={{
                            backgroundImage: `linear-gradient(120deg, ${preset.primaryColor}, ${preset.accentColor})`,
                          }}
                          aria-hidden="true"
                        >
                          {active ? <Check className="h-4 w-4 text-white" /> : null}
                        </span>
                        <span className="mt-2 block text-xs font-semibold text-white">
                          {preset.name}
                        </span>
                        <span className="mt-0.5 block text-[11px] leading-snug text-zinc-500">
                          {preset.description}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className="brand-card p-6">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300">
                    <Paintbrush className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <h2 className="text-lg font-semibold text-white">Shape &amp; type</h2>
                    <p className="mt-1 text-sm text-zinc-400">
                      Bubble corners, backdrop texture, chat font and avatars.
                    </p>
                  </div>
                </div>

                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <Segmented
                    label="Bubble shape"
                    value={form.chatDesign.bubbleStyle}
                    onChange={(value) => updateDesign({ bubbleStyle: value })}
                    options={[
                      { value: "rounded", label: "Rounded" },
                      { value: "soft", label: "Soft" },
                      { value: "pill", label: "Pill" },
                      { value: "square", label: "Square" },
                    ]}
                  />
                  <Segmented
                    label="Message backdrop"
                    value={form.chatDesign.surface}
                    onChange={(value) => updateDesign({ surface: value })}
                    options={[
                      { value: "plain", label: "Plain" },
                      { value: "glow", label: "Glow" },
                      { value: "grid", label: "Grid" },
                    ]}
                  />
                  <div className="sm:col-span-2">
                    <Segmented
                      label="Chat font"
                      value={form.chatDesign.font}
                      onChange={(value) => updateDesign({ font: value })}
                      options={[
                        { value: "sans", label: "Sans" },
                        { value: "serif", label: "Serif" },
                        { value: "rounded", label: "Rounded" },
                        { value: "mono", label: "Mono" },
                      ]}
                    />
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3">
                  <div>
                    <p className="text-sm text-zinc-200">Show avatars</p>
                    <p className="mt-0.5 text-xs text-zinc-500">
                      Display your logo and the visitor icon beside each message.
                    </p>
                  </div>
                  <Toggle
                    checked={form.chatDesign.showAvatar}
                    onChange={(value) => updateDesign({ showAvatar: value })}
                    label="Show avatars"
                  />
                </div>
              </section>

              <section className="brand-card p-6">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-500/15 text-teal-300">
                    <Move className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <h2 className="text-lg font-semibold text-white">Position</h2>
                    <p className="mt-1 text-sm text-zinc-400">
                      Where the floating chat bubble sits on your website.
                    </p>
                  </div>
                </div>

                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <Segmented
                    label="Horizontal"
                    value={form.chatDesign.launcherSide}
                    onChange={(value) => updateDesign({ launcherSide: value })}
                    options={[
                      { value: "left", label: "Left" },
                      { value: "right", label: "Right" },
                    ]}
                  />
                  <Segmented
                    label="Vertical"
                    value={form.chatDesign.launcherVertical}
                    onChange={(value) => updateDesign({ launcherVertical: value })}
                    options={[
                      { value: "top", label: "Top" },
                      { value: "bottom", label: "Bottom" },
                    ]}
                  />
                </div>
                <p className="mt-3 text-xs text-zinc-500">
                  Currently placed {form.chatDesign.launcherVertical} {form.chatDesign.launcherSide}.
                  You can still override it per site with{" "}
                  <code className="text-emerald-200">data-position</code> and{" "}
                  <code className="text-emerald-200">data-vertical</code> on the embed script.
                </p>

                {snippet ? (
                  <div className="mt-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                         Embed snippet{snippetProject ? ` · ${snippetProject.title}` : ""}
                      </p>
                      <button
                        type="button"
                        onClick={() => void copySnippet()}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1.5 text-xs text-zinc-300 transition hover:border-emerald-500/40 hover:text-white"
                      >
                        {snippetCopied ? (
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
                    <p className="mt-1.5 text-[11px] text-zinc-500">
                      Updates as you change the corner — save to apply it everywhere. Paste it just
                      before <code className="text-zinc-400">&lt;/body&gt;</code>.
                    </p>
                  </div>
                ) : (
                  <p className="mt-3 text-xs text-zinc-500">
                    Create an assistant to get its embed snippet.
                  </p>
                )}
              </section>

              <section className="brand-card p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300">
                      <Palette className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div>
                      <h2 className="text-lg font-semibold text-white">Colors</h2>
                      <p className="mt-1 text-sm text-zinc-400">
                        Fine control over every surface of the chat window.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={resetColors}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1.5 text-xs text-zinc-300 transition hover:border-emerald-500/40 hover:text-white"
                  >
                    <RotateCw className="h-3.5 w-3.5" aria-hidden="true" /> Reset colours
                  </button>
                </div>

                <div className="mt-5 space-y-5">
                  <div>
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                      Brand palette
                    </p>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <ColorField
                        id="brand-primary"
                        label="Primary colour"
                        value={form.primaryColor}
                        fallback="#059669"
                        onChange={(value) => update("primaryColor", value)}
                      />
                      <ColorField
                        id="brand-accent"
                        label="Accent colour"
                        value={form.accentColor}
                        fallback="#14b8a6"
                        onChange={(value) => update("accentColor", value)}
                      />
                    </div>
                  </div>

                  <div className="border-t border-white/10 pt-5">
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                      Chat panel
                    </p>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <ColorField
                        id="design-panel"
                        label="Chatbot background"
                        value={form.chatDesign.panelBackground}
                        fallback={DEFAULT_CHAT_DESIGN.panelBackground}
                        onChange={(value) => updateDesign({ panelBackground: value })}
                      />
                      <ColorField
                        id="design-window"
                        label="Chat window background"
                        value={form.chatDesign.windowBackground}
                        fallback={DEFAULT_CHAT_DESIGN.windowBackground}
                        onChange={(value) => updateDesign({ windowBackground: value })}
                      />
                      <ColorField
                        id="design-header"
                        label="Header background"
                        value={form.chatDesign.headerBackground}
                        fallback={DEFAULT_CHAT_DESIGN.headerBackground}
                        onChange={(value) => updateDesign({ headerBackground: value })}
                      />
                      <ColorField
                        id="design-header-text"
                        label="Header text"
                        value={form.chatDesign.headerText}
                        fallback={DEFAULT_CHAT_DESIGN.headerText}
                        onChange={(value) => updateDesign({ headerText: value })}
                      />
                      <ColorField
                        id="design-border"
                        label="Borders"
                        value={form.chatDesign.borderColor}
                        fallback={DEFAULT_CHAT_DESIGN.borderColor}
                        onChange={(value) => updateDesign({ borderColor: value })}
                      />
                    </div>
                  </div>

                  <div className="border-t border-white/10 pt-5">
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                      Messages
                    </p>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <ColorField
                        id="design-bubble"
                        label="Chatbot bubble colour"
                        value={form.chatDesign.botBubbleBackground}
                        fallback={DEFAULT_CHAT_DESIGN.botBubbleBackground}
                        onChange={(value) => updateDesign({ botBubbleBackground: value })}
                      />
                      <ColorField
                        id="design-text"
                        label="Message text colour"
                        value={form.chatDesign.textColor}
                        fallback={DEFAULT_CHAT_DESIGN.textColor}
                        onChange={(value) => updateDesign({ textColor: value })}
                      />
                    </div>
                  </div>

                  <div className="border-t border-white/10 pt-5">
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                      Message box &amp; send button
                    </p>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <ColorField
                        id="design-input"
                        label="Input background"
                        value={form.chatDesign.inputBackground}
                        fallback={DEFAULT_CHAT_DESIGN.inputBackground}
                        onChange={(value) => updateDesign({ inputBackground: value })}
                      />
                      <ColorField
                        id="design-input-text"
                        label="Input text"
                        value={form.chatDesign.inputText}
                        fallback={DEFAULT_CHAT_DESIGN.inputText}
                        onChange={(value) => updateDesign({ inputText: value })}
                      />
                      <div className="sm:col-span-2">
                        <Segmented
                          label="Send button style"
                          value={form.chatDesign.sendButtonStyle}
                          onChange={(value) => updateDesign({ sendButtonStyle: value })}
                          options={[
                            { value: "gradient", label: "Brand gradient" },
                            { value: "solid", label: "Solid colour" },
                          ]}
                        />
                      </div>
                      <ColorField
                        id="design-send"
                        label="Send button colour"
                        value={form.chatDesign.sendButtonBackground}
                        fallback={DEFAULT_CHAT_DESIGN.sendButtonBackground}
                        onChange={(value) => updateDesign({ sendButtonBackground: value })}
                        disabled={form.chatDesign.sendButtonStyle === "gradient"}
                      />
                      <ColorField
                        id="design-send-text"
                        label="Send button icon colour"
                        value={form.chatDesign.sendButtonText}
                        fallback={DEFAULT_CHAT_DESIGN.sendButtonText}
                        onChange={(value) => updateDesign({ sendButtonText: value })}
                      />
                    </div>
                    {form.chatDesign.sendButtonStyle === "gradient" ? (
                      <p className="mt-2 text-xs text-zinc-500">
                        The gradient uses your primary and accent colours. Switch to a solid colour
                        to use the picker above.
                      </p>
                    ) : null}
                  </div>
                </div>
              </section>
            </>
          ) : null}

          {tab === "domain" ? (
            <section className="brand-card p-6">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300">
                  <Globe className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-lg font-semibold text-white">Custom domain</h2>
                  <p className="mt-1 text-sm text-zinc-400">
                    Serve your published chat at your own address instead of an /a/ link.
                  </p>
                </div>
              </div>

              <div className="mt-5">
                <label htmlFor="brand-domain" className="mb-1.5 block text-sm text-zinc-300">
                  Domain
                </label>
                <input
                  id="brand-domain"
                  value={plan.customDomain ? form.customDomain : ""}
                  onChange={(event) => update("customDomain", event.target.value)}
                  placeholder="chat.yourbrand.com"
                  className={inputClass}
                  disabled={!plan.customDomain}
                />
                <p className="mt-1.5 text-xs text-zinc-500">
                  Save first, then add the DNS records below and verify.
                </p>
                {!plan.customDomain ? (
                  <p className="mt-2 text-xs text-emerald-300">
                    Custom domains aren&apos;t included in your plan.{" "}
                    <Link href="/dashboard/plan" className="underline hover:text-emerald-200">
                      Upgrade to unlock
                    </Link>
                  </p>
                ) : null}
              </div>

              {plan.customDomain && form.customDomain && form.domainToken ? (
                <div className="mt-4 space-y-3 rounded-xl border border-white/10 bg-black/20 p-4 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    {form.domainVerifiedAt ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-medium text-emerald-300">
                        <ShieldCheck className="h-3.5 w-3.5" /> Verified
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-2.5 py-1 text-xs font-medium text-amber-300">
                        <CircleAlert className="h-3.5 w-3.5" /> Pending verification
                      </span>
                    )}
                    <span className="text-xs text-zinc-500">{form.customDomain}</span>
                  </div>

                  <ol className="list-decimal space-y-2 pl-5 text-xs text-zinc-400">
                    <li>
                      Point <code className="text-emerald-200">{form.customDomain}</code> with a{" "}
                      <span className="text-white">CNAME</span> record to the host serving this app.
                    </li>
                    <li>
                      Add a <span className="text-white">TXT</span> record:
                      <div className="mt-1.5 space-y-1.5">
                        <p className="break-all text-zinc-300">
                          Name:{" "}
                          <code className="rounded bg-black/40 px-1.5 py-0.5 text-emerald-200">
                            {form.domainToken.startsWith("botflow-verify=")
                              ? `_botflow-verify.${form.customDomain}`
                              : `_amigo-verify.${form.customDomain}`}
                          </code>
                        </p>
                        <div className="flex flex-wrap items-center gap-2">
                          <code className="break-all rounded bg-black/40 px-1.5 py-0.5 text-emerald-200">
                            {form.domainToken}
                          </code>
                          <button
                            type="button"
                            onClick={() => void copyToken()}
                            className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-2 py-1 text-[11px] text-white transition hover:bg-white/5"
                          >
                            {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                            {copied ? "Copied" : "Copy"}
                          </button>
                        </div>
                      </div>
                    </li>
                    <li>Wait for DNS to propagate, then verify.</li>
                  </ol>

                  {form.domainVerifiedAt ? (
                    <p className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
                      Visitors who open{" "}
                      <span className="font-medium">https://{form.customDomain}/</span> now land
                      directly on your published assistant. The address bar keeps your domain and
                      no /a/ link is shown.
                    </p>
                  ) : null}

                  <button
                    type="button"
                    onClick={() => void verifyDomain()}
                    disabled={verifying || Boolean(form.domainVerifiedAt) || !plan.customDomain}
                    className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-xs font-medium text-emerald-200 transition hover:bg-emerald-500/20 disabled:opacity-50"
                  >
                    {verifying ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <RotateCw className="h-3.5 w-3.5" />
                    )}
                    {form.domainVerifiedAt ? "Verified" : "Verify domain"}
                  </button>

                  <button
                    type="button"
                    onClick={() => void removeDomain()}
                    disabled={removingDomain || saving}
                    className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-4 py-2 text-xs font-medium text-zinc-300 transition hover:border-red-500/40 hover:text-red-200 disabled:opacity-50"
                  >
                    {removingDomain ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" />
                    )}
                    Remove domain
                  </button>

                  {verifyNote ? (
                    <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
                      {verifyNote}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </section>
          ) : null}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
          <div className="brand-card p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                Live preview
              </p>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Updates instantly
              </span>
            </div>
            <div className="mt-4">
              <ChatBrandPreview
                brandName={form.brandName}
                logoUrl={logoPreview}
                primaryColor={form.primaryColor}
                accentColor={form.accentColor}
                chatFooterNote={form.chatFooterNote}
                hideBranding={plan.whiteLabel && form.hideBranding}
                welcomeMessage={form.welcomeMessage}
                design={form.chatDesign}
              />
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-zinc-500">
              Previews the chat your visitors see. Save branding to publish these changes.
            </p>
          </div>

          <div className="brand-card p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Preview live chats
            </p>
            {projects.length === 0 ? (
              <p className="mt-3 text-xs text-zinc-500">
                No projects yet — branding applies to every chat you publish.
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {projects.map((project) => (
                  <li key={project.id} className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate text-zinc-300">{project.title}</span>
                    {project.ready ? (
                      <Link
                        href={`/a/${project.id}`}
                        target="_blank"
                        className="shrink-0 text-emerald-300 hover:text-emerald-200"
                      >
                        Open chat ↗
                      </Link>
                    ) : (
                      <span className="shrink-0 text-zinc-600">Publish first</span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3">
        <p className="text-xs text-zinc-500">
          Changes apply to every published chat in your workspace.
        </p>
        <button
          type="button"
          onClick={() => void save()}
          disabled={saving}
          className="brand-btn-primary"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save branding
        </button>
      </div>
    </div>
  );
}

const MAX_LOGO_SOURCE_BYTES = 8 * 1024 * 1024;

/** Re-encodes big uploads to a 512px WebP before they leave the browser. */
async function prepareLogo(file: File): Promise<File> {
  if (!/^image\/(png|jpe?g|webp)$/i.test(file.type)) {
    throw new Error("Upload a PNG, JPG or WebP image. SVG is not accepted.");
  }
  if (file.size > MAX_LOGO_SOURCE_BYTES) {
    throw new Error("That image is too large. Use a file under 8 MB.");
  }
  if (file.size <= 350 * 1024) return file;

  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return file;
  try {
    const max = 512;
    const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((result) => resolve(result), "image/webp", 0.9);
    });
    if (!blob) return file;
    return new File([blob], "logo.webp", { type: "image/webp" });
  } finally {
    bitmap.close?.();
  }
}
