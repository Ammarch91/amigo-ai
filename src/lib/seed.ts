/**
 * Idempotent seed script for Amigo AI.
 *
 * Safe to run multiple times:
 *  - Services, pricing packages and settings are upserted by slug/key.
 *  - Sample customers and transactional demo data are only created once
 *    (when no orders exist yet) and never in production unless SEED_SAMPLES=true.
 *
 * Usage: bun run db:seed
 *
 * Sample customer password comes from SEED_CUSTOMER_PASSWORD or a documented
 * demo default. It is demo data only — change or delete these accounts.
 */
import "dotenv/config";
import { randomUUID } from "crypto";
import { eq, isNotNull } from "drizzle-orm";
import { hashPassword } from "better-auth/crypto";
import { db } from "./db";
import {
  services,
  pricingPackages,
  customerProfiles,
  orders,
  orderEvents,
  invoices,
  invoiceItems,
  subscriptions,
  payments,
  projects,
  projectMilestones,
  supportTickets,
  supportMessages,
  notifications,
  settings,
} from "./schema";
import { user, account } from "./schema/auth-schema";

const SAMPLE_PASSWORD = process.env.SEED_CUSTOMER_PASSWORD || "AmigoDemo123!";
const allowSamples = process.env.NODE_ENV !== "production" || process.env.SEED_SAMPLES === "true";

const SERVICE_SEED = [
  {
    slug: "ai-customer-support-chatbots",
    title: "AI Customer Support Chatbots",
    icon: "Headset",
    shortDescription: "24/7 AI agents that resolve customer questions instantly.",
    description:
      "Deploy a support assistant trained on your help center, policies and past tickets. It answers instantly, escalates to humans when needed, and keeps a full transcript trail.",
    deliveryInfo: "Live in 5–10 business days.",
    sortOrder: 10,
  },
  {
    slug: "lead-generation",
    title: "Lead Generation Automation",
    icon: "Target",
    shortDescription: "Qualify and route inbound leads automatically.",
    description:
      "Capture leads from forms, chat and ads, score them with AI, and push the best ones to your CRM or sales team with enriched context.",
    deliveryInfo: "Live in 7–12 business days.",
    sortOrder: 20,
  },
  {
    slug: "appointment-booking",
    title: "Appointment Booking Agents",
    icon: "CalendarClock",
    shortDescription: "Let customers book, reschedule and confirm automatically.",
    description:
      "An AI booking assistant that checks your calendar, books appointments, sends reminders and reduces no-shows.",
    deliveryInfo: "Live in 5–8 business days.",
    sortOrder: 30,
  },
  {
    slug: "ecommerce-assistants",
    title: "E-commerce AI Assistants",
    icon: "ShoppingBag",
    shortDescription: "Product discovery, order status and recovery flows.",
    description:
      "Help shoppers find products, track orders and recover abandoned carts with an assistant wired into your storefront.",
    deliveryInfo: "Live in 7–10 business days.",
    sortOrder: 40,
  },
  {
    slug: "custom-chatbot-development",
    title: "Custom Chatbot Development",
    icon: "Bot",
    shortDescription: "Bespoke conversational experiences built around your business.",
    description:
      "Fully custom chatbot with your brand voice, integrations, guardrails and analytics.",
    deliveryInfo: "Delivered in 2–4 weeks.",
    sortOrder: 50,
  },
  {
    slug: "workflow-automation",
    title: "Workflow Automation",
    icon: "Workflow",
    shortDescription: "Connect tools and remove repetitive manual work.",
    description:
      "Map your processes and automate approvals, handoffs, data entry and notifications across your stack.",
    deliveryInfo: "Delivered in 1–3 weeks.",
    sortOrder: 60,
  },
  {
    slug: "crm-automation",
    title: "CRM Automation",
    icon: "Database",
    shortDescription: "Keep your CRM clean and your pipeline moving.",
    description:
      "Automated enrichment, lead assignment, follow-ups and pipeline hygiene for HubSpot, Salesforce, Pipedrive and more.",
    deliveryInfo: "Delivered in 7–14 days.",
    sortOrder: 70,
  },
  {
    slug: "email-automation",
    title: "Email Automation",
    icon: "Mail",
    shortDescription: "Personalised sequences that reply and follow up for you.",
    description:
      "AI-written, human-approved email flows for onboarding, follow-ups and win-back campaigns.",
    deliveryInfo: "Delivered in 5–10 days.",
    sortOrder: 80,
  },
  {
    slug: "custom-integrations",
    title: "Custom Integrations",
    icon: "Plug",
    shortDescription: "Make any two tools talk to each other, reliably.",
    description:
      "Custom connectors and middleware for tools that don't have an official integration.",
    deliveryInfo: "Delivered in 1–3 weeks.",
    sortOrder: 90,
  },
  {
    slug: "ongoing-management",
    title: "Ongoing AI Management",
    icon: "Settings2",
    shortDescription: "Continuous tuning, monitoring and improvements.",
    description:
      "Monthly management of your AI agents: prompt tuning, quality monitoring, new intents and reporting.",
    deliveryInfo: "Starts within 3 business days.",
    sortOrder: 100,
  },
];

