"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

export function SupportForm() {
  const router = useRouter();
  const [subject, setSubject] = useState("");
  const [category, setCategory] = useState("general");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (subject.trim().length < 3) {
      setError("Enter a short subject.");
      return;
    }
    if (message.trim().length < 10) {
      setError("Describe the issue in at least 10 characters.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject: subject.trim(), category, message: message.trim() }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not create ticket.");
      toast.success("Support request submitted");
      setSubject("");
      setMessage("");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create ticket.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit} className="brand-card space-y-4 p-6">
      <div>
        <h2 className="text-base font-semibold text-white">Submit a support request</h2>
        <p className="mt-1 text-xs text-zinc-500">
          Share as much detail as you can so we can help faster.
        </p>
      </div>
      <div>
        <label htmlFor="subject" className="mb-1.5 block text-sm text-zinc-300">Subject</label>
        <input
          id="subject"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          className="brand-input"
        />
      </div>
      <div>
        <label htmlFor="category" className="mb-1.5 block text-sm text-zinc-300">Topic</label>
        <select
          id="category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="brand-input"
        >
          <option value="general">General question</option>
          <option value="billing">Billing or invoice</option>
          <option value="project">Active project</option>
          <option value="technical">Technical issue</option>
        </select>
      </div>
      <div>
        <label htmlFor="message" className="mb-1.5 block text-sm text-zinc-300">How can we help?</label>
        <textarea
          id="message"
          rows={4}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          className="brand-input resize-y"
        />
      </div>
      {error && <p className="text-sm text-red-400">{error}</p>}
      <button
        type="submit"
        disabled={submitting}
        className="brand-btn-primary"
      >
        {submitting ? <><Loader2 className="h-4 w-4 animate-spin" /> Sending…</> : "Submit request"}
      </button>
    </form>
  );
}
