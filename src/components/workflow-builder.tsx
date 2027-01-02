"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { useConfirm } from "@/components/ui/confirm-dialog";
import {
  AlertTriangle,
  ArrowLeft,
  BrainCircuit,
  CheckCircle2,
  GitBranch,
  Globe,
  Loader2,
  Mail,
  Maximize2,
  Play,
  Plus,
  Rocket,
  Save,
  Trash2,
  X,
  XCircle,
  Zap,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  CONDITION_OPERATORS,
  createWorkflowNode,
  defaultNodeLabel,
  nodeConfigSummary,
  workflowTriggerLabel,
} from "@/lib/workflow-graph";
import {
  WORKFLOW_NODE_LABELS,
  WORKFLOW_SOURCE_OPTIONS,
  WORKFLOW_TRIGGER_EVENTS,
  type WorkflowGraph,
  type WorkflowNode,
  type WorkflowNodeType,
} from "@/lib/workflow-types";

export type WorkflowRunRecord = {
  id: number;
  event: string;
  status: string;
  detail: string;
  createdAt: string;
};

export type WorkflowRecord = {
  id: number;
  name: string;
  triggerEvent: string;
  triggerLabel: string;
  conditions: { source?: string };
  actionType: string;
  actionLabel: string;
  actionSummary: string;
  isActive: boolean;
  runCount: number;
  lastRunAt: string | null;
  lastRunStatus: string | null;
  createdAt: string;
  updatedAt: string;
  draftGraph: WorkflowGraph;
  publishedGraph: WorkflowGraph | null;
  publishedAt: string | null;
  status: "draft" | "published";
  hasUnpublishedChanges: boolean;
  nodeCount: number;
  runs?: WorkflowRunRecord[];
};

const NODE_WIDTH = 220;
const NODE_HEIGHT = 84;
const CANVAS_WIDTH = 1480;
const CANVAS_HEIGHT = 820;

const nodeIcons: Record<WorkflowNodeType, React.ComponentType<{ className?: string }>> = {
  trigger: Zap,
  llm: BrainCircuit,
  condition: GitBranch,
  webhook: Globe,
  email: Mail,
};

const palette: {
  category: string;
  items: { type: WorkflowNodeType; label: string; description: string; event?: string }[];
}[] = [
  {
    category: "Triggers",
    items: [
      { type: "trigger", label: "New lead captured", description: "Lead from chat or form", event: "lead.created" },
      { type: "trigger", label: "New booking created", description: "Calendar booking", event: "booking.created" },
    ],
  },
  {
    category: "Processors",
    items: [
      { type: "llm", label: "LLM Processor", description: "Generate with AI" },
      { type: "condition", label: "Condition Router", description: "Branch on a value" },
    ],
  },
  {
    category: "Actions",
    items: [
      { type: "webhook", label: "HTTP Request", description: "POST to a webhook" },
      { type: "email", label: "Email Alert", description: "Send alert email" },
    ],
  },
];

const inputClass =
  "w-full rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-white outline-none transition placeholder:text-zinc-600 focus:border-orange-500";

function sourcePoint(node: WorkflowNode, handle: string) {
  const y =
    node.type === "condition"
      ? handle === "false"
        ? node.y + NODE_HEIGHT * 0.68
        : node.y + NODE_HEIGHT * 0.32
      : node.y + NODE_HEIGHT / 2;
  return { x: node.x + NODE_WIDTH, y };
}

function targetPoint(node: WorkflowNode) {
  return { x: node.x, y: node.y + NODE_HEIGHT / 2 };
}

function edgePath(from: WorkflowNode, handle: string, to: WorkflowNode) {
  const start = sourcePoint(from, handle);
  const end = targetPoint(to);
  const curve = Math.max(60, Math.abs(end.x - start.x) / 2);
  return `M ${start.x} ${start.y} C ${start.x + curve} ${start.y}, ${end.x - curve} ${end.y}, ${end.x} ${end.y}`;
}

function nextId(prefix: string, existing: string[]) {
  let index = 1;
  while (existing.includes(`${prefix}-${index}`)) index += 1;
  return `${prefix}-${index}`;
}

function reachable(graph: WorkflowGraph, from: string, to: string) {
  const stack = [from];
  const seen = new Set<string>();
  while (stack.length > 0) {
    const current = stack.pop()!;
    if (current === to) return true;
    if (seen.has(current)) continue;
    seen.add(current);
    for (const edge of graph.edges) {
      if (edge.from === current) stack.push(edge.to);
    }
  }
  return false;
}

