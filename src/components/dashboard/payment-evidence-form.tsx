"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Upload } from "lucide-react";

export function PaymentEvidenceForm({
  paymentId,
  reference,
}: {
  paymentId: number;
  reference: string | null;
}) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [ref, setRef] = useState(reference ?? "");
  const [notes, setNotes] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!file) {
      setError("Choose a receipt or screenshot first.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("The file is too large. Upload a receipt under 5 MB.");
      return;
    }
    setPending(true);
    try {
      const body = new FormData();
      body.append("file", file);
      if (ref.trim()) body.append("reference", ref.trim());
      if (notes.trim()) body.append("notes", notes.trim());

      const res = await fetch(`/api/account/payments/${paymentId}/evidence`, {
        method: "POST",
        body,
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not upload evidence.");
      toast.success("Payment evidence uploaded");
      setFile(null);
      setNotes("");
      if (fileRef.current) fileRef.current.value = "";
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload evidence.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-5 space-y-4 border-t border-white/10 pt-5">
      <div>
        <h3 className="text-sm font-semibold text-white">Upload payment evidence</h3>
        <p className="mt-1 text-xs text-zinc-500">
          Attach a receipt or screenshot (PNG, JPG, WEBP, GIF or PDF, up to 5 MB). Your
          project will be activated after our team verifies the payment.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="pay-file" className="mb-1.5 block text-sm text-zinc-300">
            Receipt or screenshot <span className="text-red-400">*</span>
          </label>
          <input
            ref={fileRef}
            id="pay-file"
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif,application/pdf"
            onChange={(e) => {
              setFile(e.target.files?.[0] ?? null);
              setError(null);
            }}
            className="w-full cursor-pointer rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-zinc-300 file:mr-3 file:rounded-lg file:border-0 file:bg-violet-600/80 file:px-3 file:py-1.5 file:text-xs file:text-white"
          />
        </div>
        <div>
          <label htmlFor="pay-ref" className="mb-1.5 block text-sm text-zinc-300">
            Transaction / payment reference
          </label>
          <input
            id="pay-ref"
            value={ref}
            onChange={(e) => setRef(e.target.value)}
            placeholder="Reference from your payment"
            className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white"
          />
        </div>
        <div>
          <label htmlFor="pay-note" className="mb-1.5 block text-sm text-zinc-300">
            Note (optional)
          </label>
          <input
            id="pay-note"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Anything we should know"
            className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white"
          />
        </div>
      </div>

      {error && <p className="text-sm text-red-400">{error}</p>}

      <button
        type="submit"
        disabled={pending}
        className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50"
      >
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
        {pending ? "Uploading…" : "Submit payment evidence"}
      </button>
    </form>
  );
}
