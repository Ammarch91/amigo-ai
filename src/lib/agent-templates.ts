import type { AgentInput } from "./agent-types";

export type AgentTemplate = {
  id: string;
  name: string;
  category: string;
  description: string;
  highlights: string[];
  tags: string[];
  /** Extra search terms so common business words find the right assistant. */
  keywords?: string[];
  config: Partial<AgentInput>;
};

export const AGENT_TEMPLATE_CATEGORIES = [
  "Support",
  "Sales",
  "Booking",
  "E-commerce",
  "Agency",
  "Real estate",
  "SaaS",
  "Hospitality",
  "Healthcare",
  "Education",
] as const;

export const AGENT_TEMPLATES: AgentTemplate[] = [
  {
    id: "support",
    name: "Customer support",
    category: "Support",
    description:
      "Answer common questions, troubleshoot issues and hand off to a human when needed.",
    highlights: [
      "Answers FAQs from your knowledge base",
      "Collects order or account details",
      "Escalates to a human with full context",
    ],
    tags: ["faq", "tickets", "escalation"],
    keywords: ["helpdesk", "customer service", "faq", "troubleshooting", "ticket", "help", "after sales", "complaint", "returns help"],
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
      knowledgeBase:
        "Add your support policy here: response times, refunds, shipping, warranty and account help. Keep answers short and factual.",
      faqs: [
        {
          question: "How can I contact a human?",
          answer: "Share your request here and the team will follow up by email.",
        },
        {
          question: "How long does a reply take?",
          answer: "We usually reply within one business day.",
        },
      ],
    },
  },
  {
    id: "lead-generation",
    name: "Lead qualification",
    category: "Sales",
    description:
      "Qualify inbound enquiries and capture the contact details your team needs to follow up.",
    highlights: [
      "Asks budget, timeline and need",
      "Captures name, email and phone",
      "Summarises the lead for your CRM",
    ],
    tags: ["qualify", "inbound", "crm"],
    keywords: ["lead capture", "crm", "enquiry", "prospect", "qualify", "inbound", "b2b sales", "contact capture"],
    config: {
      name: "Lead qualification agent",
      goal: "Qualify inbound enquiries, understand budget and timeline, and capture contact details for the sales team.",
      tone: "professional",
      greeting:
        "Hi! Thanks for reaching out. I can help point you in the right direction — what are you looking to achieve?",
      conversationQuestions: [
        "What are you looking to achieve?",
        "What is your ideal timeline?",
        "What is the best email address to follow up with you?",
      ],
      knowledgeBase:
        "Describe what you sell, who it is for, typical pricing ranges and your qualifying criteria (budget, timeline, location).",
      faqs: [
        {
          question: "What happens after I share my details?",
          answer: "A member of the team will email you with next steps, usually within one business day.",
        },
      ],
    },
  },
  {
    id: "appointments",
    name: "Appointment booking",
    category: "Booking",
    description:
      "Explain available services, collect booking details and guide customers to the right time slot.",
    highlights: [
      "Explains services and duration",
      "Collects booking details up front",
      "Hands off to calendar booking",
    ],
    tags: ["calendar", "slots", "services"],
    keywords: ["bookings", "booking", "scheduler", "calendar", "slot", "availability", "salon", "spa", "meeting", "reservation request"],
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
      knowledgeBase:
        "List your services, how long each one takes, prices and opening hours. Mention anything customers should prepare before the appointment.",
      faqs: [
        {
          question: "Can I reschedule an appointment?",
          answer: "Yes — reply to your confirmation email and we'll move it to a new time.",
        },
      ],
    },
  },
  {
    id: "sales",
    name: "Sales assistant",
    category: "Sales",
    description:
      "Recommend products or services, answer buying questions and guide visitors toward a purchase.",
    highlights: [
      "Recommends the right product",
      "Handles price and delivery questions",
      "Nudges visitors to the next step",
    ],
    tags: ["products", "upsell", "ecommerce"],
    keywords: ["product recommendation", "upsell", "pre sales", "buying guide", "quote", "cross sell", "checkout help"],
    config: {
      name: "Sales assistant",
      goal: "Understand what the visitor needs, recommend the most relevant product or service and guide them to the next step.",
      tone: "casual",
      greeting:
        "Hey! Looking for something specific? Tell me what you need and I'll help you find the right option.",
      conversationQuestions: [
        "What are you shopping for today?",
        "Do you have a budget or preferred option in mind?",
        "Would you like help getting started?",
      ],
      knowledgeBase:
        "Add your product or service catalog here: names, who each one is for, price ranges and key differences.",
      faqs: [
        {
          question: "How do I place an order?",
          answer: "Share what you need and the team will send you a secure checkout link.",
        },
      ],
    },
  },
  {
    id: "ecommerce-store",
    name: "Store helper",
    category: "E-commerce",
    description:
      "Answer shipping, returns and sizing questions, and help shoppers find the right item.",
    highlights: [
      "Shipping, returns and sizing answers",
      "Order status and tracking guidance",
      "Captures questions for follow-up",
    ],
    tags: ["shipping", "returns", "orders"],
    keywords: ["shop", "store", "retail", "sizing", "shipping", "returns", "basket", "order tracking", "clothes"],
    config: {
      name: "Store assistant",
      goal: "Help shoppers find products, answer shipping and return questions and capture contact details when a human is needed.",
      tone: "friendly",
      greeting: "Hi! Looking for a product or need help with an order? I'm happy to help.",
      conversationQuestions: [
        "Are you shopping for a product or asking about an existing order?",
        "Do you have an order number handy?",
        "What is the best email address to follow up with you?",
      ],
      knowledgeBase:
        "Add shipping times and costs, return and exchange rules, size guides and how customers can track an order.",
      faqs: [
        {
          question: "What is your return policy?",
          answer: "You can return unused items within 30 days of delivery. Reply with your order number to start a return.",
        },
        {
          question: "How long does delivery take?",
          answer: "Standard delivery takes 3–5 business days. Tracking is emailed as soon as the order ships.",
        },
      ],
    },
  },
  {
    id: "agency-intake",
    name: "Agency project intake",
    category: "Agency",
    description:
      "Turn a vague enquiry into a clear brief with scope, budget and timeline before a call.",
    highlights: [
      "Collects scope and objectives",
      "Qualifies budget and timeline",
      "Sends a tidy brief to your inbox",
    ],
    tags: ["intake", "brief", "services"],
    keywords: ["brief", "scope", "budget", "timeline", "creative agency", "marketing agency", "project request", "discovery call"],
    config: {
      name: "Project intake assistant",
      goal: "Collect a concise project brief — objectives, scope, budget range and deadline — and capture contact details for a proposal.",
      tone: "professional",
      greeting:
        "Hi! Tell me a little about your project and I'll collect the details we need to prepare a proposal.",
      conversationQuestions: [
        "What are you trying to build or improve?",
        "Do you have a budget range and target deadline in mind?",
        "What is the best email address for the proposal?",
      ],
      knowledgeBase:
        "Describe your services, typical project packages and starting prices, and the industries you work with.",
      faqs: [
        {
          question: "How soon can we start?",
          answer: "We confirm timelines after the brief. Most new projects start within one to two weeks.",
        },
        {
          question: "How do you price projects?",
          answer: "Fixed-scope packages with a clear quote after the discovery call.",
        },
      ],
    },
  },
  {
    id: "real-estate",
    name: "Property enquiry assistant",
    category: "Real estate",
    description:
      "Qualify property enquiries, capture viewing requests and match buyers to the right listings.",
    highlights: [
      "Captures budget and preferred area",
      "Collects viewing requests",
      "Answers listing questions",
    ],
    tags: ["listings", "viewings", "buyers"],
    keywords: ["property", "listings", "viewings", "realtor", "estate agent", "houses", "apartments", "rental"],
    config: {
      name: "Property assistant",
      goal: "Understand what the buyer is looking for, answer questions about available listings and capture details to arrange a viewing.",
      tone: "professional",
      greeting: "Hi! Are you looking to buy, rent or book a viewing? I can help with all three.",
      conversationQuestions: [
        "Which area and property type are you interested in?",
        "What is your budget range?",
        "What is the best email and phone number to arrange a viewing?",
      ],
      knowledgeBase:
        "List your active properties (area, bedrooms, price, availability) and your viewing hours.",
      faqs: [
        {
          question: "How do I book a viewing?",
          answer: "Share the property you're interested in and the team will confirm a viewing time by email.",
        },
      ],
    },
  },
  {
    id: "saas-onboarding",
    name: "SaaS onboarding",
    category: "SaaS",
    description:
      "Explain plans, answer setup questions and help new signups reach their first win.",
    highlights: [
      "Explains plans and limits",
      "Answers setup questions",
      "Guides users to the right resource",
    ],
    tags: ["pricing", "onboarding", "plans"],
    keywords: ["onboarding", "activation", "trial signup", "pricing plan", "setup wizard", "churn", "subscription"],
    config: {
      name: "Onboarding assistant",
      goal: "Help new signups understand the product, choose a plan and complete the first setup steps without contacting support.",
      tone: "friendly",
      greeting: "Hey! New here? Ask me anything about plans, setup or how the product works.",
      conversationQuestions: [
        "What are you trying to set up first?",
        "Are you evaluating plans or already on a trial?",
        "What is the best email address for follow-up?",
      ],
      knowledgeBase:
        "Document your plans and limits, key setup steps, integrations and links to your help centre.",
      faqs: [
        {
          question: "Is there a free trial?",
          answer: "Yes — you can try every feature free for 14 days, no card required.",
        },
        {
          question: "Can I change plans later?",
          answer: "You can upgrade or downgrade at any time from your billing settings.",
        },
      ],
    },
  },
  {
    id: "restaurant-reservations",
    name: "Restaurant reservations",
    category: "Hospitality",
    description:
      "Take table requests, answer menu and hours questions and capture large-party enquiries.",
    highlights: [
      "Handles hours, menu and location",
      "Collects date, time and party size",
      "Flags large groups for the team",
    ],
    tags: ["tables", "menu", "hours"],
    keywords: ["bakery", "cafe", "restaurant", "coffee", "pizzeria", "menu", "table booking", "food", "bar", "diner"],
    config: {
      name: "Reservation assistant",
      goal: "Answer questions about the restaurant and collect reservation requests with date, time, party size and contact details.",
      tone: "friendly",
      greeting: "Hi! Welcome — would you like to book a table or ask about our menu?",
      conversationQuestions: [
        "What date and time would you like to book?",
        "How many people will be in your party?",
        "What name and phone number should we use for the reservation?",
      ],
      knowledgeBase:
        "Add opening hours, location, menus, dietary options and your policy for large groups.",
      faqs: [
        {
          question: "Do you take walk-ins?",
          answer: "Yes, subject to availability — we recommend booking for evenings and weekends.",
        },
        {
          question: "Do you cater for dietary requirements?",
          answer: "We have vegetarian, vegan and gluten-free options. Tell us at booking so the kitchen can prepare.",
        },
      ],
    },
  },
  {
    id: "clinic-reception",
    name: "Clinic reception",
    category: "Healthcare",
    description:
      "Collect appointment requests, explain services and route urgent concerns to your team.",
    highlights: [
      "Collects appointment requests",
      "Explains services and preparation",
      "Escalates urgent issues to staff",
    ],
    tags: ["appointments", "patients", "services"],
    keywords: ["dental", "dentist", "doctor", "medical", "patients", "healthcare", "physio", "therapy", "appointment front desk"],
    config: {
      name: "Clinic reception assistant",
      goal: "Help patients find the right service, collect appointment requests with contact details and escalate anything urgent to staff. Never give medical advice.",
      tone: "empathetic",
      greeting: "Hello! I can help you request an appointment or answer questions about our clinic.",
      conversationQuestions: [
        "Which service or practitioner are you looking for?",
        "What days or times work best for you?",
        "What is the best phone number and email to confirm your appointment?",
      ],
      knowledgeBase:
        "Add services offered, practitioner hours, location, insurance or payment details and what patients should bring.",
      faqs: [
        {
          question: "Is this an emergency service?",
          answer: "No. If you have a medical emergency, call your local emergency number immediately.",
        },
        {
          question: "How do I cancel an appointment?",
          answer: "Reply to your confirmation message at least 24 hours before your appointment.",
        },
      ],
    },
  },
  {
    id: "education-admissions",
    name: "Course admissions",
    category: "Education",
    description:
      "Answer questions about courses, fees and dates and collect applications from interested students.",
    highlights: [
      "Explains courses, fees and dates",
      "Collects student interest details",
      "Answers enrolment questions",
    ],
    tags: ["courses", "enrolment", "students"],
    keywords: ["school", "college", "university", "courses", "students", "applications", "curriculum", "admission"],
    config: {
      name: "Admissions assistant",
      goal: "Help prospective students understand course options, fees and start dates and capture contact details for an admissions follow-up.",
      tone: "friendly",
      greeting: "Hi! Thinking about studying with us? Ask me about courses, fees or start dates.",
      conversationQuestions: [
        "Which course or subject are you interested in?",
        "Are you looking to start soon or still exploring?",
        "What is the best email address to send the course guide?",
      ],
      knowledgeBase:
        "List the courses, duration, fees, entry requirements and intake dates. Add links to your prospectus or application form.",
      faqs: [
        {
          question: "Do you offer payment plans?",
          answer: "Yes — most courses can be paid in monthly instalments. Ask the team for details.",
        },
        {
          question: "When do courses start?",
          answer: "Intakes run several times a year. Share the course you're interested in and we'll confirm the next start date.",
        },
      ],
    },
  },
];

export function getAgentTemplate(id: string) {
  return AGENT_TEMPLATES.find((template) => template.id === id) ?? null;
}