export function WorkflowBuilder({
  apiBase,
  workflow,
  maxNodes = null,
  llmEnabled = false,
  onClose,
  onUpdated,
}: {
  apiBase: string;
  workflow: WorkflowRecord;
  maxNodes?: number | null;
  llmEnabled?: boolean;
  onClose: () => void;
  onUpdated?: (workflow?: WorkflowRecord) => void | Promise<void>;
}) {
  const confirm = useConfirm();
  const [current, setCurrent] = useState(workflow);
  const [name, setName] = useState(workflow.name);
  const [graph, setGraph] = useState<WorkflowGraph>(() => structuredClone(workflow.draftGraph));
  const [dirty, setDirty] = useState(false);
  const [pending, setPending] = useState<"save" | "publish" | "run" | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [connecting, setConnecting] = useState<{ nodeId: string; handle: string } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [lastRun, setLastRun] = useState<{
    runId: number | null;
    status: string;
    detail: string;
  } | null>(null);
  const canvasRef = useRef<HTMLDivElement>(null);

  const selectedNode = useMemo(
    () => graph.nodes.find((node) => node.id === selectedNodeId) ?? null,
    [graph.nodes, selectedNodeId],
  );
  const triggers = useMemo(
    () => graph.nodes.filter((node) => node.type === "trigger"),
    [graph.nodes],
  );
  const selectedEdge = useMemo(
    () => graph.edges.find((edge) => edge.id === selectedEdgeId) ?? null,
    [graph.edges, selectedEdgeId],
  );

  const updateNode = useCallback((nodeId: string, updater: (node: WorkflowNode) => WorkflowNode) => {
    setGraph((prev) => ({
      ...prev,
      nodes: prev.nodes.map((node) => (node.id === nodeId ? updater(node) : node)),
    }));
    setDirty(true);
  }, []);

  const updateConfig = useCallback(
    (nodeId: string, key: string, value: unknown) => {
      updateNode(nodeId, (node) => ({ ...node, config: { ...node.config, [key]: value } }));
    },
    [updateNode],
  );

  const atNodeLimit = maxNodes !== null && graph.nodes.length >= maxNodes;

  const addNode = useCallback(
    (type: WorkflowNodeType, x: number, y: number, triggerEvent?: string) => {
      if (type === "llm" && !llmEnabled) {
        toast.error("AI processor nodes are available on the Scale plan. Upgrade to unlock LLM steps.");
        return;
      }
      if (maxNodes !== null && graph.nodes.length >= maxNodes) {
        toast.error(
          `Your plan allows up to ${maxNodes} node${maxNodes === 1 ? "" : "s"} per workflow. Upgrade to Scale for larger workflows.`,
        );
        return;
      }
      setGraph((prev) => {
        const id = nextId(type, prev.nodes.map((node) => node.id));
        const node = createWorkflowNode(type, id, x, y);
        if (type === "trigger") {
          node.label = triggerEvent === "booking.created" ? "New booking created" : "New lead captured";
          node.config = { ...node.config, event: triggerEvent ?? "lead.created" };
        }
        if (type === "email") node.label = "Email Alert";
        if (type === "webhook") node.label = "HTTP Request";
        if (type === "llm") node.label = "LLM Processor";
        if (type === "condition") node.label = "Condition Router";
        setSelectedNodeId(id);
        setSelectedEdgeId(null);
        return { ...prev, nodes: [...prev.nodes, node] };
      });
      setDirty(true);
    },
    [graph.nodes.length, maxNodes, llmEnabled],
  );

  const addNodeAtCenter = useCallback(
    (type: WorkflowNodeType, triggerEvent?: string) => {
      const offset = graph.nodes.length * 26;
      addNode(
        type,
        Math.min(CANVAS_WIDTH - NODE_WIDTH - 20, 260 + (offset % 420)),
        Math.min(CANVAS_HEIGHT - NODE_HEIGHT - 20, 120 + (offset % 260)),
        triggerEvent,
      );
    },
    [addNode, graph.nodes.length],
  );

  const removeNode = useCallback((nodeId: string) => {
    setGraph((prev) => ({
      ...prev,
      nodes: prev.nodes.filter((node) => node.id !== nodeId),
      edges: prev.edges.filter((edge) => edge.from !== nodeId && edge.to !== nodeId),
    }));
    setSelectedNodeId((current) => (current === nodeId ? null : current));
    setSelectedEdgeId(null);
    setDirty(true);
  }, []);

  const removeEdge = useCallback((edgeId: string) => {
    setGraph((prev) => ({ ...prev, edges: prev.edges.filter((edge) => edge.id !== edgeId) }));
    setSelectedEdgeId(null);
    setDirty(true);
  }, []);

  const startDrag = useCallback(
    (event: React.PointerEvent, node: WorkflowNode) => {
      if (event.button !== 0) return;
      event.stopPropagation();
      setSelectedNodeId(node.id);
      setSelectedEdgeId(null);
      const startX = event.clientX;
      const startY = event.clientY;
      const originX = node.x;
      const originY = node.y;
      const scale = zoom;
      const move = (moveEvent: PointerEvent) => {
        const nextX = Math.min(
          CANVAS_WIDTH - NODE_WIDTH,
          Math.max(0, originX + (moveEvent.clientX - startX) / scale),
        );
        const nextY = Math.min(
          CANVAS_HEIGHT - NODE_HEIGHT,
          Math.max(0, originY + (moveEvent.clientY - startY) / scale),
        );
        setGraph((prev) => ({
          ...prev,
          nodes: prev.nodes.map((item) =>
            item.id === node.id ? { ...item, x: Math.round(nextX), y: Math.round(nextY) } : item,
          ),
        }));
        setDirty(true);
      };
      const up = () => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
    },
    [zoom],
  );

  const connectTo = useCallback(
    (targetId: string) => {
      if (!connecting) return;
      if (connecting.nodeId === targetId) {
        toast.error("A node cannot connect to itself.");
        setConnecting(null);
        return;
      }
      const source = graph.nodes.find((node) => node.id === connecting.nodeId);
      if (!source) return;
      const sourceHandle = source.type === "condition" ? connecting.handle : "out";
      const exists = graph.edges.some(
        (edge) =>
          edge.from === connecting.nodeId &&
          edge.to === targetId &&
          edge.sourceHandle === sourceHandle,
      );
      if (exists) {
        toast.error("Those nodes are already connected.");
        setConnecting(null);
        return;
      }
      if (reachable(graph, targetId, connecting.nodeId)) {
        toast.error("That connection would create a loop.");
        setConnecting(null);
        return;
      }
      setGraph((prev) => ({
        ...prev,
        edges: [
          ...prev.edges,
          {
            id: nextId("edge", prev.edges.map((edge) => edge.id)),
            from: connecting.nodeId,
            to: targetId,
            sourceHandle,
          },
        ],
      }));
      setConnecting(null);
      setDirty(true);
    },
    [connecting, graph],
  );

  const saveDraft = useCallback(async () => {
    const res = await fetch(`${apiBase}/${current.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: name.trim(), graph }),
    });
    const json = await res.json();
    if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not save the workflow.");
    const updated = json.data.workflow as WorkflowRecord;
    setCurrent(updated);
    setGraph(structuredClone(updated.draftGraph));
    setName(updated.name);
    setDirty(false);
    await onUpdated?.(updated);
    return updated;
  }, [apiBase, current.id, graph, name, onUpdated]);

  async function handleSave() {
    setPending("save");
    try {
      await saveDraft();
      toast.success("Draft saved");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save the workflow.");
    } finally {
      setPending(null);
    }
  }

  async function handlePublish() {
    setPending("publish");
    try {
      await saveDraft();
      const res = await fetch(`${apiBase}/${current.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ publish: true }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not publish the workflow.");
      const updated = json.data.workflow as WorkflowRecord;
      setCurrent(updated);
      setGraph(structuredClone(updated.draftGraph));
      await onUpdated?.(updated);
      toast.success("Workflow published to production");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not publish the workflow.");
    } finally {
      setPending(null);
    }
  }

  async function handleTestRun() {
    setPending("run");
    try {
      await saveDraft();
      const res = await fetch(`${apiBase}/${current.id}/run`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Could not run the workflow.");
      const result = json.data as { runId: number | null; status: string; detail: string };
      setLastRun(result);
      if (result.status === "success") {
        toast.success("Test run passed");
      } else {
        toast.error(`Test run failed: ${result.detail}`);
      }
      await onUpdated?.();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not run the workflow.");
    } finally {
      setPending(null);
    }
  }

  async function handleClose() {
    if (dirty) {
      const confirmed = await confirm({
        title: "Close the workflow builder?",
        description: "You have unsaved changes. Closing now will discard them.",
        confirmLabel: "Discard changes",
        tone: "danger",
      });
      if (!confirmed) return;
    }
    onClose();
  }

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      if (event.key === "Escape") {
        setConnecting(null);
        setSelectedEdgeId(null);
        return;
      }
      if (event.key === "Delete" || event.key === "Backspace") {
        if (selectedNodeId) {
          event.preventDefault();
          removeNode(selectedNodeId);
        } else if (selectedEdgeId) {
          event.preventDefault();
          removeEdge(selectedEdgeId);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [removeEdge, removeNode, selectedEdgeId, selectedNodeId]);

  const nodeMap = new Map(graph.nodes.map((node) => [node.id, node]));
  const statusLabel =
    current.status === "draft"
      ? "Draft"
      : current.hasUnpublishedChanges
        ? "Unpublished changes"
        : "Production";

  return (
    <div className="fixed inset-0 z-[70] flex flex-col bg-[#0e0e0e] text-white">
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] bg-[#141414] px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={() => void handleClose()}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 text-zinc-300 transition hover:border-orange-500/40 hover:text-white"
            aria-label="Back to workflows"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <div className="min-w-0">
            <input
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                setDirty(true);
              }}
              maxLength={80}
              aria-label="Workflow name"
              className="w-[240px] max-w-full truncate border-0 bg-transparent p-0 text-lg font-semibold text-white outline-none placeholder:text-zinc-600 focus:ring-0"
              placeholder="Workflow name"
            />
            <div className="mt-0.5 flex items-center gap-2 text-[11px] text-zinc-500">
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-medium ${
                  current.status === "draft"
                    ? "border-amber-500/30 bg-amber-500/10 text-amber-200"
                    : current.hasUnpublishedChanges
                      ? "border-sky-500/30 bg-sky-500/10 text-sky-200"
                      : "border-green-500/30 bg-green-500/10 text-green-200"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    current.status === "draft"
                      ? "bg-amber-400"
                      : current.hasUnpublishedChanges
                        ? "bg-sky-400"
                        : "bg-green-400"
                  }`}
                  aria-hidden="true"
                />
                {statusLabel}
              </span>
              <span>
                {graph.nodes.length}
                {maxNodes !== null ? ` / ${maxNodes}` : ""} nodes
              </span>
              <span>·</span>
              <span>{graph.edges.length} connections</span>
              {dirty ? <span className="text-amber-300">· Unsaved changes</span> : null}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSave}
            disabled={pending !== null}
            className="brand-btn-secondary px-3.5 py-2 text-sm"
          >
            {pending === "save" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            Save draft
          </button>
          <button
            type="button"
            onClick={handleTestRun}
            disabled={pending !== null}
            className="brand-btn-secondary px-3.5 py-2 text-sm"
          >
            {pending === "run" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Play className="h-4 w-4" />
            )}
            Test run
          </button>
          <button
            type="button"
            onClick={handlePublish}
            disabled={pending !== null}
            className="brand-btn-primary px-3.5 py-2 text-sm"
          >
            {pending === "publish" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Rocket className="h-4 w-4" />
            )}
            Publish
          </button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <aside className="brand-scroll flex shrink-0 gap-4 overflow-x-auto border-b border-white/[0.07] bg-[#141414] p-4 lg:w-[210px] lg:flex-col lg:overflow-y-auto lg:border-b-0 lg:border-r">
          {palette.map((group) => (
            <div key={group.category} className="min-w-[170px] lg:min-w-0">
              <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-500">
                {group.category}
              </p>
              <div className="space-y-2">
                {group.items
                  .filter((item) => llmEnabled || item.type !== "llm")
                  .map((item) => {
                  const Icon = nodeIcons[item.type];
                  return (
                    <button
                      key={`${item.type}-${item.label}`}
                      type="button"
                      draggable
                      onDragStart={(event) => {
                        event.dataTransfer.setData(
                          "application/x-workflow-node",
                          JSON.stringify({ type: item.type, event: item.event }),
                        );
                        event.dataTransfer.effectAllowed = "copy";
                      }}
                      onClick={() => addNodeAtCenter(item.type, item.event)}
                      disabled={atNodeLimit}
                      className="flex w-full items-center gap-2.5 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2.5 text-left transition hover:border-orange-500/40 hover:bg-orange-500/10 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-white/[0.08] disabled:hover:bg-white/[0.03]"
                    >
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-orange-500/25 bg-orange-500/10 text-orange-300">
                        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-xs font-medium text-zinc-100">
                          {item.label}
                        </span>
                        <span className="block truncate text-[10px] text-zinc-500">
                          {item.description}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          <div className="mt-auto hidden rounded-xl border border-white/[0.07] bg-white/[0.02] p-3 text-[11px] leading-relaxed text-zinc-500 lg:block">
            Drag a node onto the canvas or click it to add. Drag from an output dot to an input dot to
            connect.
          </div>
        </aside>

        <div className="relative min-h-[420px] min-w-0 flex-1 overflow-auto bg-[#0f0f0f]">
          <div
            ref={canvasRef}
            className="relative"
            style={{
              width: CANVAS_WIDTH * zoom,
              height: CANVAS_HEIGHT * zoom,
              backgroundImage:
                "radial-gradient(rgba(255,255,255,0.12) 1px, transparent 1px)",
              backgroundSize: `${22 * zoom}px ${22 * zoom}px`,
            }}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              const raw = event.dataTransfer.getData("application/x-workflow-node");
              if (!raw) return;
              try {
                const item = JSON.parse(raw) as { type?: string; event?: string };
                if (!item.type || !(item.type in WORKFLOW_NODE_LABELS)) return;
                const rect = canvasRef.current?.getBoundingClientRect();
                if (!rect) return;
                const x = Math.min(
                  CANVAS_WIDTH - NODE_WIDTH,
                  Math.max(0, (event.clientX - rect.left) / zoom - NODE_WIDTH / 2),
                );
                const y = Math.min(
                  CANVAS_HEIGHT - NODE_HEIGHT,
                  Math.max(0, (event.clientY - rect.top) / zoom - NODE_HEIGHT / 2),
                );
                addNode(item.type as WorkflowNodeType, Math.round(x), Math.round(y), item.event);
              } catch {
                return;
              }
            }}
            onPointerDown={() => {
              setSelectedNodeId(null);
              setSelectedEdgeId(null);
              setConnecting(null);
            }}
          >
            <div
              className="absolute left-0 top-0 origin-top-left"
              style={{ width: CANVAS_WIDTH, height: CANVAS_HEIGHT, transform: `scale(${zoom})` }}
            >
              <svg className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
                <defs>
                  <marker
                    id="workflow-arrow"
                    viewBox="0 0 10 10"
                    refX="8"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 0 L 10 5 L 0 10 z" fill="#fb923c" />
                  </marker>
                </defs>
                {graph.edges.map((edge) => {
                  const from = nodeMap.get(edge.from);
                  const to = nodeMap.get(edge.to);
                  if (!from || !to) return null;
                  const d = edgePath(from, edge.sourceHandle, to);
                  const active = selectedEdgeId === edge.id;
                  return (
                    <g key={edge.id}>
                      <path
                        d={d}
                        fill="none"
                        stroke={active ? "#f97316" : "#fb923c"}
                        strokeWidth={active ? 2.5 : 1.8}
                        strokeOpacity={active ? 1 : 0.75}
                        markerEnd="url(#workflow-arrow)"
                        pointerEvents="none"
                      />
                      <path
                        d={d}
                        fill="none"
                        stroke="transparent"
                        strokeWidth={18}
                        style={{ pointerEvents: "stroke", cursor: "pointer" }}
                        onPointerDown={(event) => {
                          event.stopPropagation();
                          setSelectedEdgeId(edge.id);
                          setSelectedNodeId(null);
                          setConnecting(null);
                        }}
                      />
                      {from.type === "condition" ? (
                        <text
                          x={sourcePoint(from, edge.sourceHandle).x + 10}
                          y={sourcePoint(from, edge.sourceHandle).y - 6}
                          fill={edge.sourceHandle === "true" ? "#86efac" : "#fca5a5"}
                          fontSize="10"
                          fontWeight="600"
                          pointerEvents="none"
                        >
                          {edge.sourceHandle === "true" ? "True" : "False"}
                        </text>
                      ) : null}
                    </g>
                  );
                })}
                {connecting
                  ? (() => {
                      const from = nodeMap.get(connecting.nodeId);
                      if (!from) return null;
                      const start = sourcePoint(from, connecting.handle);
                      return (
                        <circle
                          cx={start.x}
                          cy={start.y}
                          r={6}
                          fill="none"
                          stroke="#f97316"
                          strokeWidth={2}
                          pointerEvents="none"
                        />
                      );
                    })()
                  : null}
              </svg>

              {graph.nodes.map((node) => {
                const Icon = nodeIcons[node.type];
                const selected = selectedNodeId === node.id;
                const summary = nodeConfigSummary(node);
                const isCondition = node.type === "condition";
                return (
                  <div
                    key={node.id}
                    role="button"
                    tabIndex={0}
                    onPointerDown={(event) => {
                      event.stopPropagation();
                      setSelectedNodeId(node.id);
                      setSelectedEdgeId(null);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        setSelectedNodeId(node.id);
                        setSelectedEdgeId(null);
                      }
                    }}
                    style={{
                      left: node.x,
                      top: node.y,
                      width: NODE_WIDTH,
                      height: NODE_HEIGHT,
                    }}
                    className={`group absolute select-none rounded-2xl border bg-[#171717] px-3.5 py-3 shadow-[0_18px_40px_-24px_rgba(0,0,0,0.9)] transition-colors ${
                      selected
                        ? "border-orange-500/80 ring-2 ring-orange-500/25"
                        : "border-white/10 hover:border-orange-500/40"
                    }`}
                  >
                    {node.type !== "trigger" ? (
                      <button
                        type="button"
                        aria-label={`Connect into ${node.label}`}
                        onPointerDown={(event) => event.stopPropagation()}
                        onClick={(event) => {
                          event.stopPropagation();
                          if (connecting) {
                            connectTo(node.id);
                          } else {
                            toast.message("Start from an output dot", {
                              description: "Click a node's output dot first, then an input dot.",
                            });
                          }
                        }}
                        className={`absolute -left-2 top-1/2 z-20 h-4 w-4 -translate-y-1/2 rounded-full border-2 transition ${
                          connecting
                            ? "border-orange-400 bg-orange-500 shadow-[0_0_0_4px_rgba(249,115,22,0.2)]"
                            : "border-zinc-500 bg-[#171717] hover:border-orange-400"
                        }`}
                      />
                    ) : null}

                    <div
                      className="flex cursor-grab items-center gap-2.5 active:cursor-grabbing"
                      onPointerDown={(event) => startDrag(event, node)}
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-orange-500/25 bg-orange-500/10 text-orange-300">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-white">{node.label}</p>
                        <p className="truncate text-[10px] text-zinc-500">
                          {WORKFLOW_NODE_LABELS[node.type]}
                        </p>
                      </div>
                      <span className="h-2 w-2 shrink-0 rounded-full bg-green-400" aria-hidden="true" />
                      {selected ? (
                        <button
                          type="button"
                          aria-label={`Delete ${node.label}`}
                          onPointerDown={(event) => event.stopPropagation()}
                          onClick={(event) => {
                            event.stopPropagation();
                            removeNode(node.id);
                          }}
                          className="rounded-md p-1 text-zinc-500 transition hover:bg-red-500/15 hover:text-red-300"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      ) : null}
                    </div>
                    <p className="mt-2 truncate text-[10px] text-zinc-500">{summary || "Not configured"}</p>

                    {isCondition ? (
                      <>
                        <button
                          type="button"
                          aria-label={`Connect true branch from ${node.label}`}
                          onPointerDown={(event) => event.stopPropagation()}
                          onClick={(event) => {
                            event.stopPropagation();
                            setConnecting({ nodeId: node.id, handle: "true" });
                          }}
                          className={`absolute -right-2 z-20 h-4 w-4 rounded-full border-2 transition ${
                            connecting?.nodeId === node.id && connecting.handle === "true"
                              ? "border-green-300 bg-green-500 shadow-[0_0_0_4px_rgba(34,197,94,0.2)]"
                              : "border-green-500/70 bg-[#171717] hover:bg-green-500/40"
                          }`}
                          style={{ top: NODE_HEIGHT * 0.32 - 8 }}
                        />
                        <button
                          type="button"
                          aria-label={`Connect false branch from ${node.label}`}
                          onPointerDown={(event) => event.stopPropagation()}
                          onClick={(event) => {
                            event.stopPropagation();
                            setConnecting({ nodeId: node.id, handle: "false" });
                          }}
                          className={`absolute -right-2 z-20 h-4 w-4 rounded-full border-2 transition ${
                            connecting?.nodeId === node.id && connecting.handle === "false"
                              ? "border-red-300 bg-red-500 shadow-[0_0_0_4px_rgba(239,68,68,0.2)]"
                              : "border-red-500/70 bg-[#171717] hover:bg-red-500/40"
                          }`}
                          style={{ top: NODE_HEIGHT * 0.68 - 8 }}
                        />
                      </>
                    ) : (
                      <button
                        type="button"
                        aria-label={`Connect from ${node.label}`}
                        onPointerDown={(event) => event.stopPropagation()}
                        onClick={(event) => {
                          event.stopPropagation();
                          setConnecting({ nodeId: node.id, handle: "out" });
                        }}
                        className={`absolute -right-2 top-1/2 z-20 h-4 w-4 -translate-y-1/2 rounded-full border-2 transition ${
                          connecting?.nodeId === node.id
                            ? "border-orange-300 bg-orange-500 shadow-[0_0_0_4px_rgba(249,115,22,0.2)]"
                            : "border-orange-500/70 bg-[#171717] hover:bg-orange-500/40"
                        }`}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {connecting ? (
            <div className="pointer-events-none sticky bottom-4 left-1/2 z-30 mx-auto w-fit -translate-y-2 rounded-full border border-orange-500/40 bg-[#1c1410]/95 px-4 py-1.5 text-xs text-orange-200 shadow-lg backdrop-blur">
              Select an input dot on another node · Esc to cancel
            </div>
          ) : null}

          {selectedEdge ? (
            <div className="sticky top-4 left-1/2 z-30 mx-auto flex w-fit -translate-y-2 items-center gap-2 rounded-full border border-orange-500/40 bg-[#1c1410]/95 px-3 py-1.5 text-xs text-orange-100 shadow-lg backdrop-blur">
              Connection selected
              <button
                type="button"
                onClick={() => removeEdge(selectedEdge.id)}
                className="inline-flex items-center gap-1 rounded-full border border-red-500/40 bg-red-500/10 px-2 py-0.5 text-[11px] text-red-200 transition hover:bg-red-500/20"
              >
                <Trash2 className="h-3 w-3" /> Delete
              </button>
            </div>
          ) : null}

          <div className="pointer-events-none sticky bottom-4 left-4 z-30 flex w-fit items-center gap-1 rounded-xl border border-white/10 bg-[#171717]/95 p-1 shadow-lg backdrop-blur">
            <button
              type="button"
              aria-label="Zoom out"
              onClick={() => setZoom((value) => Math.max(0.6, Number((value - 0.1).toFixed(2))))}
              className="pointer-events-auto rounded-lg p-1.5 text-zinc-400 transition hover:bg-white/5 hover:text-white"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="w-10 text-center text-[11px] tabular-nums text-zinc-400">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              aria-label="Zoom in"
              onClick={() => setZoom((value) => Math.min(1.5, Number((value + 0.1).toFixed(2))))}
              className="pointer-events-auto rounded-lg p-1.5 text-zinc-400 transition hover:bg-white/5 hover:text-white"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              aria-label="Reset zoom"
              onClick={() => setZoom(1)}
              className="pointer-events-auto rounded-lg p-1.5 text-zinc-400 transition hover:bg-white/5 hover:text-white"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <aside className="brand-scroll w-full shrink-0 overflow-y-auto border-t border-white/[0.07] bg-[#141414] p-4 lg:w-[300px] lg:border-l lg:border-t-0">
          {selectedNode ? (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-500">
                    {WORKFLOW_NODE_LABELS[selectedNode.type]} node
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-white">{selectedNode.label}</p>
                </div>
                <button
                  type="button"
                  onClick={() => removeNode(selectedNode.id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-red-500/30 px-2 py-1 text-[11px] text-red-300 transition hover:bg-red-500/10"
                >
                  <Trash2 className="h-3 w-3" /> Remove
                </button>
              </div>

              <div>
                <label htmlFor="wf-node-label" className="mb-1.5 block text-xs text-zinc-400">
                  Label
                </label>
                <input
                  id="wf-node-label"
                  value={selectedNode.label}
                  maxLength={60}
                  onChange={(event) =>
                    updateNode(selectedNode.id, (node) => ({
                      ...node,
                      label: event.target.value,
                    }))
                  }
                  className={inputClass}
                />
              </div>

              {selectedNode.type === "trigger" ? (
                <>
                  <div>
                    <label htmlFor="wf-trigger-event" className="mb-1.5 block text-xs text-zinc-400">
                      Trigger event
                    </label>
                    <select
                      id="wf-trigger-event"
                      value={String(selectedNode.config.event ?? "lead.created")}
                      onChange={(event) => updateConfig(selectedNode.id, "event", event.target.value)}
                      className={inputClass}
                    >
                      {WORKFLOW_TRIGGER_EVENTS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="wf-trigger-source" className="mb-1.5 block text-xs text-zinc-400">
                      Source filter
                    </label>
                    <select
                      id="wf-trigger-source"
                      value={String(selectedNode.config.source ?? "")}
                      onChange={(event) => updateConfig(selectedNode.id, "source", event.target.value)}
                      className={inputClass}
                    >
                      {WORKFLOW_SOURCE_OPTIONS.map((option) => (
                        <option key={option.value || "any"} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              ) : null}

              {selectedNode.type === "llm" ? (
                <>
                  <div>
                    <label htmlFor="wf-llm-system" className="mb-1.5 block text-xs text-zinc-400">
                      System instruction
                    </label>
                    <textarea
                      id="wf-llm-system"
                      rows={3}
                      maxLength={1500}
                      value={String(selectedNode.config.system ?? "")}
                      onChange={(event) => updateConfig(selectedNode.id, "system", event.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="wf-llm-prompt" className="mb-1.5 block text-xs text-zinc-400">
                      Prompt
                    </label>
                    <textarea
                      id="wf-llm-prompt"
                      rows={6}
                      maxLength={4000}
                      value={String(selectedNode.config.prompt ?? "")}
                      onChange={(event) => updateConfig(selectedNode.id, "prompt", event.target.value)}
                      placeholder="Use {{lead.name}}, {{lead.email}}, {{lead.message}} or {{nodes.llm-1.output}}"
                      className={inputClass}
                    />
                    <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-500">
                      Insert event fields with {"{{lead.name}}"}, {"{{source}}"} or a previous node&apos;s
                      output with {"{{nodes.<id>.output}}"}.
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="wf-llm-temp" className="mb-1.5 block text-xs text-zinc-400">
                        Temperature
                      </label>
                      <input
                        id="wf-llm-temp"
                        type="number"
                        min={0}
                        max={1}
                        step={0.1}
                        value={Number(selectedNode.config.temperature ?? 0.4)}
                        onChange={(event) =>
                          updateConfig(selectedNode.id, "temperature", Number(event.target.value))
                        }
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="wf-llm-tokens" className="mb-1.5 block text-xs text-zinc-400">
                        Max tokens
                      </label>
                      <input
                        id="wf-llm-tokens"
                        type="number"
                        min={50}
                        max={2000}
                        step={50}
                        value={Number(selectedNode.config.maxTokens ?? 500)}
                        onChange={(event) =>
                          updateConfig(selectedNode.id, "maxTokens", Number(event.target.value))
                        }
                        className={inputClass}
                      />
                    </div>
                  </div>
                </>
              ) : null}

              {selectedNode.type === "condition" ? (
                <>
                  <div>
                    <label htmlFor="wf-cond-field" className="mb-1.5 block text-xs text-zinc-400">
                      Field
                    </label>
                    <input
                      id="wf-cond-field"
                      value={String(selectedNode.config.field ?? "")}
                      onChange={(event) => updateConfig(selectedNode.id, "field", event.target.value)}
                      placeholder="lead.email or nodes.llm-1.output"
                      className={inputClass}
                    />
                    <p className="mt-1.5 text-[11px] text-zinc-500">
                      Read a field from the event payload or a previous node output.
                    </p>
                  </div>
                  <div>
                    <label htmlFor="wf-cond-op" className="mb-1.5 block text-xs text-zinc-400">
                      Operator
                    </label>
                    <select
                      id="wf-cond-op"
                      value={String(selectedNode.config.operator ?? "equals")}
                      onChange={(event) => updateConfig(selectedNode.id, "operator", event.target.value)}
                      className={inputClass}
                    >
                      {CONDITION_OPERATORS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  {selectedNode.config.operator !== "exists" &&
                  selectedNode.config.operator !== "not_exists" ? (
                    <div>
                      <label htmlFor="wf-cond-value" className="mb-1.5 block text-xs text-zinc-400">
                        Value
                      </label>
                      <input
                        id="wf-cond-value"
                        value={String(selectedNode.config.value ?? "")}
                        onChange={(event) => updateConfig(selectedNode.id, "value", event.target.value)}
                        className={inputClass}
                      />
                    </div>
                  ) : null}
                  <p className="rounded-xl border border-white/10 bg-white/[0.02] p-3 text-[11px] leading-relaxed text-zinc-500">
                    Connect the <span className="text-green-300">true</span> output dot for matches and
                    the <span className="text-red-300">false</span> output dot for everything else.
                  </p>
                </>
              ) : null}

              {selectedNode.type === "webhook" ? (
                <div>
                  <label htmlFor="wf-webhook-url" className="mb-1.5 block text-xs text-zinc-400">
                    URL
                  </label>
                  <input
                    id="wf-webhook-url"
                    value={String(selectedNode.config.url ?? "")}
                    onChange={(event) => updateConfig(selectedNode.id, "url", event.target.value)}
                    placeholder="https://example.com/webhook"
                    className={inputClass}
                  />
                  <p className="mt-1.5 text-[11px] text-zinc-500">
                    Sends a POST with the event payload as JSON. Private hosts and localhost are blocked.
                  </p>
                </div>
              ) : null}

              {selectedNode.type === "email" ? (
                <>
                  <div>
                    <label htmlFor="wf-email-to" className="mb-1.5 block text-xs text-zinc-400">
                      Recipient
                    </label>
                    <input
                      id="wf-email-to"
                      type="email"
                      value={String(selectedNode.config.to ?? "")}
                      onChange={(event) => updateConfig(selectedNode.id, "to", event.target.value)}
                      placeholder="you@example.com"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="wf-email-subject" className="mb-1.5 block text-xs text-zinc-400">
                      Subject (optional)
                    </label>
                    <input
                      id="wf-email-subject"
                      value={String(selectedNode.config.subject ?? "")}
                      onChange={(event) => updateConfig(selectedNode.id, "subject", event.target.value)}
                      placeholder={defaultNodeLabel("email")}
                      className={inputClass}
                    />
                  </div>
                </>
              ) : null}

              <p className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3 text-[11px] text-zinc-500">
                Node id: <span className="font-mono text-zinc-300">{selectedNode.id}</span>
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-500">
                  Workflow overview
                </p>
                <h2 className="mt-1 text-base font-semibold text-white">{name || "Untitled workflow"}</h2>
                <p className="mt-1 text-xs leading-relaxed text-zinc-500">
                  {current.status === "draft"
                    ? "This workflow is a draft. Publish it to start handling live events."
                    : current.hasUnpublishedChanges
                      ? "Draft changes have not been published yet. Production keeps running the last published version."
                      : "This workflow is published and handles live events when active."}
                </p>
                {maxNodes !== null ? (
                  <p className="mt-2 rounded-xl border border-orange-500/20 bg-orange-500/[0.07] px-3 py-2 text-[11px] leading-relaxed text-zinc-300">
                    Your plan allows up to {maxNodes} nodes per workflow.
                  </p>
                ) : null}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3">
                  <p className="text-[10px] uppercase tracking-wider text-zinc-500">Nodes</p>
                  <p className="mt-1 text-lg font-semibold text-white">{graph.nodes.length}</p>
                </div>
                <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3">
                  <p className="text-[10px] uppercase tracking-wider text-zinc-500">Connections</p>
                  <p className="mt-1 text-lg font-semibold text-white">{graph.edges.length}</p>
                </div>
              </div>

              <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3">
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-500">
                  Triggers
                </p>
                <ul className="mt-2 space-y-1.5">
                  {triggers.length === 0 ? (
                    <li className="text-xs text-amber-300">No trigger node yet</li>
                  ) : (
                    triggers.map((trigger) => (
                      <li key={trigger.id} className="flex items-center gap-2 text-xs text-zinc-300">
                        <Zap className="h-3.5 w-3.5 text-orange-300" aria-hidden="true" />
                        {workflowTriggerLabel(String(trigger.config.event ?? ""))}
                      </li>
                    ))
                  )}
                </ul>
              </div>

              {lastRun ? (
                <div
                  className={`rounded-xl border p-3 ${
                    lastRun.status === "success"
                      ? "border-green-500/30 bg-green-500/10"
                      : "border-red-500/30 bg-red-500/10"
                  }`}
                >
                  <p className="flex items-center gap-1.5 text-xs font-medium text-white">
                    {lastRun.status === "success" ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-green-300" />
                    ) : (
                      <XCircle className="h-3.5 w-3.5 text-red-300" />
                    )}
                    Last test run: {lastRun.status}
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-zinc-300">{lastRun.detail}</p>
                  {lastRun.runId ? (
                    <Link
                      href={`/dashboard/executions/workflow/${lastRun.runId}`}
                      className="mt-2 inline-flex text-[11px] font-medium text-orange-300 hover:text-orange-200"
                    >
                      View trace
                    </Link>
                  ) : null}
                </div>
              ) : null}

              <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3">
                <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-500">
                  <AlertTriangle className="h-3 w-3" /> Quick tips
                </p>
                <ul className="mt-2 space-y-1.5 text-[11px] leading-relaxed text-zinc-500">
                  <li>Drag nodes to arrange them. Select a node to edit its settings.</li>
                  <li>Click an output dot, then an input dot on another node to connect them.</li>
                  <li>Use a Condition Router to branch on a payload field or AI output.</li>
                  <li>Test run uses sample lead/booking data and records a real trace.</li>
                </ul>
              </div>

              {llmEnabled ? (
                <>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => addNodeAtCenter("llm")}
                      disabled={atNodeLimit}
                      className="brand-btn-secondary flex-1 px-3 py-2 text-xs disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add LLM
                    </button>
                    <button
                      type="button"
                      onClick={() => addNodeAtCenter("condition")}
                      disabled={atNodeLimit}
                      className="brand-btn-secondary flex-1 px-3 py-2 text-xs disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add condition
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => addNodeAtCenter("condition")}
                    disabled={atNodeLimit}
                    className="brand-btn-secondary w-full px-3 py-2 text-xs disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add condition
                  </button>
                  <p className="mt-2 text-[11px] leading-relaxed text-zinc-500">
                    AI processor nodes are available on the Scale plan.
                  </p>
                </>
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
