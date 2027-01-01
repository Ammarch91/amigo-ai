"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  CheckCircle2,
  Copy,
  Loader2,
  MailCheck,
  ShieldCheck,
  ShieldOff,
  Smartphone,
  X,
} from "lucide-react";
import { authClient } from "@/lib/auth-client";

type Mode = "idle" | "enable-password" | "enable-scan" | "disable-password" | "backup-password";

function secretFromUri(uri: string) {
  try {
    const secret = new URL(uri).searchParams.get("secret");
    return secret ?? "";
  } catch {
    return "";
  }
}

export function SecurityCard({
  email,
  emailVerified,
  twoFactorEnabled,
}: {
  email: string;
  emailVerified: boolean;
  twoFactorEnabled: boolean;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("idle");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [qrSvg, setQrSvg] = useState<string | null>(null);
  const [manualKey, setManualKey] = useState("");
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [code, setCode] = useState("");

  function reset() {
    setMode("idle");
    setPassword("");
    setCode("");
    setError(null);
    setQrSvg(null);
    setManualKey("");
    setBackupCodes([]);
  }

  async function copy(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`${label} copied`);
    } catch {
      toast.error("Could not copy. Select the text and copy it manually.");
    }
  }

  async function startEnable(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError("Enter your account password.");
      return;
    }

    setBusy(true);
    try {
      const { data, error: enableError } = await authClient.twoFactor.enable({
        password,
        method: "totp",
      });
      if (enableError || !data || data.method !== "totp") {
        setError(enableError?.message ?? "Could not start two-factor setup.");
        return;
      }

      const uri = data.totpURI;
      setManualKey(secretFromUri(uri));
      setBackupCodes(data.backupCodes ?? []);
      setPassword("");

      try {
        const res = await fetch("/api/account/security/two-factor/qr", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ uri }),
        });
        const json = await res.json();
        if (res.ok && json.ok) setQrSvg(json.data.svg as string);
      } catch {
        setQrSvg(null);
      }

      setMode("enable-scan");
    } catch {
      setError("Could not start two-factor setup.");
    } finally {
      setBusy(false);
    }
  }

  async function confirmEnable(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!/^\d{6}$/.test(code.trim())) {
      setError("Enter the 6-digit code from your authenticator app.");
      return;
    }

    setBusy(true);
    try {
      const { error: verifyError } = await authClient.twoFactor.verifyTotp({ code: code.trim() });
      if (verifyError) {
        setError(verifyError.message ?? "That code is not valid. Try the next one.");
        return;
      }
      toast.success("Two-factor authentication is on");
      reset();
      router.refresh();
    } catch {
      setError("That code could not be checked. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function startDisable(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const { error: disableError } = await authClient.twoFactor.disable({ password });
      if (disableError) {
        setError(disableError.message ?? "Could not turn off two-factor authentication.");
        return;
      }
      toast.success("Two-factor authentication is off");
      reset();
      router.refresh();
    } catch {
      setError("Could not turn off two-factor authentication.");
    } finally {
      setBusy(false);
    }
  }

  async function startBackupCodes(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const { data, error: codesError } = await authClient.twoFactor.generateBackupCodes({
        password,
      });
      if (codesError || !data) {
        setError(codesError?.message ?? "Could not create new backup codes.");
        return;
      }
      setBackupCodes(data.backupCodes ?? []);
      setPassword("");
      setMode("idle");
      toast.success("New backup codes created");
    } catch {
      setError("Could not create new backup codes.");
    } finally {
      setBusy(false);
    }
  }

  async function resendVerification() {
    setBusy(true);
    try {
      const res = await fetch("/api/auth/send-verification-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, callbackURL: "/dashboard/settings" }),
      });
      if (!res.ok) throw new Error();
      toast.success("Verification email sent", {
        description: "Check your inbox and open the link to confirm this address.",
      });
    } catch {
      toast.error("Could not send the verification email. Try again in a moment.");
    } finally {
      setBusy(false);
    }
  }

  const passwordForm = (
    onSubmit: (e: React.FormEvent) => void,
    label: string,
    submitLabel: string,
  ) => (
    <form onSubmit={onSubmit} className="space-y-3">
      <div>
        <label htmlFor="security-password" className="mb-1.5 block text-sm text-zinc-300">
          Confirm with your password
        </label>
        <input
          id="security-password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Enter your account password"
          className="brand-input"
        />
      </div>
      {error ? <p className="text-sm text-red-400">{error}</p> : null}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={busy} className="brand-btn-primary">
          {busy ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Working…
            </>
          ) : (
            submitLabel
          )}
        </button>
        <button type="button" onClick={reset} className="brand-btn-secondary" disabled={busy}>
          Cancel
        </button>
      </div>
      <p className="text-xs text-zinc-500">{label}</p>
    </form>
  );

  return (
    <section className="brand-card space-y-5 p-6">
      <div className="flex items-center gap-3">
        <span className="brand-icon-chip h-9 w-9 rounded-xl">
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-base font-semibold text-white">Security</h2>
          <p className="text-xs text-zinc-500">
            Confirm your email and protect your account with two-factor authentication.
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-sm font-medium text-white">
              <MailCheck className="h-4 w-4 text-emerald-300" aria-hidden="true" />
              Email address
            </p>
            <p className="mt-1 truncate text-sm text-zinc-400">{email}</p>
            <p className="mt-1 text-xs">
              {emailVerified ? (
                <span className="inline-flex items-center gap-1.5 text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Verified
                </span>
              ) : (
                <span className="text-amber-300">Not verified yet</span>
              )}
            </p>
          </div>
          {emailVerified ? null : (
            <button
              type="button"
              onClick={resendVerification}
              disabled={busy}
              className="brand-btn-secondary text-sm"
            >
              {busy ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Sending…
                </>
              ) : (
                "Send verification email"
              )}
            </button>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-sm font-medium text-white">
              <Smartphone className="h-4 w-4 text-emerald-300" aria-hidden="true" />
              Two-factor authentication
            </p>
            <p className="mt-1 text-xs">
              {twoFactorEnabled ? (
                <span className="inline-flex items-center gap-1.5 text-emerald-300">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  On — a code is required at every sign-in
                </span>
              ) : (
                <span className="text-zinc-400">
                  Off — add a 6-digit code from an authenticator app
                </span>
              )}
            </p>
          </div>
          {mode === "idle" ? (
            <div className="flex flex-wrap gap-2">
              {twoFactorEnabled ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setMode("backup-password");
                    }}
                    className="brand-btn-secondary text-sm"
                  >
                    New backup codes
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setMode("disable-password");
                    }}
                    className="brand-btn-secondary text-sm text-red-300"
                  >
                    <ShieldOff className="h-4 w-4" aria-hidden="true" />
                    Turn off
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setMode("enable-password");
                  }}
                  className="brand-btn-primary text-sm"
                >
                  Turn on two-factor
                </button>
              )}
            </div>
          ) : null}
        </div>

        {mode === "enable-password"
          ? passwordForm(startEnable, "We ask for your password before changing security settings.", "Continue")
          : null}

        {mode === "disable-password"
          ? passwordForm(
              startDisable,
              "Turning this off removes the code requirement at sign-in.",
              "Turn off two-factor",
            )
          : null}

        {mode === "backup-password"
          ? passwordForm(
              startBackupCodes,
              "New codes replace the old ones immediately. Store them somewhere safe.",
              "Create new codes",
            )
          : null}

        {mode === "enable-scan" ? (
          <div className="mt-4 space-y-4 border-t border-white/[0.07] pt-4">
            <div className="flex flex-col gap-4 sm:flex-row">
              <div className="flex h-[232px] w-[232px] shrink-0 items-center justify-center rounded-xl bg-white p-2">
                {qrSvg ? (
                  <div
                    className="h-full w-full [&>svg]:h-full [&>svg]:w-full"
                    dangerouslySetInnerHTML={{ __html: qrSvg }}
                  />
                ) : (
                  <Loader2 className="h-6 w-6 animate-spin text-zinc-400" aria-hidden="true" />
                )}
              </div>
              <div className="min-w-0 flex-1 space-y-3">
                <p className="text-sm text-zinc-300">
                  Scan this code with Google Authenticator, 1Password, Authy or any TOTP app.
                </p>
                {manualKey ? (
                  <div>
                    <p className="text-xs text-zinc-500">Can&apos;t scan? Enter this key manually:</p>
                    <div className="mt-1 flex items-center gap-2">
                      <code className="min-w-0 flex-1 truncate rounded-lg border border-white/[0.07] bg-black/30 px-3 py-2 text-xs text-zinc-200">
                        {manualKey}
                      </code>
                      <button
                        type="button"
                        onClick={() => copy(manualKey, "Setup key")}
                        aria-label="Copy setup key"
                        className="brand-btn-secondary px-2.5 py-2"
                      >
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ) : null}
                {backupCodes.length ? (
                  <div>
                    <p className="text-xs text-zinc-500">
                      Backup codes — each one signs you in once if you lose your phone.
                    </p>
                    <div className="mt-1 grid grid-cols-2 gap-1.5 rounded-lg border border-white/[0.07] bg-black/30 p-3 font-mono text-xs text-zinc-300">
                      {backupCodes.map((value) => (
                        <span key={value}>{value}</span>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => copy(backupCodes.join("\n"), "Backup codes")}
                      className="mt-2 inline-flex items-center gap-1.5 text-xs text-emerald-300 hover:text-emerald-200"
                    >
                      <Copy className="h-3 w-3" aria-hidden="true" />
                      Copy all codes
                    </button>
                  </div>
                ) : null}
              </div>
            </div>

            <form onSubmit={confirmEnable} className="space-y-3 border-t border-white/[0.07] pt-4">
              <div>
                <label htmlFor="totp-code" className="mb-1.5 block text-sm text-zinc-300">
                  Enter the 6-digit code shown in the app
                </label>
                <input
                  id="totp-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="123456"
                  className="brand-input tracking-[0.3em]"
                />
              </div>
              {error ? <p className="text-sm text-red-400">{error}</p> : null}
              <div className="flex flex-wrap gap-2">
                <button type="submit" disabled={busy} className="brand-btn-primary">
                  {busy ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Verifying…
                    </>
                  ) : (
                    "Verify and turn on"
                  )}
                </button>
                <button
                  type="button"
                  onClick={reset}
                  className="brand-btn-secondary"
                  disabled={busy}
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                  Cancel setup
                </button>
              </div>
            </form>
          </div>
        ) : null}

        {mode === "idle" && backupCodes.length ? (
          <div className="mt-4 border-t border-white/[0.07] pt-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs text-zinc-500">
                New backup codes — save them now, they won&apos;t be shown again.
              </p>
              <button
                type="button"
                onClick={() => setBackupCodes([])}
                className="text-xs text-zinc-400 hover:text-zinc-200"
              >
                Hide
              </button>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-1.5 rounded-lg border border-white/[0.07] bg-black/30 p-3 font-mono text-xs text-zinc-300">
              {backupCodes.map((value) => (
                <span key={value}>{value}</span>
              ))}
            </div>
            <button
              type="button"
              onClick={() => copy(backupCodes.join("\n"), "Backup codes")}
              className="mt-2 inline-flex items-center gap-1.5 text-xs text-emerald-300 hover:text-emerald-200"
            >
              <Copy className="h-3 w-3" aria-hidden="true" />
              Copy all codes
            </button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
