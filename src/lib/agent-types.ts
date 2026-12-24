export type AgentProduct = {
  name: string;
  description: string;
  price: string;
};

export type AgentFaq = {
  question: string;
  answer: string;
};

export type AgentData = {
  id: number;
  projectId: number;
  name: string;
  businessName: string;
  industry: string;
  goal: string;
  tone: string;
  language: string;
  greeting: string;
  websiteUrl: string;
  websiteContent: string;
  knowledgeBase: string;
  products: AgentProduct[];
  faqs: AgentFaq[];
  conversationQuestions: string[];
  status: string;
  updatedAt: string | null;
};

export type AgentInput = Omit<AgentData, "id" | "projectId" | "updatedAt">;

export const AGENT_TONES = [
  { value: "friendly", label: "Friendly & approachable" },
  { value: "professional", label: "Professional & concise" },
  { value: "casual", label: "Casual & conversational" },
  { value: "empathetic", label: "Warm & empathetic" },
  { value: "direct", label: "Direct & to the point" },
] as const;

export const AGENT_LANGUAGES = [
  "English",
  "Spanish",
  "French",
  "German",
  "Portuguese",
  "Italian",
  "Dutch",
  "Arabic",
  "Hindi",
  "Urdu",
] as const;

export const AGENT_STATUSES = [
  { value: "draft", label: "Draft" },
  { value: "testing", label: "Testing" },
  { value: "ready", label: "Ready" },
] as const;

export function emptyAgentData(): AgentInput {
  return {
    name: "",
    businessName: "",
    industry: "",
    goal: "",
    tone: "friendly",
    language: "English",
    greeting: "",
    websiteUrl: "",
    websiteContent: "",
    knowledgeBase: "",
    products: [],
    faqs: [],
    conversationQuestions: [],
    status: "draft",
  };
}
