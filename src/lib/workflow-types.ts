export type WorkflowNodeType = "trigger" | "llm" | "condition" | "webhook" | "email";

export type WorkflowNode = {
  id: string;
  type: WorkflowNodeType;
  label: string;
  x: number;
  y: number;
  config: Record<string, unknown>;
};

export type WorkflowEdge = {
  id: string;
  from: string;
  to: string;
  sourceHandle: string;
};

export type WorkflowGraph = {
  version: 1;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
};

export const WORKFLOW_TRIGGER_EVENTS = [
  { value: "lead.created", label: "New lead captured" },
  { value: "booking.created", label: "New booking created" },
] as const;

export type WorkflowTriggerEvent = (typeof WORKFLOW_TRIGGER_EVENTS)[number]["value"];

export const WORKFLOW_ACTION_TYPES = [
  { value: "webhook", label: "Send a webhook" },
  { value: "email_notification", label: "Send an email alert" },
] as const;

export type WorkflowActionType = (typeof WORKFLOW_ACTION_TYPES)[number]["value"];

export const WORKFLOW_SOURCE_OPTIONS = [
  { value: "", label: "Any source" },
  { value: "chat", label: "Chat form" },
  { value: "booking", label: "Booking form" },
] as const;

export const WORKFLOW_NODE_TYPES: WorkflowNodeType[] = [
  "trigger",
  "llm",
  "condition",
  "webhook",
  "email",
];

export const WORKFLOW_NODE_LABELS: Record<WorkflowNodeType, string> = {
  trigger: "Trigger",
  llm: "LLM Processor",
  condition: "Condition Router",
  webhook: "HTTP Request",
  email: "Email Alert",
};
