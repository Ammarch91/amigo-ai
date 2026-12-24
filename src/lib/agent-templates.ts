import type { AgentInput } from "./agent-types";

export type AgentTemplate = {
  id: string;
  name: string;
  description: string;
  config: Partial<AgentInput>;
};

export const AGENT_TEMPLATES: AgentTemplate[] = [
  {
    id: "support",
    name: "Customer support",
    description: "Answer common questions, troubleshoot issues and hand off to a human when needed.",
    config: {
      name: "Support assistant",
      goal: "Answer customer questions accurately, resolve common issues and escalate to a human when the request needs one.",
      tone: "friendly",
      greeting: "Hi! I'm here to help with your questions. What can I assist you with today?",
      conversationQuestions: [
        "What can I help you with today?",
        "Could you share any relevant order or account details?",
        "Is there anything else I can help you with?",
      ],
      faqs: [
        {
          question: "How can I contact a human?",
          answer: "Share your request here and the team will follow up by email.",
        },
      ],
    },
  },
  {
    id: "lead-generation",
    name: "Lead generation",
    description: "Qualify inbound enquiries and capture the contact details your team needs to follow up.",
    config: {
      name: "Lead qualification agent",
      goal: "Qualify inbound enquiries, understand budget and timeline, and capture contact details for the sales team.",
      tone: "professional",
      greeting: "Hi! Thanks for reaching out. I can help point you in the right direction — what are you looking to achieve?",
      conversationQuestions: [
        "What are you looking to achieve?",
        "What is your ideal timeline?",
        "What is the best email address to follow up with you?",
      ],
      faqs: [],
    },
  },
  {
    id: "appointments",
    name: "Appointment booking",
    description: "Explain available services, collect booking details and guide customers to the right time slot.",
    config: {
      name: "Booking assistant",
      goal: "Help customers choose the right service, collect the details needed for a booking and guide them to schedule an appointment.",
      tone: "friendly",
      greeting: "Hi! I can help you book an appointment. Which service are you interested in?",
      conversationQuestions: [
        "Which service are you interested in?",
        "What date or time works best for you?",
        "What is the best email address for your booking confirmation?",
      ],
      faqs: [],
    },
  },
  {
    id: "sales",
    name: "Sales assistant",
    description: "Recommend products or services, answer buying questions and guide visitors toward a purchase.",
    config: {
      name: "Sales assistant",
      goal: "Understand what the visitor needs, recommend the most relevant product or service and guide them to the next step.",
      tone: "casual",
      greeting: "Hey! Looking for something specific? Tell me what you need and I'll help you find the right option.",
      conversationQuestions: [
        "What are you shopping for today?",
        "Do you have a budget or preferred option in mind?",
        "Would you like help getting started?",
      ],
      faqs: [],
    },
  },
];
