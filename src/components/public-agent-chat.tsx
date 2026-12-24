"use client";

import { useEffect, useRef, useState } from "react";
import {
  Bot,
  CheckCircle2,
  Loader2,
  RotateCcw,
  Send,
  User,
  UserPlus,
  X,
} from "lucide-react";

type ChatTurn = { role: "user" | "assistant"; content: string };

type PublicAgent = {
  name: string;
  businessName: string;
  greeting: string;
  conversationQuestions: string[];
};

const inputClass =
  "w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-violet-500/60 focus:outline-none disabled:opacity-60";

export function PublicAgentChat({
  projectId,
  agent,
}: {
  projectId: number;
  agent: PublicAgent;
}) {
  const [messages, setMessages] = useState<ChatTurn[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const [leadOpen, setLeadOpen] = useState(false);
  const [leadSent, setLeadSent] = useState(false);
  const [leadName, setLeadName] = useState("");
  const [leadEmail, setLeadEmail] = useState("");
  const [leadPhone, setLeadPhone] = useState("");
  const [leadMessage, setLeadMessage] = useState("");
  const [leadPending, setLeadPending] = useState(false);
  const [leadError, setLeadError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ name?: string; email?: string }>({});

  const scrollRef = useRef<HTMLDivElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);

  const greeting = agent.greeting.trim() || `Hi! I'm ${agent.name || "your assistant"}. How can I help?`;
  const starters = agent.conversationQuestions.map((q) => q.trim()).filter(Boolean).slice(0, 4);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, sending, chatError]);

  useEffect(() => {
    if (leadOpen) nameRef.current?.focus();
  }, [leadOpen]);

  async function sendMessage(text: string) {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setChatError(null);
    const history: ChatTurn[] = [...messages, { role: "user", content: trimmed }];
    setMessages(history);
    setInput("");
    setSending(true);
    try {
      const res = await fetch(`/api/public/agents/${projectId}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "The assistant could not reply.");
      setMessages((prev) => [...prev, { role: "assistant", content: String(json.data.reply) }]);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "The assistant could not reply. Please try again.";
      setChatError(message);
      setMessages(history.slice(0, -1));
      setInput(trimmed);
    } finally {
      setSending(false);
    }
  }

  function resetChat() {
    setMessages([]);
    setInput("");
    setChatError(null);
  }

  async function submitLead(e: React.FormEvent) {
    e.preventDefault();
    if (leadPending) return;
    setLeadError(null);
    const errors: { name?: string; email?: string } = {};
    if (leadName.trim().length < 2) errors.name = "Enter your name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(leadEmail.trim())) {
      errors.email = "Enter a valid email address.";
    }
    setFieldErrors(errors);
    if (errors.name || errors.email) {
      if (errors.name) nameRef.current?.focus();
      return;
    }

    const transcript: ChatTurn[] = [
      ...(agent.greeting.trim() ? [{ role: "assistant" as const, content: greeting }] : []),
      ...messages,
    ];

    setLeadPending(true);
    try {
      const res = await fetch(`/api/public/agents/${projectId}/leads`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: leadName.trim(),
          email: leadEmail.trim(),
          phone: leadPhone.trim(),
          message: leadMessage.trim(),
          transcript,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not save your details.");
      setLeadSent(true);
      setLeadOpen(false);
      setLeadName("");
      setLeadEmail("");
      setLeadPhone("");
      setLeadMessage("");
      setFieldErrors({});
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not save your details. Please try again.";
      setLeadError(message);
    } finally {
      setLeadPending(false);
    }
  }

  return (
    <div className="brand-card p-4 sm:p-6">
      <div
        ref={scrollRef}
        role="log"
        aria-live="polite"
        aria-label="Chat with the assistant"
        className="max-h-[60vh] min-h-56 space-y-3 overflow-y-auto rounded-xl border border-white/10 bg-black/20 p-4"
      >
        <div className="flex items-start gap-2.5">
          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-violet-500/15 text-violet-300">
            <Bot className="h-4 w-4" />
          </span>
          <div className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-tl-sm border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-sm leading-relaxed text-zinc-100">
            {greeting}
          </div>
        </div>

        {messages.map((message, index) =>
          message.role === "user" ? (
            <div key={index} className="flex items-start justify-end gap-2.5">
              <div className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-tr-sm bg-gradient-to-r from-violet-600 to-fuchsia-600 px-3.5 py-2.5 text-sm leading-relaxed text-white">
                {message.content}
              </div>
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/[0.06] text-zinc-300">
                <User className="h-4 w-4" />
              </span>
            </div>
          ) : (
            <div key={index} className="flex items-start gap-2.5">
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-violet-500/15 text-violet-300">
                <Bot className="h-4 w-4" />
              </span>
              <div className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-tl-sm border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-sm leading-relaxed text-zinc-100">
                {message.content}
              </div>
            </div>
          ),
        )}

        {sending && (
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-violet-500/15 text-violet-300">
              <Bot className="h-4 w-4" />
            </span>
            <div className="flex items-center gap-2 rounded-2xl rounded-tl-sm border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-sm text-zinc-400">
              <Loader2 className="h-3.5 w-3.5 animate-spin" /> Typing…
            </div>
          </div>
        )}
      </div>

      {chatError && (
        <div
          className="mt-3 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200"
          role="alert"
        >
          {chatError}
        </div>
      )}

      {messages.length === 0 && !sending && starters.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {starters.map((question) => (
            <button
              key={question}
              type="button"
              onClick={() => void sendMessage(question)}
              className="rounded-full border border-violet-500/30 bg-violet-500/10 px-3 py-1.5 text-xs text-violet-200 transition hover:bg-violet-500/20"
            >
              {question}
            </button>
          ))}
        </div>
      )}

      {leadSent && (
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0" /> Thanks! Your details were sent — the team
          will follow up.
        </div>
      )}

      {!leadSent && !leadOpen && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3">
          <p className="text-xs text-zinc-400">Want a person to follow up with you?</p>
          <button
            type="button"
            onClick={() => setLeadOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/40 bg-violet-500/10 px-3 py-1.5 text-xs font-medium text-violet-200 transition hover:bg-violet-500/20"
          >
            <UserPlus className="h-3.5 w-3.5" /> Share your details
          </button>
        </div>
      )}

      {leadOpen && (
        <form
          onSubmit={submitLead}
          className="mt-4 space-y-4 rounded-xl border border-white/10 bg-white/[0.02] p-4"
          noValidate
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-white">Share your details</h2>
              <p className="mt-0.5 text-xs text-zinc-500">
                Your chat stays attached so the team has context.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setLeadOpen(false);
                setLeadError(null);
                setFieldErrors({});
              }}
              aria-label="Close details form"
              className="rounded-lg border border-white/10 p-2 text-zinc-400 transition hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="lead-name" className="mb-1.5 block text-xs text-zinc-400">
                Name
              </label>
              <input
                id="lead-name"
                ref={nameRef}
                value={leadName}
                onChange={(e) => setLeadName(e.target.value)}
                autoComplete="name"
                maxLength={120}
                disabled={leadPending}
                aria-invalid={fieldErrors.name ? true : undefined}
                className={inputClass}
                placeholder="Your name"
              />
              {fieldErrors.name && <p className="mt-1 text-xs text-red-300">{fieldErrors.name}</p>}
            </div>
            <div>
              <label htmlFor="lead-email" className="mb-1.5 block text-xs text-zinc-400">
                Email
              </label>
              <input
                id="lead-email"
                type="email"
                value={leadEmail}
                onChange={(e) => setLeadEmail(e.target.value)}
                autoComplete="email"
                inputMode="email"
                maxLength={200}
                disabled={leadPending}
                aria-invalid={fieldErrors.email ? true : undefined}
                className={inputClass}
                placeholder="you@example.com"
              />
              {fieldErrors.email && (
                <p className="mt-1 text-xs text-red-300">{fieldErrors.email}</p>
              )}
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="lead-phone" className="mb-1.5 block text-xs text-zinc-400">
                Phone <span className="text-zinc-600">(optional)</span>
              </label>
              <input
                id="lead-phone"
                type="tel"
                value={leadPhone}
                onChange={(e) => setLeadPhone(e.target.value)}
                autoComplete="tel"
                inputMode="tel"
                maxLength={60}
                disabled={leadPending}
                className={inputClass}
                placeholder="+1 555 000 0000"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="lead-message" className="mb-1.5 block text-xs text-zinc-400">
                Anything else? <span className="text-zinc-600">(optional)</span>
              </label>
              <textarea
                id="lead-message"
                rows={3}
                value={leadMessage}
                onChange={(e) => setLeadMessage(e.target.value)}
                maxLength={2000}
                disabled={leadPending}
                className={inputClass}
                placeholder="Tell us what you need"
              />
            </div>
          </div>

          {leadError && (
            <p
              className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200"
              role="alert"
            >
              {leadError}
            </p>
          )}

          <button
            type="submit"
            disabled={leadPending}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50"
          >
            {leadPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            {leadPending ? "Sending…" : "Send details"}
          </button>
        </form>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage(input);
        }}
        className="mt-4 flex items-end gap-2"
      >
        <label htmlFor={`public-agent-input-${projectId}`} className="sr-only">
          Message
        </label>
        <input
          id={`public-agent-input-${projectId}`}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type your message…"
          maxLength={2000}
          autoComplete="off"
          disabled={sending}
          className="min-w-0 flex-1 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-violet-500/60 focus:outline-none disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          className="inline-flex min-h-[42px] shrink-0 items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50"
        >
          {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          <span className="hidden sm:inline">{sending ? "Sending…" : "Send"}</span>
        </button>
        {messages.length > 0 && (
          <button
            type="button"
            onClick={resetChat}
            disabled={sending}
            aria-label="Start a new chat"
            title="Start a new chat"
            className="rounded-xl border border-white/10 p-2.5 text-zinc-400 transition hover:border-violet-500/40 hover:text-white disabled:opacity-50"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        )}
      </form>
      <p className="mt-2 text-xs text-zinc-500">
        Replies are generated by AI and may occasionally be inaccurate. Don&apos;t share payment
        details.
      </p>
    </div>
  );
}
