"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Bot,
  BookOpen,
  Globe,
  HelpCircle,
  ListChecks,
  Loader2,
  Package,
  Plus,
  Save,
  ScanLine,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  AGENT_LANGUAGES,
  AGENT_STATUSES,
  AGENT_TONES,
  emptyAgentData,
  type AgentData,
  type AgentFaq,
  type AgentInput,
  type AgentProduct,
} from "@/lib/agent-types";
import { AGENT_TEMPLATES, type AgentTemplate } from "@/lib/agent-templates";
import { formatDateTime } from "@/lib/format";
import { StatusBadge } from "@/components/ui-blocks";
import { useConfirm } from "@/components/ui/confirm-dialog";

const inputClass =
  "w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none";

function agentInputFrom(agent: AgentData | null, defaultBusinessName = ""): AgentInput {
  if (!agent) return { ...emptyAgentData(), businessName: defaultBusinessName };
  return {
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
    status: agent.status,
  };
}

export function AgentBuilder({
  apiBase,
  projectId,
  initialAgent,
  defaultBusinessName = "",
  statusOverride,
  onSaved,
}: {
  apiBase: string;
  projectId?: number;
  initialAgent: AgentData | null;
  defaultBusinessName?: string;
  statusOverride?: string | null;
  onSaved?: (agent: AgentData) => void;
}) {
  const router = useRouter();
  const confirm = useConfirm();
  const [form, setForm] = useState<AgentInput>(() => agentInputFrom(initialAgent, defaultBusinessName));
  const [agentId, setAgentId] = useState<number | null>(initialAgent?.id ?? null);
  const [savedAt, setSavedAt] = useState<string | null>(initialAgent?.updatedAt ?? null);
  const [dirty, setDirty] = useState(false);
  const [pending, setPending] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scanMessage, setScanMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!statusOverride) return;
    setForm((prev) =>
      prev.status === statusOverride ? prev : { ...prev, status: statusOverride },
    );
  }, [statusOverride]);

  function update<K extends keyof AgentInput>(key: K, value: AgentInput[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
  }

  function updateProduct(index: number, field: keyof AgentProduct, value: string) {
    setForm((prev) => ({
      ...prev,
      products: prev.products.map((product, i) =>
        i === index ? { ...product, [field]: value } : product,
      ),
    }));
    setDirty(true);
  }

  function updateFaq(index: number, field: keyof AgentFaq, value: string) {
    setForm((prev) => ({
      ...prev,
      faqs: prev.faqs.map((faq, i) => (i === index ? { ...faq, [field]: value } : faq)),
    }));
    setDirty(true);
  }

  function updateQuestion(index: number, value: string) {
    setForm((prev) => ({
      ...prev,
      conversationQuestions: prev.conversationQuestions.map((question, i) =>
        i === index ? value : question,
      ),
    }));
    setDirty(true);
  }

  async function applyTemplate(template: AgentTemplate) {
    const hasContent =
      form.name.trim().length > 0 ||
      form.goal.trim().length > 0 ||
      form.greeting.trim().length > 0 ||
      form.knowledgeBase.trim().length > 0 ||
      form.websiteContent.trim().length > 0 ||
      form.products.length > 0 ||
      form.faqs.length > 0 ||
      form.conversationQuestions.length > 0;
    if (hasContent) {
      const confirmed = await confirm({
        title: "Replace current agent fields?",
        description:
          "Loading this template will replace the name, goal, tone, greeting, products and FAQs you have already entered.",
        confirmLabel: "Load template",
        cancelLabel: "Keep current fields",
        tone: "danger",
      });
      if (!confirmed) return;
    }
    setForm((prev) => ({
      ...prev,
      name: template.config.name ?? prev.name,
      goal: template.config.goal ?? prev.goal,
      tone: template.config.tone ?? prev.tone,
      greeting: template.config.greeting ?? prev.greeting,
      products: template.config.products ?? prev.products,
      faqs: template.config.faqs ?? [],
      conversationQuestions: template.config.conversationQuestions ?? [],
    }));
    setDirty(true);
    toast.success(`${template.name} template loaded`);
  }

  async function scanWebsite() {
    if (!form.websiteUrl.trim()) {
      toast.error("Enter your website URL first.");
      return;
    }
    setScanning(true);
    setError(null);
    setScanMessage(null);
    try {
      const res = await fetch("/api/agent/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: form.websiteUrl }),
      });
      const json = await res.json();
      if (res.status === 401) {
        window.location.href = apiBase.startsWith("/api/admin") ? "/admin/login" : "/auth/sign-in";
        return;
      }
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not scan that website.");
      setForm((prev) => ({
        ...prev,
        websiteUrl: json.data.url,
        websiteContent: json.data.text,
      }));
      setDirty(true);
      setScanMessage(
        json.data.title
          ? `Scanned “${json.data.title}”. Review and edit the extracted content below.`
          : `Scanned ${json.data.url}. Review and edit the extracted content below.`,
      );
      toast.success("Website scanned");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not scan that website.";
      setError(message);
      toast.error(message);
    } finally {
      setScanning(false);
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    try {
      const payload: AgentInput = {
        ...form,
        name: form.name.trim(),
        businessName: form.businessName.trim(),
        industry: form.industry.trim(),
        goal: form.goal.trim(),
        greeting: form.greeting.trim(),
        websiteUrl: form.websiteUrl.trim(),
        websiteContent: form.websiteContent.trim(),
        knowledgeBase: form.knowledgeBase.trim(),
        products: form.products
          .map((product) => ({
            name: product.name.trim(),
            description: product.description.trim(),
            price: product.price.trim(),
          }))
          .filter((product) => product.name || product.description || product.price),
        faqs: form.faqs
          .map((faq) => ({ question: faq.question.trim(), answer: faq.answer.trim() }))
          .filter((faq) => faq.question || faq.answer),
        conversationQuestions: form.conversationQuestions.map((q) => q.trim()).filter(Boolean),
      };
      const res = await fetch(apiBase, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.status === 401 || res.status === 403) {
        window.location.href = apiBase.startsWith("/api/admin") ? "/admin/login" : "/auth/sign-in";
        return;
      }
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not save the agent.");
      const saved = json.data as AgentData;
      setForm(agentInputFrom(saved));
      setAgentId(saved.id);
      setSavedAt(saved.updatedAt);
      setDirty(false);
      toast.success("Agent saved");
      onSaved?.(saved);
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not save the agent.";
      setError(message);
      toast.error(message);
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={save} className="space-y-6">
      <div className="brand-card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300">
              <Bot className="h-5 w-5" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-semibold text-white">AI agent builder</h2>
                <StatusBadge status={form.status} />
              </div>
              <p className="mt-1 max-w-2xl text-sm text-zinc-400">
                Define how your AI assistant talks, what it knows and how it guides customers.
              </p>
              <p className="mt-2 text-xs text-zinc-500">
                {agentId && savedAt ? `Last saved ${formatDateTime(savedAt)}` : "Not saved yet"}
                {dirty ? " · Unsaved changes" : ""}
              </p>
            </div>
          </div>
          <button
            type="submit"
            disabled={pending || scanning}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-700 to-teal-700 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50"
          >
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save agent
          </button>
        </div>
        {error && <p className="mt-4 rounded-xl border border-red-500/25 bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</p>}
      </div>

      <div className="brand-card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-emerald-300" />
            <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">Start from a template</h3>
          </div>
          {projectId && !apiBase.startsWith("/api/admin") ? (
            <Link
              href={`/dashboard/templates?project=${projectId}`}
              className="text-xs text-emerald-300 transition hover:text-emerald-200"
            >
              Browse all templates →
            </Link>
          ) : null}
        </div>
        <p className="mt-1.5 text-sm text-zinc-500">Load a proven starting point, then tailor it to your business.</p>
        <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {AGENT_TEMPLATES.map((template) => (
            <button
              key={template.id}
              type="button"
              onClick={() => void applyTemplate(template)}
              className="rounded-xl border border-white/10 bg-white/[0.02] p-3.5 text-left transition hover:border-emerald-500/40 hover:bg-white/[0.04]"
            >
              <p className="text-sm font-medium text-white">{template.name}</p>
              <p className="mt-1 text-xs leading-relaxed text-zinc-500">{template.description}</p>
            </button>
          ))}
        </div>
      </div>

      <div className="brand-card space-y-4 p-5 sm:p-6">
        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">Basics</h3>
          <p className="mt-1 text-sm text-zinc-500">The identity and objective of your assistant.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="agent-name" className="mb-1.5 block text-sm text-zinc-300">Agent name</label>
            <input
              id="agent-name"
              value={form.name}
              onChange={(e) => update("name", e.target.value)}
              placeholder="e.g. Support assistant"
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="agent-business" className="mb-1.5 block text-sm text-zinc-300">Business name</label>
            <input
              id="agent-business"
              value={form.businessName}
              onChange={(e) => update("businessName", e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="agent-industry" className="mb-1.5 block text-sm text-zinc-300">Industry</label>
            <input
              id="agent-industry"
              value={form.industry}
              onChange={(e) => update("industry", e.target.value)}
              placeholder="e.g. Home services, SaaS, Retail"
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="agent-status" className="mb-1.5 block text-sm text-zinc-300">Status</label>
            <select
              id="agent-status"
              value={form.status}
              onChange={(e) => update("status", e.target.value)}
              className={inputClass}
            >
              {AGENT_STATUSES.map((status) => (
                <option key={status.value} value={status.value}>{status.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="agent-tone" className="mb-1.5 block text-sm text-zinc-300">Tone</label>
            <select
              id="agent-tone"
              value={form.tone}
              onChange={(e) => update("tone", e.target.value)}
              className={inputClass}
            >
              {AGENT_TONES.map((tone) => (
                <option key={tone.value} value={tone.value}>{tone.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="agent-language" className="mb-1.5 block text-sm text-zinc-300">Language</label>
            <select
              id="agent-language"
              value={form.language}
              onChange={(e) => update("language", e.target.value)}
              className={inputClass}
            >
              {AGENT_LANGUAGES.map((language) => (
                <option key={language} value={language}>{language}</option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="agent-goal" className="mb-1.5 block text-sm text-zinc-300">Primary goal</label>
            <textarea
              id="agent-goal"
              rows={3}
              value={form.goal}
              onChange={(e) => update("goal", e.target.value)}
              placeholder="What should this agent accomplish in every conversation?"
              className={inputClass}
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="agent-greeting" className="mb-1.5 block text-sm text-zinc-300">Opening message</label>
            <textarea
              id="agent-greeting"
              rows={2}
              value={form.greeting}
              onChange={(e) => update("greeting", e.target.value)}
              placeholder="The first message customers see when they open the chat."
              className={inputClass}
            />
          </div>
        </div>
      </div>

      <div className="brand-card space-y-4 p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300">
            <BookOpen className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">Website & knowledge</h3>
            <p className="mt-1 text-sm text-zinc-500">Give the agent accurate context about your business.</p>
          </div>
        </div>

        <div>
          <label htmlFor="agent-website" className="mb-1.5 block text-sm text-zinc-300">Website URL</label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Globe className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                id="agent-website"
                value={form.websiteUrl}
                onChange={(e) => update("websiteUrl", e.target.value)}
                placeholder="https://yourbusiness.com"
                className={`${inputClass} pl-10`}
              />
            </div>
            <button
              type="button"
              onClick={scanWebsite}
              disabled={scanning}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-sm font-medium text-emerald-200 transition hover:bg-emerald-500/20 disabled:opacity-50"
            >
              {scanning ? <Loader2 className="h-4 w-4 animate-spin" /> : <ScanLine className="h-4 w-4" />}
              {scanning ? "Scanning..." : "Scan website"}
            </button>
          </div>
          {scanMessage && <p className="mt-2 text-xs text-emerald-300">{scanMessage}</p>}
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between gap-3">
            <label htmlFor="agent-website-content" className="text-sm text-zinc-300">Scanned website content</label>
            <span className="text-xs text-zinc-600">{form.websiteContent.length.toLocaleString()} chars</span>
          </div>
          <textarea
            id="agent-website-content"
            rows={5}
            value={form.websiteContent}
            onChange={(e) => update("websiteContent", e.target.value)}
            placeholder="Scan your website above, or paste key page content here."
            className={inputClass}
          />
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between gap-3">
            <label htmlFor="agent-knowledge" className="text-sm text-zinc-300">Knowledge base notes</label>
            <span className="text-xs text-zinc-600">{form.knowledgeBase.length.toLocaleString()} chars</span>
          </div>
          <textarea
            id="agent-knowledge"
            rows={5}
            value={form.knowledgeBase}
            onChange={(e) => update("knowledgeBase", e.target.value)}
            placeholder="Paste policies, service details, pricing rules or anything else the agent should know."
            className={inputClass}
          />
        </div>
      </div>

      <div className="brand-card space-y-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300">
              <Package className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">Products & services</h3>
              <p className="mt-1 text-sm text-zinc-500">What can the agent recommend or talk about?</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setForm((prev) => ({
                ...prev,
                products: [...prev.products, { name: "", description: "", price: "" }],
              }));
              setDirty(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs text-white transition hover:bg-white/5"
          >
            <Plus className="h-3.5 w-3.5" /> Add product
          </button>
        </div>

        {form.products.length === 0 ? (
          <p className="rounded-xl border border-dashed border-white/10 px-4 py-5 text-center text-sm text-zinc-500">
            No products or services added yet.
          </p>
        ) : (
          <div className="space-y-3">
            {form.products.map((product, index) => (
              <div key={index} className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
                <div className="grid gap-3 sm:grid-cols-[1fr_140px_auto]">
                  <div>
                    <label htmlFor={`product-name-${index}`} className="mb-1.5 block text-xs text-zinc-400">Name</label>
                    <input
                      id={`product-name-${index}`}
                      value={product.name}
                      onChange={(e) => updateProduct(index, "name", e.target.value)}
                      placeholder="e.g. Starter package"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor={`product-price-${index}`} className="mb-1.5 block text-xs text-zinc-400">Price</label>
                    <input
                      id={`product-price-${index}`}
                      value={product.price}
                      onChange={(e) => updateProduct(index, "price", e.target.value)}
                      placeholder="e.g. $99"
                      className={inputClass}
                    />
                  </div>
                  <div className="flex items-end">
                    <button
                      type="button"
                      onClick={() => {
                        setForm((prev) => ({
                          ...prev,
                          products: prev.products.filter((_, i) => i !== index),
                        }));
                        setDirty(true);
                      }}
                      aria-label="Remove product"
                      className="rounded-xl border border-white/10 p-2.5 text-zinc-400 transition hover:border-red-500/40 hover:text-red-300"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <div className="mt-3">
                  <label htmlFor={`product-desc-${index}`} className="mb-1.5 block text-xs text-zinc-400">Description</label>
                  <input
                    id={`product-desc-${index}`}
                    value={product.description}
                    onChange={(e) => updateProduct(index, "description", e.target.value)}
                    placeholder="Short description or key benefits"
                    className={inputClass}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="brand-card space-y-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300">
              <HelpCircle className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">FAQs</h3>
              <p className="mt-1 text-sm text-zinc-500">Precise answers to the questions customers ask most.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setForm((prev) => ({
                ...prev,
                faqs: [...prev.faqs, { question: "", answer: "" }],
              }));
              setDirty(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs text-white transition hover:bg-white/5"
          >
            <Plus className="h-3.5 w-3.5" /> Add FAQ
          </button>
        </div>

        {form.faqs.length === 0 ? (
          <p className="rounded-xl border border-dashed border-white/10 px-4 py-5 text-center text-sm text-zinc-500">
            No FAQs added yet.
          </p>
        ) : (
          <div className="space-y-3">
            {form.faqs.map((faq, index) => (
              <div key={index} className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
                <div className="flex items-start gap-3">
                  <div className="flex-1 space-y-3">
                    <div>
                      <label htmlFor={`faq-question-${index}`} className="mb-1.5 block text-xs text-zinc-400">Question</label>
                      <input
                        id={`faq-question-${index}`}
                        value={faq.question}
                        onChange={(e) => updateFaq(index, "question", e.target.value)}
                        placeholder="e.g. Do you offer refunds?"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor={`faq-answer-${index}`} className="mb-1.5 block text-xs text-zinc-400">Answer</label>
                      <textarea
                        id={`faq-answer-${index}`}
                        rows={2}
                        value={faq.answer}
                        onChange={(e) => updateFaq(index, "answer", e.target.value)}
                        placeholder="The answer the agent should give"
                        className={inputClass}
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setForm((prev) => ({
                        ...prev,
                        faqs: prev.faqs.filter((_, i) => i !== index),
                      }));
                      setDirty(true);
                    }}
                    aria-label="Remove FAQ"
                    className="mt-6 rounded-xl border border-white/10 p-2.5 text-zinc-400 transition hover:border-red-500/40 hover:text-red-300"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="brand-card space-y-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300">
              <ListChecks className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-400">Conversation flow</h3>
              <p className="mt-1 text-sm text-zinc-500">The questions the agent should work through in order.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setForm((prev) => ({
                ...prev,
                conversationQuestions: [...prev.conversationQuestions, ""],
              }));
              setDirty(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs text-white transition hover:bg-white/5"
          >
            <Plus className="h-3.5 w-3.5" /> Add question
          </button>
        </div>

        {form.conversationQuestions.length === 0 ? (
          <p className="rounded-xl border border-dashed border-white/10 px-4 py-5 text-center text-sm text-zinc-500">
            No conversation questions added yet.
          </p>
        ) : (
          <div className="space-y-2.5">
            {form.conversationQuestions.map((question, index) => (
              <div key={index} className="flex items-center gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/[0.04] text-xs font-medium text-zinc-400">
                  {index + 1}
                </span>
                <input
                  aria-label={`Conversation question ${index + 1}`}
                  value={question}
                  onChange={(e) => updateQuestion(index, e.target.value)}
                  placeholder="e.g. What can I help you with today?"
                  className={inputClass}
                />
                <button
                  type="button"
                  onClick={() => {
                    setForm((prev) => ({
                      ...prev,
                      conversationQuestions: prev.conversationQuestions.filter((_, i) => i !== index),
                    }));
                    setDirty(true);
                  }}
                  aria-label="Remove question"
                  className="rounded-xl border border-white/10 p-2.5 text-zinc-400 transition hover:border-red-500/40 hover:text-red-300"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-zinc-500">
          {dirty ? "You have unsaved changes." : agentId ? "All changes are saved." : "Save your agent to connect it to this project."}
        </p>
        <button
          type="submit"
          disabled={pending || scanning}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-700 to-teal-700 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50"
        >
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save agent
        </button>
      </div>
    </form>
  );
}
