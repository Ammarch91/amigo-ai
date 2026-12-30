"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Building2, KeyRound, Loader2, UserRound } from "lucide-react";
import { authClient } from "@/lib/auth-client";

type Profile = {
  businessName: string;
  country: string;
  websiteUrl: string;
  phone: string;
};

export function AccountSettingsForm({
  name,
  email,
  profile,
}: {
  name: string;
  email: string;
  profile: Profile;
}) {
  const router = useRouter();
  const [fullName, setFullName] = useState(name);
  const [savingName, setSavingName] = useState(false);
  const [details, setDetails] = useState(profile);
  const [savingDetails, setSavingDetails] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [errors, setErrors] = useState<string | null>(null);

  async function saveName(e: React.FormEvent) {
    e.preventDefault();
    setErrors(null);
    if (fullName.trim().length < 2) {
      setErrors("Enter your full name.");
      return;
    }
    setSavingName(true);
    try {
      const { error } = await authClient.updateUser({ name: fullName.trim() });
      if (error) throw new Error(error.message ?? "Could not update your name.");
      toast.success("Profile updated");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update your name.");
    } finally {
      setSavingName(false);
    }
  }

  async function saveDetails(e: React.FormEvent) {
    e.preventDefault();
    setErrors(null);
    setSavingDetails(true);
    try {
      const res = await fetch("/api/account/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(details),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not save business details.");
      toast.success("Business details saved");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save business details.");
    } finally {
      setSavingDetails(false);
    }
  }

  async function savePassword(e: React.FormEvent) {
    e.preventDefault();
    setErrors(null);
    if (newPassword.length < 8) {
      setErrors("New password must be at least 8 characters.");
      return;
    }
    setSavingPassword(true);
    try {
      const { error } = await authClient.changePassword({
        currentPassword,
        newPassword,
        revokeOtherSessions: true,
      });
      if (error) throw new Error(error.message ?? "Could not change password.");
      toast.success("Password changed");
      setCurrentPassword("");
      setNewPassword("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not change password.");
    } finally {
      setSavingPassword(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <form onSubmit={saveName} className="brand-card space-y-4 p-6">
        <div className="flex items-center gap-3">
          <span className="brand-icon-chip h-9 w-9 rounded-xl">
            <UserRound className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-semibold text-white">Profile</h2>
            <p className="text-xs text-zinc-500">How your name appears across your account.</p>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="name" className="mb-1.5 block text-sm text-zinc-300">
              Full name
            </label>
            <input
              id="name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="brand-input"
            />
          </div>
          <div>
            <label htmlFor="email" className="mb-1.5 block text-sm text-zinc-300">
              Email
            </label>
            <input id="email" value={email} disabled className="brand-input" />
          </div>
        </div>
        <button type="submit" disabled={savingName} className="brand-btn-primary">
          {savingName ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Saving…
            </>
          ) : (
            "Save profile"
          )}
        </button>
      </form>

      <form onSubmit={saveDetails} className="brand-card space-y-4 p-6">
        <div className="flex items-center gap-3">
          <span className="brand-icon-chip h-9 w-9 rounded-xl">
            <Building2 className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-semibold text-white">Business details</h2>
            <p className="text-xs text-zinc-500">Used on invoices and reports.</p>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="business" className="mb-1.5 block text-sm text-zinc-300">
              Business name
            </label>
            <input
              id="business"
              value={details.businessName}
              onChange={(e) => setDetails({ ...details, businessName: e.target.value })}
              className="brand-input"
            />
          </div>
          <div>
            <label htmlFor="country" className="mb-1.5 block text-sm text-zinc-300">
              Country
            </label>
            <input
              id="country"
              value={details.country}
              onChange={(e) => setDetails({ ...details, country: e.target.value })}
              className="brand-input"
            />
          </div>
          <div>
            <label htmlFor="website" className="mb-1.5 block text-sm text-zinc-300">
              Website URL
            </label>
            <input
              id="website"
              value={details.websiteUrl}
              onChange={(e) => setDetails({ ...details, websiteUrl: e.target.value })}
              placeholder="https://"
              className="brand-input"
            />
          </div>
          <div>
            <label htmlFor="phone" className="mb-1.5 block text-sm text-zinc-300">
              Phone
            </label>
            <input
              id="phone"
              value={details.phone}
              onChange={(e) => setDetails({ ...details, phone: e.target.value })}
              className="brand-input"
            />
          </div>
        </div>
        <button type="submit" disabled={savingDetails} className="brand-btn-primary">
          {savingDetails ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Saving…
            </>
          ) : (
            "Save details"
          )}
        </button>
      </form>

      <form onSubmit={savePassword} className="brand-card space-y-4 p-6">
        <div className="flex items-center gap-3">
          <span className="brand-icon-chip h-9 w-9 rounded-xl">
            <KeyRound className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-semibold text-white">Password</h2>
            <p className="text-xs text-zinc-500">
              Changing your password signs out other sessions.
            </p>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="current" className="mb-1.5 block text-sm text-zinc-300">
              Current password
            </label>
            <input
              id="current"
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="brand-input"
            />
          </div>
          <div>
            <label htmlFor="new" className="mb-1.5 block text-sm text-zinc-300">
              New password
            </label>
            <input
              id="new"
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="brand-input"
            />
          </div>
        </div>
        {errors && <p className="text-sm text-red-400">{errors}</p>}
        <button type="submit" disabled={savingPassword} className="brand-btn-primary">
          {savingPassword ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Updating…
            </>
          ) : (
            "Change password"
          )}
        </button>
      </form>
    </div>
  );
}
