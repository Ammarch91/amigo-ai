"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Briefcase,
  Building2,
  CalendarClock,
  ChevronDown,
  Cloud,
  GraduationCap,
  LifeBuoy,
  Loader2,
  Search,
  ShoppingBag,
  Sparkles,
  Stethoscope,
  TrendingUp,
  UtensilsCrossed,
  X,
  type LucideIcon,
} from "lucide-react";
import type { AgentTemplate } from "@/lib/agent-templates";

type ProjectOption = {
  id: number;
  title: string;
  hasAgent: boolean;
  agentName: string;
  agentStatus: string;
};

export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  Support: LifeBuoy,
  Sales: TrendingUp,
  Booking: CalendarClock,
  "E-commerce": ShoppingBag,
  Agency: Briefcase,
  "Real estate": Building2,
  SaaS: Cloud,
  Hospitality: UtensilsCrossed,
  Healthcare: Stethoscope,
  Education: GraduationCap,
};

const inputClass =
  "w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-violet-500/60 focus:outline-none";

export function TemplateMarketplace({
  templates,
  projects,
  initialProjectId = null,
}: {
  templates: AgentTemplate[];
  projects: ProjectOption[];
  initialProjectId?: number | null;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [pickerFor, setPickerFor] = useState<AgentTemplate | null>(null);
  const [targetProject, setTargetProject] = useState<number | null>(
    initialProjectId && projects.some((project) => project.id === initialProjectId)
      ? initialProjectId
      : null,
  );
  const [applying, setApplying] = useState(false);

  const categories = useMemo(() => {
    const seen = new Set<string>();
    for (const template of templates) seen.add(template.category);
    return ["All", ...Array.from(seen)];
  }, [templates]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return templates.filter((template) => {
      if (category !== "All" && template.category !== category) return false;
      if (!needle) return true;
      return (
        template.name.toLowerCase().includes(needle) ||
        template.description.toLowerCase().includes(needle) ||
        template.tags.some((tag) => tag.includes(needle)) ||
        template.category.toLowerCase().includes(needle) ||
        (template.keywords ?? []).some((word) => word.toLowerCase().includes(needle))
      );
    });
  }, [templates, category, query]);

  function openPicker(template: AgentTemplate) {
    if (projects.length === 0) {
      toast.error("You need a project before applying a template.");
      return;
    }
    setPickerFor(template);
    if (targetProject && !projects.some((project) => project.id === targetProject)) {
      setTargetProject(null);
    }
  }

  async function applyTemplate() {
    if (!pickerFor || !targetProject || applying) return;
    setApplying(true);
    try {
      const res = await fetch("/api/account/templates/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ templateId: pickerFor.id, projectId: targetProject }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not apply the template.");
      toast.success(`${pickerFor.name} applied — tailor it in the builder`);
      setPickerFor(null);
      router.push(`/dashboard/projects/${targetProject}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not apply the template.");
    } finally {
      setApplying(false);
    }
  }

  const selectedProject = projects.find((project) => project.id === targetProject);

  return (
    <div>
      <div className="brand-card mb-6 p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <label htmlFor="template-search" className="sr-only">
              Search templates
            </label>
            <input
              id="template-search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search templates, industries or use cases…"
              className={`${inputClass} pl-10`}
            />
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1 sm:pb-0">
            {categories.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setCategory(item)}
                aria-pressed={category === item}
                className={`min-h-[38px] shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                  category === item
                    ? "border-violet-500/60 bg-violet-500/15 text-violet-100"
                    : "border-white/10 text-zinc-400 hover:border-violet-500/30 hover:text-white"
                }`}
              >
                {item}
              </button>
            ))}
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="brand-card p-8 text-center text-sm text-zinc-400">
          No templates match that search. Try a different keyword or category.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((template) => {
            const Icon = CATEGORY_ICONS[template.category] ?? Sparkles;
            const expanded = expandedId === template.id;
            return (
              <article key={template.id} className="brand-card flex flex-col p-5">
                <div className="flex items-start justify-between gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="rounded-full bg-white/[0.06] px-2.5 py-1 text-[11px] text-zinc-400">
                    {template.category}
                  </span>
                </div>

                <h2 className="mt-4 text-base font-semibold text-white">{template.name}</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">{template.description}</p>

                <ul className="mt-4 space-y-1.5">
                  {template.highlights.map((item) => (
                    <li key={item} className="flex items-start gap-2 text-xs text-zinc-400">
                      <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-violet-400" />
                      {item}
                    </li>
                  ))}
                </ul>

                {expanded ? (
                  <div className="mt-4 space-y-3 rounded-xl border border-white/10 bg-black/20 p-4 text-xs text-zinc-400">
                    <div>
                      <p className="text-[11px] uppercase tracking-wider text-zinc-500">Goal</p>
                      <p className="mt-1 leading-relaxed text-zinc-300">{template.config.goal}</p>
                    </div>
                    <div>
                      <p className="text-[11px] uppercase tracking-wider text-zinc-500">Greeting</p>
                      <p className="mt-1 leading-relaxed text-zinc-300">
                        {template.config.greeting}
                      </p>
                    </div>
                    {template.config.conversationQuestions?.length ? (
                      <div>
                        <p className="text-[11px] uppercase tracking-wider text-zinc-500">
                          Opening questions
                        </p>
                        <ul className="mt-1 space-y-1">
                          {template.config.conversationQuestions.map((question) => (
                            <li key={question} className="text-zinc-300">
                              • {question}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                    {template.config.faqs?.length ? (
                      <div>
                        <p className="text-[11px] uppercase tracking-wider text-zinc-500">FAQs</p>
                        <ul className="mt-1 space-y-1.5">
                          {template.config.faqs.map((faq) => (
                            <li key={faq.question}>
                              <span className="text-zinc-300">{faq.question}</span>
                              <span className="block text-zinc-500">{faq.answer}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                  </div>
                ) : null}

                <div className="mt-5 flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => openPicker(template)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-3.5 py-2 text-sm font-medium text-white transition hover:opacity-90"
                  >
                    <Sparkles className="h-4 w-4" /> Use template
                  </button>
                  <button
                    type="button"
                    onClick={() => setExpandedId(expanded ? null : template.id)}
                    aria-expanded={expanded}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 px-3.5 py-2 text-sm text-zinc-300 transition hover:bg-white/5"
                  >
                    {expanded ? "Hide" : "Preview"}
                    <ChevronDown
                      className={`h-4 w-4 transition ${expanded ? "rotate-180" : ""}`}
                    />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {pickerFor ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Apply ${pickerFor.name} template`}
          onClick={(event) => {
            if (event.target === event.currentTarget && !applying) setPickerFor(null);
          }}
        >
          <div className="brand-card max-h-[85vh] w-full max-w-lg overflow-y-auto p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-white">Apply “{pickerFor.name}”</h2>
                <p className="mt-1 text-xs text-zinc-500">
                  Choose which project should use this template.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPickerFor(null)}
                disabled={applying}
                aria-label="Close"
                className="rounded-lg border border-white/10 p-2 text-zinc-400 transition hover:text-white disabled:opacity-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-2">
              {projects.map((project) => (
                <label
                  key={project.id}
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm transition ${
                    targetProject === project.id
                      ? "border-violet-500/60 bg-violet-500/10"
                      : "border-white/10 hover:border-violet-500/30"
                  }`}
                >
                  <input
                    type="radio"
                    name="template-project"
                    checked={targetProject === project.id}
                    onChange={() => setTargetProject(project.id)}
                    className="mt-1 accent-violet-500"
                  />
                  <span className="min-w-0">
                    <span className="block font-medium text-white">{project.title}</span>
                    <span className="mt-0.5 block text-xs text-zinc-500">
                      {project.hasAgent
                        ? `Replaces the current agent configuration (${project.agentName || "unnamed"}, ${project.agentStatus})`
                        : "No assistant yet — one will be created"}
                    </span>
                  </span>
                </label>
              ))}
            </div>

            {selectedProject?.hasAgent ? (
              <p className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                Applying replaces the assistant&apos;s goal, greeting, FAQs and knowledge base.
                Your business name and website content are kept.
              </p>
            ) : null}

            <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPickerFor(null)}
                disabled={applying}
                className="rounded-xl border border-white/15 px-4 py-2 text-sm text-white transition hover:bg-white/5 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void applyTemplate()}
                disabled={!targetProject || applying}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-50"
              >
                {applying ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                Apply template
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
