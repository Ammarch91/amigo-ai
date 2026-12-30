"use client";

import { useCallback, useState } from "react";
import { Bot, FlaskConical, Webhook } from "lucide-react";
import type { AgentData } from "@/lib/agent-types";
import { AgentBuilder } from "@/components/agent-builder";
import { AgentTestChat } from "@/components/agent-test-chat";
import { IntegrationSettings } from "@/components/integration-settings";
import { GoogleSettings } from "@/components/google-settings";
import { WorkflowSettings } from "@/components/workflow-settings";

function tabClass(active: boolean) {
  return `inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition sm:flex-none ${
    active
      ? "bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white"
      : "text-zinc-400 hover:bg-white/5 hover:text-white"
  }`;
}

export function AgentWorkspace({
  apiBase,
  projectId,
  initialAgent,
  defaultBusinessName = "",
  webhookApiBase,
  workflowApiBase,
  initialTab = "builder",
}: {
  apiBase: string;
  projectId: number;
  initialAgent: AgentData | null;
  defaultBusinessName?: string;
  webhookApiBase?: string;
  workflowApiBase?: string;
  initialTab?: "builder" | "sandbox" | "integrations";
}) {
  const [tab, setTab] = useState<"builder" | "sandbox" | "integrations">(initialTab);
  const [agentStatus, setAgentStatus] = useState<string | null>(initialAgent?.status ?? null);
  const [sandboxReload, setSandboxReload] = useState(0);

  const handleAgentChange = useCallback((agent: AgentData | null) => {
    setAgentStatus(agent?.status ?? null);
  }, []);

  return (
    <section aria-label="Agent workspace">
      <div
        role="tablist"
        aria-label="Agent builder, test sandbox and integrations"
        className="brand-card mb-5 flex gap-1.5 p-1.5"
      >
        <button
          type="button"
          role="tab"
          id="agent-builder-tab"
          aria-selected={tab === "builder"}
          aria-controls="agent-builder-panel"
          onClick={() => setTab("builder")}
          className={tabClass(tab === "builder")}
        >
          <Bot className="h-4 w-4" /> Agent builder
        </button>
        <button
          type="button"
          role="tab"
          id="agent-sandbox-tab"
          aria-selected={tab === "sandbox"}
          aria-controls="agent-sandbox-panel"
          onClick={() => setTab("sandbox")}
          className={tabClass(tab === "sandbox")}
        >
          <FlaskConical className="h-4 w-4" /> Test sandbox
        </button>
        {webhookApiBase ? (
          <button
            type="button"
            role="tab"
            id="agent-integrations-tab"
            aria-selected={tab === "integrations"}
            aria-controls="agent-integrations-panel"
            onClick={() => setTab("integrations")}
            className={tabClass(tab === "integrations")}
          >
            <Webhook className="h-4 w-4" /> Integrations
          </button>
        ) : null}
      </div>

      <div
        role="tabpanel"
        id="agent-builder-panel"
        aria-labelledby="agent-builder-tab"
        hidden={tab !== "builder"}
      >
        <AgentBuilder
          apiBase={apiBase}
          projectId={projectId}
          initialAgent={initialAgent}
          defaultBusinessName={defaultBusinessName}
          statusOverride={agentStatus}
          onSaved={(saved) => {
            setAgentStatus(saved.status);
            setSandboxReload((value) => value + 1);
          }}
        />
      </div>

      <div
        role="tabpanel"
        id="agent-sandbox-panel"
        aria-labelledby="agent-sandbox-tab"
        hidden={tab !== "sandbox"}
      >
        <AgentTestChat
          apiBase={apiBase}
          projectId={projectId}
          onAgentChange={handleAgentChange}
          reloadToken={sandboxReload}
        />
      </div>

      {webhookApiBase ? (
        <div
          role="tabpanel"
          id="agent-integrations-panel"
          aria-labelledby="agent-integrations-tab"
          hidden={tab !== "integrations"}
        >
          <div className="space-y-6">
            <GoogleSettings projectId={projectId} />
            {workflowApiBase ? <WorkflowSettings apiBase={workflowApiBase} /> : null}
            <IntegrationSettings apiBase={webhookApiBase} />
          </div>
        </div>
      ) : null}
    </section>
  );
}
