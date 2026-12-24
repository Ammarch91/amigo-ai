"use client";

import { useCallback, useState } from "react";
import { Bot, FlaskConical } from "lucide-react";
import type { AgentData } from "@/lib/agent-types";
import { AgentBuilder } from "@/components/agent-builder";
import { AgentTestChat } from "@/components/agent-test-chat";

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
}: {
  apiBase: string;
  projectId: number;
  initialAgent: AgentData | null;
  defaultBusinessName?: string;
}) {
  const [tab, setTab] = useState<"builder" | "sandbox">("builder");
  const [agentStatus, setAgentStatus] = useState<string | null>(initialAgent?.status ?? null);
  const [sandboxReload, setSandboxReload] = useState(0);

  const handleAgentChange = useCallback((agent: AgentData | null) => {
    setAgentStatus(agent?.status ?? null);
  }, []);

  return (
    <section aria-label="Agent workspace">
      <div
        role="tablist"
        aria-label="Agent builder and test sandbox"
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
      </div>

      <div
        role="tabpanel"
        id="agent-builder-panel"
        aria-labelledby="agent-builder-tab"
        hidden={tab !== "builder"}
      >
        <AgentBuilder
          apiBase={apiBase}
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
    </section>
  );
}
