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
  Palette,
  RotateCw,
  Save,
  Send,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";

type Workspace = {
  brandName: string;
  logoUrl: string;
  primaryColor: string;
  accentColor: string;
  supportEmail: string;
  chatFooterNote: string;
  hideBranding: boolean;
  customDomain: string;
  domainToken: string;
  domainVerifiedAt: string | null;
  logoAssetId: number | null;
  logoPreviewUrl: string;
};

type ProjectLink = { id: number; title: string; ready: boolean };

const inputClass =
  "brand-input";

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
        checked ? "border-violet-400/60 bg-violet-500/70" : "border-white/15 bg-white/10"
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

export function WorkspaceBrandingForm({
  initialWorkspace,
  projects,
  plan,
}: {
  initialWorkspace: Workspace;
  projects: ProjectLink[];
  plan: { hasAccess: boolean; planName: string; whiteLabel: boolean; customDomain: boolean };
}) {
  const [form, setForm] = useState(initialWorkspace);
  const [saving, setSaving] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [verifyNote, setVerifyNote] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const brandLabel = form.brandName.trim() || "Your brand";
  const initial = brandLabel.slice(0, 1).toUpperCase();

  function update<K extends keyof Workspace>(key: K, value: Workspace[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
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

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <section className="brand-card p-6">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300">
                <Palette className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-lg font-semibold text-white">Brand identity</h2>
                <p className="mt-1 text-sm text-zinc-400">
                  Used on your published chat pages. Leave a field blank to keep the Amigo defaults.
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
                <p className="mb-1.5 block text-sm text-zinc-300">Logo</p>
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
                      ? "border-violet-400/60 bg-violet-500/10"
                      : "border-white/15 bg-black/20"
                  }`}
                >
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-white/[0.06]">
                    {form.logoPreviewUrl ? (
                      <Image
                        src={form.logoPreviewUrl}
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
                        {initial}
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
                        {uploading
                          ? "Uploading…"
                          : form.logoPreviewUrl
                            ? "Replace logo"
                            : "Upload logo"}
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
                      {form.logoPreviewUrl ? (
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
                      PNG, JPG or WebP up to 1 MB. Square works best — larger images are resized to
                      512px. Drag and drop works too.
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
              <div>
                <label htmlFor="brand-primary" className="mb-1.5 block text-sm text-zinc-300">
                  Primary colour
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="brand-primary"
                    type="color"
                    value={form.primaryColor}
                    onChange={(event) => update("primaryColor", event.target.value)}
                    className="h-10 w-12 cursor-pointer rounded-lg border border-white/10 bg-transparent"
                  />
                  <input
                    aria-label="Primary colour hex"
                    value={form.primaryColor}
                    onChange={(event) => update("primaryColor", event.target.value)}
                    maxLength={7}
                    className={inputClass}
                  />
                </div>
              </div>
              <div>
                <label htmlFor="brand-accent" className="mb-1.5 block text-sm text-zinc-300">
                  Accent colour
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="brand-accent"
                    type="color"
                    value={form.accentColor}
                    onChange={(event) => update("accentColor", event.target.value)}
                    className="h-10 w-12 cursor-pointer rounded-lg border border-white/10 bg-transparent"
                  />
                  <input
                    aria-label="Accent colour hex"
                    value={form.accentColor}
                    onChange={(event) => update("accentColor", event.target.value)}
                    maxLength={7}
                    className={inputClass}
                  />
                </div>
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
                  <p className="mt-1 text-xs text-violet-300">
                    White-label branding isn&apos;t included in your plan.{" "}
                    <Link href="/dashboard/plan" className="underline hover:text-violet-200">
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
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300">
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
                <p className="mt-2 text-xs text-violet-300">
                  Custom domains aren&apos;t included in your plan.{" "}
                  <Link href="/dashboard/plan" className="underline hover:text-violet-200">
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
                    Point <code className="text-violet-200">{form.customDomain}</code> with a{" "}
                    <span className="text-white">CNAME</span> record to the host serving this app.
                  </li>
                  <li>
                    Add a <span className="text-white">TXT</span> record:
                    <div className="mt-1.5 space-y-1.5">
                      <p className="break-all text-zinc-300">
                        Name:{" "}
                        <code className="rounded bg-black/40 px-1.5 py-0.5 text-violet-200">
                          {form.domainToken.startsWith("botflow-verify=")
                            ? `_botflow-verify.${form.customDomain}`
                            : `_amigo-verify.${form.customDomain}`}
                        </code>
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <code className="break-all rounded bg-black/40 px-1.5 py-0.5 text-violet-200">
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

                <button
                  type="button"
                  onClick={() => void verifyDomain()}
                  disabled={verifying || Boolean(form.domainVerifiedAt) || !plan.customDomain}
                  className="inline-flex items-center gap-2 rounded-xl border border-violet-500/40 bg-violet-500/10 px-4 py-2 text-xs font-medium text-violet-200 transition hover:bg-violet-500/20 disabled:opacity-50"
                >
                  {verifying ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RotateCw className="h-3.5 w-3.5" />
                  )}
                  {form.domainVerifiedAt ? "Verified" : "Verify domain"}
                </button>

                {verifyNote ? (
                  <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
                    {verifyNote}
                  </p>
                ) : null}
              </div>
            ) : null}
          </section>
        </div>

        <aside className="space-y-4">
          <div className="brand-card p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Live preview
            </p>
            <div className="mt-4 overflow-hidden rounded-2xl border border-white/10 bg-[#0a0812]">
              <div className="flex items-center gap-2.5 border-b border-white/10 px-4 py-3">
                {form.logoPreviewUrl ? (
                  <Image
                    src={form.logoPreviewUrl}
                    alt=""
                    width={32}
                    height={32}
                    className="h-8 w-8 rounded-lg border border-white/10 bg-white/[0.06] object-contain p-0.5"
                    unoptimized
                  />
                ) : (
                  <span
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-sm font-semibold text-white"
                    style={{
                      backgroundImage: `linear-gradient(135deg, ${form.primaryColor}, ${form.accentColor})`,
                    }}
                  >
                    {initial}
                  </span>
                )}
                <span className="truncate text-sm font-semibold text-white">{brandLabel}</span>
              </div>
              <div className="space-y-3 p-4">
                <div className="max-w-[85%] rounded-2xl rounded-tl-sm border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-xs text-zinc-100">
                  Hi! How can I help you today?
                </div>
                <div
                  className="ml-auto max-w-[85%] rounded-2xl rounded-tr-sm px-3.5 py-2.5 text-xs text-white"
                  style={{
                    backgroundImage: `linear-gradient(120deg, ${form.primaryColor}, ${form.accentColor})`,
                  }}
                >
                  I&apos;d like to book a call.
                </div>
                <div className="brand-input flex items-center gap-2 px-3 py-2">
                  <span className="flex-1 truncate text-xs text-zinc-600">Type your message…</span>
                  <span
                    className="flex h-6 w-6 items-center justify-center rounded-lg text-white"
                    style={{
                      backgroundImage: `linear-gradient(135deg, ${form.primaryColor}, ${form.accentColor})`,
                    }}
                  >
                    <Send className="h-3 w-3" />
                  </span>
                </div>
              </div>
              <div className="border-t border-white/10 px-4 py-2.5 text-center text-[11px] text-zinc-600">
                {form.chatFooterNote ? (
                  <p className="mb-1 text-zinc-500">{form.chatFooterNote}</p>
                ) : null}
                {form.hideBranding ? (
                  <p>{brandLabel}</p>
                ) : (
                  <p>
                    Powered by <span className="text-zinc-400">Amigo AI</span>
                  </p>
                )}
              </div>
            </div>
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
                        className="shrink-0 text-violet-300 hover:text-violet-200"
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
        <p className="text-xs text-zinc-500">Changes apply to every published chat in your workspace.</p>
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