const PACKAGE_SEED = [
  {
    slug: "starter",
    name: "Starter",
    tagline: "For small teams getting started with AI.",
    description: "Everything you need to launch your first AI assistant.",
    monthlyPriceCents: 2900,
    yearlyPriceCents: 29000,
    setupPriceCents: 0,
    features: [
      "1 AI assistant",
      "500 conversations per month",
      "Trained on your website and documents",
      "Lead capture with email notifications",
      "Lead export (CSV)",
      "Google Calendar booking",
      "Email support",
    ],
    limitations: [],
    deliveryDays: 7,
    isFeatured: false,
    sortOrder: 10,
    maxAssistants: 1,
    monthlyConversations: 500,
    maxWebhooks: 0,
    featureLeadExport: true,
    featureCalendarBooking: true,
    featureGmailSheets: false,
    featureWebhooks: false,
    featureWhiteLabel: false,
    featureCustomDomain: false,
    featureAdvancedAnalytics: false,
    featureAccountManager: false,
    featureWorkflows: false,
    featureWorkflowLlm: false,
    featureLeadRescue: false,
    leadRescueMaxLeads: 0,
    maxWorkflows: 0,
    maxWorkflowNodes: 0,
    monthlyWorkflowRuns: 0,
    analyticsWindowDays: 0,
    monthlyReportEmails: 0,
    maxCustomDomains: 0,
  },
  {
    slug: "growth",
    name: "Growth",
    tagline: "For growing teams automating leads and bookings.",
    description:
      "More conversations, qualified leads, workflow automation and analytics for growing teams.",
    monthlyPriceCents: 7900,
    yearlyPriceCents: 79000,
    setupPriceCents: 0,
    features: [
      "Everything in Starter",
      "Up to 3 AI assistants",
      "2,500 conversations per month",
      "Lead qualification and routing",
      "Lead Rescue email follow-ups (up to 100 leads/month)",
      "Gmail, Google Sheets and webhooks",
      "Visual workflow builder (2 workflows, up to 3 nodes, 250 runs/month)",
      "Advanced analytics (30-day window, 1 emailed report/month)",
      "Custom domain (1 domain, Amigo branding stays)",
      "Priority support",
    ],
    limitations: [],
    deliveryDays: 10,
    isFeatured: true,
    sortOrder: 20,
    maxAssistants: 3,
    monthlyConversations: 2500,
    maxWebhooks: 5,
    featureLeadExport: true,
    featureCalendarBooking: true,
    featureGmailSheets: true,
    featureWebhooks: true,
    featureWhiteLabel: false,
    featureCustomDomain: true,
    featureAdvancedAnalytics: true,
    featureAccountManager: false,
    featureWorkflows: true,
    featureWorkflowLlm: false,
    featureLeadRescue: true,
    leadRescueMaxLeads: 100,
    maxWorkflows: 2,
    maxWorkflowNodes: 3,
    monthlyWorkflowRuns: 250,
    analyticsWindowDays: 30,
    monthlyReportEmails: 1,
    maxCustomDomains: 1,
  },
  {
    slug: "scale",
    name: "Scale",
    tagline: "For established teams running multiple journeys.",
    description: "Unlimited assistants, white-label branding and visual workflow automation.",
    monthlyPriceCents: 19900,
    yearlyPriceCents: 199000,
    setupPriceCents: 0,
    features: [
      "Everything in Growth",
      "Unlimited AI assistants",
      "10,000 conversations per month",
      "Lead Rescue email follow-ups (up to 1,000 leads/month)",
      "Custom integrations",
      "Visual workflow builder with drag-and-drop canvas",
      "Workflow triggers, conditions, LLM steps, HTTP requests and email alerts",
      "Workflow test runs and execution history",
      "White-label branding and custom domain",
      "Advanced analytics and reporting",
      "Dedicated account manager",
    ],
    limitations: [],
    deliveryDays: 14,
    isFeatured: false,
    sortOrder: 30,
    maxAssistants: null,
    monthlyConversations: 10000,
    maxWebhooks: null,
    featureLeadExport: true,
    featureCalendarBooking: true,
    featureGmailSheets: true,
    featureWebhooks: true,
    featureWhiteLabel: true,
    featureCustomDomain: true,
    featureAdvancedAnalytics: true,
    featureAccountManager: true,
    featureWorkflows: true,
    featureWorkflowLlm: true,
    featureLeadRescue: true,
    leadRescueMaxLeads: 1000,
    maxWorkflows: null,
    maxWorkflowNodes: null,
    monthlyWorkflowRuns: null,
    analyticsWindowDays: null,
    monthlyReportEmails: null,
    maxCustomDomains: null,
  },
];

