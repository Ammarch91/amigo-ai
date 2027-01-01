"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  Bot,
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  MessageSquare,
  RefreshCw,
  RotateCcw,
  Send,
  User,
} from "lucide-react";
import type { AgentData } from "@/lib/agent-types";
import { buildFallbackGreeting } from "@/lib/agent-prompt";
import { StatusBadge } from "@/components/ui-blocks";

type ChatTurn = { role: "user" | "assistant"; content: string };

export function AgentTestChat({
  apiBase,
  projectId,
  onAgentChange,
  reloadToken = 0,
}: {
  apiBase: string;
  projectId: number;
  onAgentChange?: (agent: AgentData | null) => void;
  reloadToken?: number;
}) {
  const [agent, setAgent] = useState<AgentData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatTurn[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [markingReady, setMarkingReady] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [origin, setOrigin] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  async function copyShareLink() {
    const url = `${origin || window.location.origin}/a/${projectId}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Chat link copied");
    } catch {
      toast.error("Could not copy the link. Copy it from the address bar instead.");
    }
  }

  const redirectToLogin = useCallback(() => {
    window.location.href = apiBase.startsWith("/api/admin") ? "/admin/login" : "/auth/sign-in";
  }, [apiBase]);

  const loadAgent = useCallback(
    async (mode: "initial" | "refresh") => {
      if (mode === "initial") setLoading(true);
      else setLoading(true);
      setLoadError(null);
      setActionError(null);
      try {
        const res = await fetch(apiBase, { cache: "no-store" });
        if (res.status === 401 || res.status === 403) {
          redirectToLogin();
          return;
        }
        const json = await res.json();
        if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not load the agent.");
        const loaded = (json.data as AgentData | null) ?? null;
        setAgent(loaded);
        setMessages([]);
        setInput("");
        setChatError(null);
        if (mode === "refresh") toast.success("Agent reloaded");
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Could not load the agent. Please try again.";
        setLoadError(message);
      } finally {
        setLoading(false);
      }
    },
    [apiBase, redirectToLogin],
  );

  useEffect(() => {
    void loadAgent("initial");
  }, [loadAgent, reloadToken]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, sending, chatError, agent]);

  async function sendMessage(text: string) {
    const trimmed = text.trim();
    if (!trimmed || sending || !agent) return;
    setChatError(null);
    setActionError(null);
    const history: ChatTurn[] = [...messages, { role: "user", content: trimmed }];
    setMessages(history);
    setInput("");
    setSending(true);
    try {
      const res = await fetch("/api/agent/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, messages: history }),
      });
      if (res.status === 401 || res.status === 403) {
        redirectToLogin();
        return;
      }
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not get a reply.");
      setMessages((prev) => [...prev, { role: "assistant", content: String(json.data.reply) }]);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not get a reply. Please try again.";
      setChatError(message);
      setMessages(history.slice(0, -1));
      setInput(trimmed);
    } finally {
      setSending(false);
    }
  }

  function resetConversation() {
    setMessages([]);
    setInput("");
    setChatError(null);
    setActionError(null);
  }

  async function markReady() {
    if (!agent || markingReady) return;
    setMarkingReady(true);
    setActionError(null);
    try {
      const payload = {
        name: agent.name,
        businessName: agent.businessName,
        industry: agent.industry,
        goal: agent.goal,
        tone: agent.tone,
        language: agent.language,
        greeting: agent.greeting,
        websiteUrl: agent.websiteUrl,
        websiteContent: agent.websiteContent,
        knowledgeBase: agent.knowledgeBase,
        products: agent.products,
        faqs: agent.faqs,
        conversationQuestions: agent.conversationQuestions,
        status: "ready",
      };
      const res = await fetch(apiBase, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.status === 401 || res.status === 403) {
        redirectToLogin();
        return;
      }
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not mark the agent as ready.");
      const saved = json.data as AgentData;
      setAgent(saved);
      onAgentChange?.(saved);
      toast.success("Agent marked as ready");
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not mark the agent as ready. Please try again.";
      setActionError(message);
      toast.error(message);
    } finally {
      setMarkingReady(false);
    }
  }

  const greeting = agent ? agent.greeting.trim() || buildFallbackGreeting(agent) : "";
  const starters = agent
    ? agent.conversationQuestions.map((q) => q.trim()).filter(Boolean).slice(0, 6)
    : [];

  return (
    <section className="brand-card p-5 sm:p-6" aria-labelledby="agent-test-heading">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300">
            <MessageSquare className="h-5 w-5" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="agent-test-heading" className="text-lg font-semibold text-white">
                Test sandbox
              </h2>
              {agent && <StatusBadge status={agent.status} />}
            </div>
            <p className="mt-1 max-w-2xl text-sm text-zinc-400">
              Chat with your agent using the last saved version. Nothing here is sent to customers or
              stored.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadAgent("refresh")}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs text-white transition hover:bg-white/5 disabled:opacity-50"
          >
            {loading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            {loading ? "Refreshing…" : "Refresh agent"}
          </button>
          <button
            type="button"
            onClick={resetConversation}
            disabled={!agent || (messages.length === 0 && !chatError)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs text-white transition hover:bg-white/5 disabled:opacity-50"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset chat
          </button>
        </div>
      </div>

      {loading ? (
        <div className="mt-5 flex min-h-48 items-center justify-center gap-2 rounded-xl border border-white/10 bg-black/20 p-6 text-sm text-zinc-400">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading your agent…
        </div>
      ) : loadError ? (
        <div className="mt-5 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200" role="alert">
          <p>{loadError}</p>
          <button
            type="button"
            onClick={() => void loadAgent("refresh")}
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-red-400/40 px-3 py-1.5 text-xs text-white transition hover:bg-red-500/20"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Try again
          </button>
        </div>
      ) : !agent ? (
        <div className="mt-5 rounded-xl border border-dashed border-white/15 p-6 text-center">
          <p className="text-sm text-zinc-300">Save your agent first to test it.</p>
          <p className="mt-1 text-xs text-zinc-500">
            Fill in the builder above, press “Save agent”, then refresh this panel.
          </p>
          <button
            type="button"
            onClick={() => void loadAgent("refresh")}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs text-white transition hover:bg-white/5"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh agent
          </button>
        </div>
      ) : (
        <>
          {agent.status === "ready" && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/[0.06] px-4 py-3">
              <div className="min-w-0">
                <p className="text-xs font-medium text-emerald-200">Public chat is live</p>
                <a
                  href={`/a/${projectId}`}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-0.5 block truncate text-xs text-zinc-300 underline-offset-2 hover:text-white hover:underline"
                >
                  {origin ? `${origin}/a/${projectId}` : `/a/${projectId}`}
                </a>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void copyShareLink()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs text-white transition hover:bg-white/5"
                >
                  <Copy className="h-3.5 w-3.5" /> Copy link
                </button>
                <a
                  href={`/a/${projectId}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs text-white transition hover:bg-white/5"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> Open
                </a>
              </div>
            </div>
          )}

          {agent.status !== "ready" && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3">
              <p className="text-xs text-zinc-400">
                Happy with the replies? Mark the agent ready to publish its public chat link.</p>
              <button
                type="button"
                onClick={() => void markReady()}
                disabled={markingReady}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-200 transition hover:bg-emerald-500/25 disabled:opacity-50"
              >
                {markingReady ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                )}
                {markingReady ? "Marking ready…" : "Mark as ready"}
              </button>
            </div>
          )}

          {actionError && (
            <p className="mt-3 text-xs text-red-300" role="alert">
              {actionError}
            </p>
          )}

          <div
            ref={scrollRef}
            role="log"
            aria-live="polite"
            aria-label="Test conversation"
            className="mt-4 max-h-[420px] space-y-3 overflow-y-auto rounded-xl border border-white/10 bg-black/20 p-4"
          >
            <div className="flex items-start gap-2.5">
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-300">
                <Bot className="h-4 w-4" />
              </span>
              <div className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-tl-sm border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-sm leading-relaxed text-zinc-100">
                {greeting}
              </div>
            </div>

            {messages.map((message, index) =>
              message.role === "user" ? (
                <div key={index} className="flex items-start justify-end gap-2.5">
                  <div className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-tr-sm bg-gradient-to-r from-emerald-700 to-teal-700 px-3.5 py-2.5 text-sm leading-relaxed text-white">
                    {message.content}
                  </div>
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/[0.06] text-zinc-300">
                    <User className="h-4 w-4" />
                  </span>
                </div>
              ) : (
                <div key={index} className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-300">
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
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-300">
                  <Bot className="h-4 w-4" />
                </span>
                <div className="flex items-center gap-2 rounded-2xl rounded-tl-sm border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-sm text-zinc-400">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Thinking…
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
            <div className="mt-4">
              <p className="text-xs text-zinc-500">Try one of your conversation starters:</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {starters.map((question) => (
                  <button
                    key={question}
                    type="button"
                    onClick={() => void sendMessage(question)}
                    disabled={sending}
                    className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-200 transition hover:bg-emerald-500/20 disabled:opacity-50"
                  >
                    {question}
                  </button>
                ))}
              </div>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage(input);
            }}
            className="mt-4 flex items-end gap-2"
          >
            <label htmlFor={`agent-chat-input-${projectId}`} className="sr-only">
              Message to test agent
            </label>
            <input
              id={`agent-chat-input-${projectId}`}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask your agent something…"
              maxLength={4000}
              autoComplete="off"
              disabled={sending}
              className="min-w-0 flex-1 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="inline-flex min-h-[42px] shrink-0 items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-700 to-teal-700 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50"
            >
              {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              <span className="hidden sm:inline">{sending ? "Sending…" : "Send"}</span>
            </button>
          </form>
          <p className="mt-2 text-xs text-zinc-500">
            Test messages stay in this window only. Save changes above, then refresh the agent to test
            the latest version.
          </p>
        </>
      )}
    </section>
  );
}