function daysAgo(n: number) {
  return new Date(Date.now() - n * 24 * 60 * 60 * 1000);
}
function dateStr(d: Date) {
  return d.toISOString().slice(0, 10);
}

async function seedServicesAndPackages() {
  const serviceIds = new Map<string, number>();
  for (const s of SERVICE_SEED) {
    const [row] = await db
      .insert(services)
      .values({
        slug: s.slug,
        title: s.title,
        icon: s.icon,
        shortDescription: s.shortDescription,
        description: s.description,
        deliveryInfo: s.deliveryInfo,
        sortOrder: s.sortOrder,
        isPublished: true,
      })
      .onConflictDoUpdate({
        target: services.slug,
        set: {
          title: s.title,
          icon: s.icon,
          shortDescription: s.shortDescription,
          description: s.description,
          deliveryInfo: s.deliveryInfo,
          sortOrder: s.sortOrder,
          updatedAt: new Date(),
        },
      })
      .returning({ id: services.id });
    if (row) serviceIds.set(s.slug, row.id);
  }

  const packageIds = new Map<string, number>();
  for (const p of PACKAGE_SEED) {
    const [row] = await db
      .insert(pricingPackages)
      .values({
        serviceId: null,
        name: p.name,
        slug: p.slug,
        tagline: p.tagline,
        description: p.description,
        billingType: "recurring",
        setupPriceCents: p.setupPriceCents,
        priceCents: p.monthlyPriceCents,
        monthlyPriceCents: p.monthlyPriceCents,
        yearlyPriceCents: p.yearlyPriceCents,
        billingInterval: "month",
        currency: "USD",
        features: p.features,
        limitations: p.limitations,
        maxAssistants: p.maxAssistants,
        monthlyConversations: p.monthlyConversations,
        maxWebhooks: p.maxWebhooks,
        featureLeadExport: p.featureLeadExport,
        featureCalendarBooking: p.featureCalendarBooking,
        featureGmailSheets: p.featureGmailSheets,
        featureWebhooks: p.featureWebhooks,
        featureWhiteLabel: p.featureWhiteLabel,
        featureCustomDomain: p.featureCustomDomain,
        featureAdvancedAnalytics: p.featureAdvancedAnalytics,
        featureAccountManager: p.featureAccountManager,
        featureWorkflows: p.featureWorkflows,
        featureWorkflowLlm: p.featureWorkflowLlm,
        featureLeadRescue: p.featureLeadRescue,
        leadRescueMaxLeads: p.leadRescueMaxLeads,
        maxWorkflows: p.maxWorkflows,
        maxWorkflowNodes: p.maxWorkflowNodes,
        monthlyWorkflowRuns: p.monthlyWorkflowRuns,
        analyticsWindowDays: p.analyticsWindowDays,
        monthlyReportEmails: p.monthlyReportEmails,
        maxCustomDomains: p.maxCustomDomains,
        deliveryDays: p.deliveryDays,
        isPublished: true,
        isFeatured: p.isFeatured,
        sortOrder: p.sortOrder,
      })
      .onConflictDoUpdate({
        target: pricingPackages.slug,
        set: {
          serviceId: null,
          name: p.name,
          tagline: p.tagline,
          description: p.description,
          billingType: "recurring",
          setupPriceCents: p.setupPriceCents,
          priceCents: p.monthlyPriceCents,
          monthlyPriceCents: p.monthlyPriceCents,
          yearlyPriceCents: p.yearlyPriceCents,
          billingInterval: "month",
          features: p.features,
          limitations: p.limitations,
          maxAssistants: p.maxAssistants,
          monthlyConversations: p.monthlyConversations,
          maxWebhooks: p.maxWebhooks,
          featureLeadExport: p.featureLeadExport,
          featureCalendarBooking: p.featureCalendarBooking,
          featureGmailSheets: p.featureGmailSheets,
          featureWebhooks: p.featureWebhooks,
          featureWhiteLabel: p.featureWhiteLabel,
          featureCustomDomain: p.featureCustomDomain,
          featureAdvancedAnalytics: p.featureAdvancedAnalytics,
          featureAccountManager: p.featureAccountManager,
          featureWorkflows: p.featureWorkflows,
          featureWorkflowLlm: p.featureWorkflowLlm,
          featureLeadRescue: p.featureLeadRescue,
          leadRescueMaxLeads: p.leadRescueMaxLeads,
          maxWorkflows: p.maxWorkflows,
          maxWorkflowNodes: p.maxWorkflowNodes,
          monthlyWorkflowRuns: p.monthlyWorkflowRuns,
          analyticsWindowDays: p.analyticsWindowDays,
          monthlyReportEmails: p.monthlyReportEmails,
          maxCustomDomains: p.maxCustomDomains,
          deliveryDays: p.deliveryDays,
          isPublished: true,
          isFeatured: p.isFeatured,
          sortOrder: p.sortOrder,
          updatedAt: new Date(),
        },
      })
      .returning({ id: pricingPackages.id });
    if (row) packageIds.set(p.slug, row.id);
  }

  // Keep legacy service-specific packages for order history, but hide them
  // from the public pricing pages and the pricing manager.
  await db
    .update(pricingPackages)
    .set({ isPublished: false, updatedAt: new Date() })
    .where(isNotNull(pricingPackages.serviceId));

  return { serviceIds, packageIds };
}

async function seedSettings() {
  const rows = [
    {
      key: "business",
      value: {
        businessName: "Amigo AI",
        legalName: "Amigo AI",
        email: "hello@amigo.ai",
        phone: "",
        website: "https://amigo.ai",
        address: "",
        defaultCurrency: "USD",
        taxEnabled: false,
        taxRateBps: 0,
        invoicePrefix: "AM",
        invoiceTerms: "Payment is collected automatically through Stripe. Subscriptions renew each billing period until cancelled.",
        orderPrefix: "AM",
      },
    },
    {
      key: "email",
      value: {
        enabled: false,
        provider: "console",
        fromAddress: "",
      },
    },
  ];
  for (const row of rows) {
    await db
      .insert(settings)
      .values(row)
      .onConflictDoNothing({ target: settings.key });
  }
}

type SeededUser = { id: string; name: string; email: string; businessName: string; country: string };

async function ensureCustomer(input: SeededUser): Promise<string> {
  const existing = await db.select({ id: user.id }).from(user).where(eq(user.email, input.email)).limit(1);
  if (existing[0]) return existing[0].id;

  const id = randomUUID();
  const hashed = await hashPassword(SAMPLE_PASSWORD);
  await db.insert(user).values({
    id,
    name: input.name,
    email: input.email,
    emailVerified: true,
    role: "customer",
  });
  await db.insert(account).values({
    id: randomUUID(),
    accountId: id,
    providerId: "credential",
    userId: id,
    password: hashed,
  });
  await db.insert(customerProfiles).values({
    userId: id,
    businessName: input.businessName,
    country: input.country,
    accountStatus: "active",
  });
  return id;
}

async function seedSampleData(ids: { serviceIds: Map<string, number>; packageIds: Map<string, number> }) {
  const existingOrder = await db.select({ id: orders.id }).from(orders).limit(1);
  if (existingOrder[0]) {
    console.info("Seed: orders already exist — skipping sample transactional data.");
    return;
  }
  if (!allowSamples) {
    console.info("Seed: production detected and SEED_SAMPLES is not enabled — skipping sample data.");
    return;
  }

  const alice = await ensureCustomer({
    id: "",
    name: "Alice Morgan",
    email: "alice@example.com",
    businessName: "Acme Co",
    country: "United States",
  });
  const bob = await ensureCustomer({
    id: "",
    name: "Bob Chen",
    email: "bob@example.com",
    businessName: "Bloom Boutique",
    country: "Singapore",
  });
  const carol = await ensureCustomer({
    id: "",
    name: "Carol Diaz",
    email: "carol@example.com",
    businessName: "Cedar Clinic",
    country: "Spain",
  });

  const growthPkg = ids.packageIds.get("growth");
  const starterPkg = ids.packageIds.get("starter");
  const scalePkg = ids.packageIds.get("scale");

  const leadService = ids.serviceIds.get("lead-generation");
  const supportService = ids.serviceIds.get("ai-customer-support-chatbots");
  const customService = ids.serviceIds.get("custom-chatbot-development");
  const workflowService = ids.serviceIds.get("workflow-automation");

  // ---------- Order 1: Alice / Growth (recurring, completed) ----------
  const [order1] = await db
    .insert(orders)
    .values({
      orderNumber: "BF-2026-90001",
      userId: alice,
      guestEmail: "alice@example.com",
      customerName: "Alice Morgan",
      businessName: "Acme Co",
      country: "United States",
      serviceId: leadService ?? null,
      packageId: growthPkg ?? null,
      paymentType: "recurring",
      setupAmountCents: 7900,
      recurringAmountCents: 7900,
      billingInterval: "month",
      currency: "USD",
      requirements: "We want AI lead qualification wired into HubSpot with routing to two sales reps.",
      status: "completed",
      confirmedAmountCents: 7900,
      createdAt: daysAgo(40),
    })
    .returning({ id: orders.id });

  await db.insert(invoices).values({
    invoiceNumber: "BF-INV-2026-90001",
    userId: alice,
    orderId: order1!.id,
    status: "paid",
    currency: "USD",
    billingName: "Acme Co",
    billingEmail: "alice@example.com",
    issueDate: dateStr(daysAgo(39)),
    dueDate: dateStr(daysAgo(32)),
    subtotalCents: 7900,
    totalCents: 7900,
    notes: "First month for Growth plan.",
    paidAt: daysAgo(34),
    createdAt: daysAgo(39),
  });

  await db
    .insert(payments)
    .values({
      transactionId: "TXN-SEED-0001",
      orderId: order1!.id,
      userId: alice,
      amountCents: 7900,
      currency: "USD",
      provider: "stripe",
      paymentType: "recurring",
      paymentReference: "BF-900001",
      status: "paid",
      verificationSource: "stripe_webhook",
      notes: "Seeded sample payment.",
      paidAt: daysAgo(34),
      createdAt: daysAgo(34),
    })
    .onConflictDoNothing();

  const [sub1] = await db
    .insert(subscriptions)
    .values({
      subscriptionNumber: "BF-SUB-2026-90001",
      userId: alice,
      orderId: order1!.id,
      packageId: growthPkg ?? null,
      serviceId: leadService ?? null,
      amountCents: 7900,
      currency: "USD",
      billingInterval: "month",
      collectionMode: "stripe",
      status: "active",
      startDate: dateStr(daysAgo(34)),
      lastBilledDate: dateStr(daysAgo(4)),
      nextBillingDate: dateStr(daysAgo(-26)),
      createdAt: daysAgo(34),
    })
    .returning({ id: subscriptions.id });

  await db.insert(invoices).values({
    invoiceNumber: "BF-INV-2026-90002",
    userId: alice,
    orderId: order1!.id,
    subscriptionId: sub1!.id,
    status: "paid",
    currency: "USD",
    billingName: "Acme Co",
    billingEmail: "alice@example.com",
    issueDate: dateStr(daysAgo(6)),
    dueDate: dateStr(daysAgo(1)),
    subtotalCents: 7900,
    totalCents: 7900,
    notes: "Monthly subscription — billed automatically through Stripe.",
    paidAt: daysAgo(3),
    createdAt: daysAgo(6),
  });

  await db
    .insert(payments)
    .values({
      transactionId: "TXN-SEED-0002",
      orderId: order1!.id,
      subscriptionId: sub1!.id,
      userId: alice,
      amountCents: 7900,
      currency: "USD",
      provider: "stripe",
      paymentType: "recurring",
      paymentReference: "BF-900002",
      status: "paid",
      verificationSource: "stripe_webhook",
      notes: "Seeded sample recurring payment.",
      paidAt: daysAgo(3),
      createdAt: daysAgo(3),
    })
    .onConflictDoNothing();

  // ---------- Order 2: Bob / Starter (recurring, outstanding invoice) ----------
  const [order2] = await db
    .insert(orders)
    .values({
      orderNumber: "BF-2026-90002",
      userId: bob,
      guestEmail: "bob@example.com",
      customerName: "Bob Chen",
      businessName: "Bloom Boutique",
      country: "Singapore",
      serviceId: supportService ?? null,
      packageId: starterPkg ?? null,
      paymentType: "recurring",
      setupAmountCents: 2900,
      recurringAmountCents: 2900,
      billingInterval: "month",
      currency: "USD",
      requirements: "Support chatbot for our product pages, trained on shipping and returns policy.",
      status: "in_progress",
      confirmedAmountCents: 2900,
      createdAt: daysAgo(9),
    })
    .returning({ id: orders.id });

  const [invoice2] = await db
    .insert(invoices)
    .values({
      invoiceNumber: "BF-INV-2026-90003",
      userId: bob,
      orderId: order2!.id,
      status: "sent",
      currency: "USD",
      billingName: "Bloom Boutique",
      billingEmail: "bob@example.com",
      issueDate: dateStr(daysAgo(7)),
      dueDate: dateStr(daysAgo(-7)),
      subtotalCents: 2900,
      totalCents: 2900,
      notes: "First month for Starter plan.",
      createdAt: daysAgo(7),
    })
    .returning({ id: invoices.id });

  await db
    .insert(payments)
    .values({
      transactionId: "TXN-SEED-0003",
      orderId: order2!.id,
      invoiceId: invoice2!.id,
      userId: bob,
      amountCents: 2900,
      currency: "USD",
      provider: "stripe",
      paymentType: "recurring",
      paymentReference: "BF-900003",
      status: "failed",
      notes: "Seeded sample — the card charge failed.",
      createdAt: daysAgo(2),
    })
    .onConflictDoNothing();

  // ---------- Order 3: Carol / Scale (annual, completed) ----------
  const [order3] = await db
    .insert(orders)
    .values({
      orderNumber: "BF-2026-90003",
      userId: carol,
      guestEmail: "carol@example.com",
      customerName: "Carol Diaz",
      businessName: "Cedar Clinic",
      country: "Spain",
      serviceId: customService ?? null,
      packageId: scalePkg ?? null,
      paymentType: "recurring",
      setupAmountCents: 199000,
      recurringAmountCents: 199000,
      billingInterval: "year",
      currency: "USD",
      requirements: "Appointment booking chatbot for a dental clinic, Spanish and English.",
      status: "completed",
      confirmedAmountCents: 199000,
      createdAt: daysAgo(60),
    })
    .returning({ id: orders.id });

  const [invoice3] = await db
    .insert(invoices)
    .values({
      invoiceNumber: "BF-INV-2026-90004",
      userId: carol,
      orderId: order3!.id,
      status: "paid",
      currency: "USD",
      billingName: "Cedar Clinic",
      billingEmail: "carol@example.com",
      issueDate: dateStr(daysAgo(58)),
      dueDate: dateStr(daysAgo(51)),
      subtotalCents: 199000,
      totalCents: 199000,
      notes: "Annual Scale plan.",
      paidAt: daysAgo(55),
      createdAt: daysAgo(58),
    })
    .returning({ id: invoices.id });

  await db.insert(invoiceItems).values({
    invoiceId: invoice3!.id,
    description: "Scale plan — annual billing",
    quantity: 1,
    unitPriceCents: 199000,
    amountCents: 199000,
    serviceId: customService ?? null,
    packageId: scalePkg ?? null,
  });

  await db
    .insert(payments)
    .values({
      transactionId: "TXN-SEED-0004",
      orderId: order3!.id,
      invoiceId: invoice3!.id,
      userId: carol,
      amountCents: 199000,
      currency: "USD",
      provider: "stripe",
      paymentType: "recurring",
      paymentReference: "BF-900004",
      status: "paid",
      verificationSource: "stripe_webhook",
      notes: "Seeded sample payment.",
      paidAt: daysAgo(55),
      createdAt: daysAgo(55),
    })
    .onConflictDoNothing();

  // ---------- Order 4: Alice / Growth (awaiting payment) ----------
  const [order4] = await db
    .insert(orders)
    .values({
      orderNumber: "BF-2026-90004",
      userId: alice,
      guestEmail: "alice@example.com",
      customerName: "Alice Morgan",
      businessName: "Acme Co",
      country: "United States",
      serviceId: workflowService ?? null,
      packageId: growthPkg ?? null,
      paymentType: "recurring",
      setupAmountCents: 7900,
      recurringAmountCents: 7900,
      billingInterval: "month",
      currency: "USD",
      requirements: "Automate invoice approvals between finance and ops.",
      status: "awaiting_payment",
      confirmedAmountCents: 7900,
      createdAt: daysAgo(4),
    })
    .returning({ id: orders.id });

  await db
    .insert(invoices)
    .values({
      invoiceNumber: "BF-INV-2026-90005",
      userId: alice,
      orderId: order4!.id,
      status: "sent",
      currency: "USD",
      billingName: "Acme Co",
      billingEmail: "alice@example.com",
      issueDate: dateStr(daysAgo(3)),
      dueDate: dateStr(daysAgo(-11)),
      subtotalCents: 7900,
      totalCents: 7900,
      notes: "Monthly Growth plan.",
      createdAt: daysAgo(3),
    });

  // ---------- Order 5: Guest / custom quote ----------
  await db.insert(orders).values({
    orderNumber: "BF-2026-90005",
    guestEmail: "dave@example.com",
    customerName: "Dave Patel",
    businessName: "Northwind Logistics",
    country: "United Kingdom",
    serviceId: workflowService ?? null,
    packageId: null,
    paymentType: "custom_quote",
    setupAmountCents: 0,
    recurringAmountCents: 0,
    currency: "USD",
    requirements: "We need a large multi-team workflow automation across three warehouses.",
    status: "under_review",
    createdAt: daysAgo(1),
  });

  // order events
  await db.insert(orderEvents).values([
    { orderId: order1!.id, actorRole: "customer", type: "order_created", toStatus: "new", message: "Order submitted.", createdAt: daysAgo(40) },
    { orderId: order1!.id, actorRole: "admin", type: "status_changed", fromStatus: "new", toStatus: "completed", message: "Delivered and live.", createdAt: daysAgo(30) },
    { orderId: order2!.id, actorRole: "customer", type: "order_created", toStatus: "new", message: "Order submitted.", createdAt: daysAgo(9) },
    { orderId: order2!.id, actorRole: "admin", type: "status_changed", fromStatus: "new", toStatus: "in_progress", message: "Building the assistant.", createdAt: daysAgo(6) },
    { orderId: order3!.id, actorRole: "customer", type: "order_created", toStatus: "new", message: "Order submitted.", createdAt: daysAgo(60) },
    { orderId: order3!.id, actorRole: "admin", type: "status_changed", fromStatus: "new", toStatus: "completed", message: "Launched in ES/EN.", createdAt: daysAgo(50) },
  ]);

  // ---------- Projects ----------
  const [project1] = await db
    .insert(projects)
    .values({
      title: "Acme AI lead qualification",
      description: "HubSpot lead scoring and routing for Acme's sales team.",
      customerId: alice,
      orderId: order1!.id,
      serviceId: leadService ?? null,
      status: "completed",
      progress: 100,
      deadline: dateStr(daysAgo(30)),
      createdAt: daysAgo(38),
    })
    .returning({ id: projects.id });

  await db.insert(projectMilestones).values([
    { projectId: project1!.id, title: "Discovery & process mapping", status: "completed", sortOrder: 10, completedAt: daysAgo(36) },
    { projectId: project1!.id, title: "HubSpot integration", status: "completed", sortOrder: 20, completedAt: daysAgo(33) },
    { projectId: project1!.id, title: "Go-live & training", status: "completed", sortOrder: 30, completedAt: daysAgo(30) },
  ]);

  const [project2] = await db
    .insert(projects)
    .values({
      title: "Bloom Boutique support assistant",
      description: "Support chatbot for shipping and returns questions.",
      customerId: bob,
      orderId: order2!.id,
      serviceId: supportService ?? null,
      status: "in_progress",
      progress: 45,
      deadline: dateStr(daysAgo(-10)),
      createdAt: daysAgo(8),
    })
    .returning({ id: projects.id });

  await db.insert(projectMilestones).values([
    { projectId: project2!.id, title: "Knowledge base ingestion", status: "completed", sortOrder: 10, completedAt: daysAgo(5) },
    { projectId: project2!.id, title: "Assistant build", status: "in_progress", sortOrder: 20 },
    { projectId: project2!.id, title: "Testing & handover", status: "pending", sortOrder: 30 },
  ]);

  // ---------- Support tickets ----------
  const [ticket1] = await db
    .insert(supportTickets)
    .values({
      ticketNumber: "BF-TKT-90001",
      userId: bob,
      subject: "Can the assistant handle order tracking?",
      category: "feature",
      status: "open",
      priority: "normal",
      createdAt: daysAgo(2),
      updatedAt: daysAgo(2),
    })
    .returning({ id: supportTickets.id });

  await db.insert(supportMessages).values({
    ticketId: ticket1!.id,
    authorId: bob,
    authorRole: "customer",
    body: "Hi! We'd love the assistant to look up order status for customers. Is that possible in the Starter plan?",
    createdAt: daysAgo(2),
  });

  const [ticket2] = await db
    .insert(supportTickets)
    .values({
      ticketNumber: "BF-TKT-90002",
      userId: carol,
      subject: "Add Spanish fallback responses",
      category: "general",
      status: "resolved",
      priority: "normal",
      createdAt: daysAgo(45),
      updatedAt: daysAgo(44),
    })
    .returning({ id: supportTickets.id });

  await db.insert(supportMessages).values([
    { ticketId: ticket2!.id, authorId: carol, authorRole: "customer", body: "Could the bot fall back to Spanish when it doesn't understand?", createdAt: daysAgo(45) },
    { ticketId: ticket2!.id, authorRole: "admin", body: "Done — we added a Spanish fallback and tested it. Let us know if you notice anything off.", createdAt: daysAgo(44) },
  ]);

  // ---------- Notifications ----------
  await db.insert(notifications).values([
    {
      audience: "admin",
      type: "order_created",
      title: "New order BF-2026-90005",
      body: "Dave Patel requested a custom quote for Northwind Logistics.",
      link: "/admin/orders",
      createdAt: daysAgo(1),
    },
    {
      audience: "admin",
      type: "payment_failed",
      title: "Payment failed",
      body: "The card charge for invoice BF-INV-2026-90003 failed. Stripe will retry automatically.",
      link: "/admin/payments",
      createdAt: daysAgo(2),
    },
    {
      userId: bob,
      audience: "customer",
      type: "support_reply",
      title: "Support replied to BF-TKT-90001",
      body: "Can the assistant handle order tracking?",
      link: "/dashboard/support",
      createdAt: daysAgo(1),
    },
    {
      userId: alice,
      audience: "customer",
      type: "invoice_paid",
      title: "Payment received for BF-INV-2026-90002",
      body: "Thanks! Your subscription invoice is marked paid.",
      link: "/dashboard/invoices",
      readAt: daysAgo(2),
      createdAt: daysAgo(3),
    },
  ]);

  console.info(`Seed: sample customers created (login password: ${SAMPLE_PASSWORD}).`);
}

async function main() {
  console.info("Seeding Amigo AI…");
  const ids = await seedServicesAndPackages();
  await seedSettings();
  await seedSampleData(ids);
  console.info("Seed complete.");
  process.exit(0);
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
