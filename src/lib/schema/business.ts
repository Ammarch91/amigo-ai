import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import type { ChatDesign } from "../chat-design";
import type { WorkflowGraph } from "../workflow-types";

export const services = pgTable(
  "services",
  {
    id: serial("id").primaryKey(),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    shortDescription: text("short_description").notNull().default(""),
    description: text("description").notNull().default(""),
    icon: text("icon").notNull().default("Bot"),
    imageUrl: text("image_url"),
    deliveryInfo: text("delivery_info").notNull().default(""),
    allowCustomQuote: boolean("allow_custom_quote").notNull().default(true),
    isPublished: boolean("is_published").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("services_slug_idx").on(t.slug)],
);

export const pricingPackages = pgTable(
  "pricing_packages",
  {
    id: serial("id").primaryKey(),
    serviceId: integer("service_id").references(() => services.id, {
      onDelete: "cascade",
    }),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    tagline: text("tagline").notNull().default(""),
    description: text("description").notNull().default(""),
    billingType: text("billing_type").notNull().default("one_time"),
    setupPriceCents: integer("setup_price_cents").notNull().default(0),
    priceCents: integer("price_cents").notNull().default(0),
    monthlyPriceCents: integer("monthly_price_cents").notNull().default(0),
    yearlyPriceCents: integer("yearly_price_cents").notNull().default(0),
    billingInterval: text("billing_interval"),
    currency: text("currency").notNull().default("USD"),
    features: jsonb("features").$type<string[]>().notNull().default([]),
    limitations: jsonb("limitations").$type<string[]>().notNull().default([]),
    maxAssistants: integer("max_assistants"),
    monthlyConversations: integer("monthly_conversations"),
    maxWebhooks: integer("max_webhooks"),
    featureLeadExport: boolean("feature_lead_export").notNull().default(false),
    featureCalendarBooking: boolean("feature_calendar_booking").notNull().default(false),
    featureGmailSheets: boolean("feature_gmail_sheets").notNull().default(false),
    featureWebhooks: boolean("feature_webhooks").notNull().default(false),
    featureWhiteLabel: boolean("feature_white_label").notNull().default(false),
    featureCustomDomain: boolean("feature_custom_domain").notNull().default(false),
    featureAdvancedAnalytics: boolean("feature_advanced_analytics").notNull().default(false),
    featureAccountManager: boolean("feature_account_manager").notNull().default(false),
    featureWorkflows: boolean("feature_workflows").notNull().default(false),
    featureWorkflowLlm: boolean("feature_workflow_llm").notNull().default(false),
    featureLeadRescue: boolean("feature_lead_rescue").notNull().default(false),
    leadRescueMaxLeads: integer("lead_rescue_max_leads"),
    maxWorkflows: integer("max_workflows"),
    maxWorkflowNodes: integer("max_workflow_nodes"),
    monthlyWorkflowRuns: integer("monthly_workflow_runs"),
    analyticsWindowDays: integer("analytics_window_days"),
    monthlyReportEmails: integer("monthly_report_emails"),
    maxCustomDomains: integer("max_custom_domains"),
    deliveryDays: integer("delivery_days"),
    isPublished: boolean("is_published").notNull().default(true),
    isFeatured: boolean("is_featured").notNull().default(false),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("pricing_packages_slug_idx").on(t.slug)],
);

export const customerProfiles = pgTable(
  "customer_profiles",
  {
    id: serial("id").primaryKey(),
    userId: text("user_id").notNull().unique(),
    businessName: text("business_name"),
    country: text("country"),
    websiteUrl: text("website_url"),
    phone: text("phone"),
    internalNotes: text("internal_notes"),
    accountManagerName: text("account_manager_name").notNull().default(""),
    accountManagerEmail: text("account_manager_email").notNull().default(""),
    accountManagerPhone: text("account_manager_phone").notNull().default(""),
    accountManagerNote: text("account_manager_note").notNull().default(""),
    accountStatus: text("account_status").notNull().default("active"),
    stripeCustomerId: text("stripe_customer_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("customer_profiles_stripe_customer_idx").on(t.stripeCustomerId)],
);

export const orders = pgTable(
  "orders",
  {
    id: serial("id").primaryKey(),
    orderNumber: text("order_number").notNull(),
    userId: text("user_id"),
    guestEmail: text("guest_email").notNull(),
    customerName: text("customer_name").notNull(),
    businessName: text("business_name"),
    country: text("country"),
    websiteUrl: text("website_url"),
    serviceId: integer("service_id").references(() => services.id, {
      onDelete: "set null",
    }),
    packageId: integer("package_id").references(() => pricingPackages.id, {
      onDelete: "set null",
    }),
    paymentType: text("payment_type").notNull().default("one_time"),
    setupAmountCents: integer("setup_amount_cents").notNull().default(0),
    recurringAmountCents: integer("recurring_amount_cents").notNull().default(0),
    billingInterval: text("billing_interval"),
    quotedAmountCents: integer("quoted_amount_cents"),
    currency: text("currency").notNull().default("USD"),
    requirements: text("requirements").notNull().default(""),
    notes: text("notes").notNull().default(""),
    internalNotes: text("internal_notes"),
    status: text("status").notNull().default("new"),
    confirmedAmountCents: integer("confirmed_amount_cents"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("orders_order_number_idx").on(t.orderNumber),
    index("orders_user_idx").on(t.userId),
    index("orders_status_idx").on(t.status),
    index("orders_created_idx").on(t.createdAt),
  ],
);

export const orderEvents = pgTable(
  "order_events",
  {
    id: serial("id").primaryKey(),
    orderId: integer("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    actorId: text("actor_id"),
    actorRole: text("actor_role").notNull().default("system"),
    type: text("type").notNull(),
    fromStatus: text("from_status"),
    toStatus: text("to_status"),
    message: text("message").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("order_events_order_idx").on(t.orderId)],
);

export const invoices = pgTable(
  "invoices",
  {
    id: serial("id").primaryKey(),
    invoiceNumber: text("invoice_number").notNull(),
    userId: text("user_id"),
    orderId: integer("order_id").references(() => orders.id, { onDelete: "set null" }),
    subscriptionId: integer("subscription_id"),
    status: text("status").notNull().default("draft"),
    currency: text("currency").notNull().default("USD"),
    billingName: text("billing_name").notNull().default(""),
    billingEmail: text("billing_email").notNull().default(""),
    billingAddress: text("billing_address").notNull().default(""),
    issueDate: date("issue_date").notNull(),
    dueDate: date("due_date").notNull(),
    subtotalCents: integer("subtotal_cents").notNull().default(0),
    taxRateBps: integer("tax_rate_bps").notNull().default(0),
    taxCents: integer("tax_cents").notNull().default(0),
    totalCents: integer("total_cents").notNull().default(0),
    notes: text("notes").notNull().default(""),
    paymentInstructions: text("payment_instructions").notNull().default(""),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("invoices_number_idx").on(t.invoiceNumber),
    index("invoices_user_idx").on(t.userId),
    index("invoices_status_idx").on(t.status),
  ],
);

export const invoiceItems = pgTable(
  "invoice_items",
  {
    id: serial("id").primaryKey(),
    invoiceId: integer("invoice_id")
      .notNull()
      .references(() => invoices.id, { onDelete: "cascade" }),
    description: text("description").notNull(),
    quantity: integer("quantity").notNull().default(1),
    unitPriceCents: integer("unit_price_cents").notNull().default(0),
    amountCents: integer("amount_cents").notNull().default(0),
    serviceId: integer("service_id").references(() => services.id, { onDelete: "set null" }),
    packageId: integer("package_id").references(() => pricingPackages.id, { onDelete: "set null" }),
  },
  (t) => [index("invoice_items_invoice_idx").on(t.invoiceId)],
);

export const subscriptions = pgTable(
  "subscriptions",
  {
    id: serial("id").primaryKey(),
    subscriptionNumber: text("subscription_number").notNull(),
    userId: text("user_id").notNull(),
    orderId: integer("order_id").references(() => orders.id, { onDelete: "set null" }),
    packageId: integer("package_id").references(() => pricingPackages.id, { onDelete: "set null" }),
    serviceId: integer("service_id").references(() => services.id, { onDelete: "set null" }),
    amountCents: integer("amount_cents").notNull().default(0),
    currency: text("currency").notNull().default("USD"),
    billingInterval: text("billing_interval").notNull().default("month"),
    collectionMode: text("collection_mode").notNull().default("manual_invoiced"),
    status: text("status").notNull().default("active"),
    startDate: date("start_date").notNull(),
    lastBilledDate: date("last_billed_date"),
    nextBillingDate: date("next_billing_date"),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    accessEndsAt: date("access_ends_at"),
    stripeCustomerId: text("stripe_customer_id"),
    stripeSubscriptionId: text("stripe_subscription_id"),
    stripePriceId: text("stripe_price_id"),
    paymentMethodBrand: text("payment_method_brand"),
    paymentMethodLast4: text("payment_method_last4"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("subscriptions_number_idx").on(t.subscriptionNumber),
    uniqueIndex("subscriptions_stripe_sub_idx").on(t.stripeSubscriptionId),
    index("subscriptions_user_idx").on(t.userId),
    index("subscriptions_status_idx").on(t.status),
  ],
);

export const payments = pgTable(
  "payments",
  {
    id: serial("id").primaryKey(),
    transactionId: text("transaction_id").notNull(),
    orderId: integer("order_id").references(() => orders.id, { onDelete: "set null" }),
    invoiceId: integer("invoice_id").references(() => invoices.id, { onDelete: "set null" }),
    subscriptionId: integer("subscription_id").references(() => subscriptions.id, {
      onDelete: "set null",
    }),
    userId: text("user_id"),
    amountCents: integer("amount_cents").notNull().default(0),
    currency: text("currency").notNull().default("USD"),
    provider: text("provider").notNull().default("payoneer"),
    paymentType: text("payment_type").notNull().default("one_time"),
    paymentReference: text("payment_reference"),
    method: text("method"),
    status: text("status").notNull().default("pending"),
    verificationSource: text("verification_source"),
    verifiedBy: text("verified_by"),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    notes: text("notes").notNull().default(""),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("payments_transaction_idx").on(t.transactionId),
    index("payments_order_idx").on(t.orderId),
    index("payments_user_idx").on(t.userId),
    index("payments_status_idx").on(t.status),
    index("payments_paid_at_idx").on(t.paidAt),
  ],
);

export const paymentVerifications = pgTable(
  "payment_verifications",
  {
    id: serial("id").primaryKey(),
    paymentId: integer("payment_id")
      .notNull()
      .references(() => payments.id, { onDelete: "cascade" }),
    source: text("source").notNull(),
    reference: text("reference"),
    notes: text("notes").notNull().default(""),
    verifiedBy: text("verified_by"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("payment_verifications_payment_idx").on(t.paymentId)],
);

export const paymentEvidence = pgTable(
  "payment_evidence",
  {
    id: serial("id").primaryKey(),
    paymentId: integer("payment_id")
      .notNull()
      .references(() => payments.id, { onDelete: "cascade" }),
    uploadedBy: text("uploaded_by").notNull(),
    fileName: text("file_name").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull().default(0),
    dataBase64: text("data_base64").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("payment_evidence_payment_idx").on(t.paymentId)],
);

export const projects = pgTable(
  "projects",
  {
    id: serial("id").primaryKey(),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    customerId: text("customer_id").notNull(),
    orderId: integer("order_id").references(() => orders.id, { onDelete: "set null" }),
    serviceId: integer("service_id").references(() => services.id, { onDelete: "set null" }),
    status: text("status").notNull().default("not_started"),
    progress: integer("progress").notNull().default(0),
    deadline: date("deadline"),
    internalNotes: text("internal_notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("projects_customer_idx").on(t.customerId)],
);

export const agents = pgTable(
  "agents",
  {
    id: serial("id").primaryKey(),
    projectId: integer("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    name: text("name").notNull().default(""),
    businessName: text("business_name").notNull().default(""),
    industry: text("industry").notNull().default(""),
    goal: text("goal").notNull().default(""),
    tone: text("tone").notNull().default("friendly"),
    language: text("language").notNull().default("English"),
    greeting: text("greeting").notNull().default(""),
    websiteUrl: text("website_url").notNull().default(""),
    websiteContent: text("website_content").notNull().default(""),
    knowledgeBase: text("knowledge_base").notNull().default(""),
    products: jsonb("products")
      .$type<{ name: string; description: string; price: string }[]>()
      .notNull()
      .default([]),
    faqs: jsonb("faqs")
      .$type<{ question: string; answer: string }[]>()
      .notNull()
      .default([]),
    conversationQuestions: jsonb("conversation_questions")
      .$type<string[]>()
      .notNull()
      .default([]),
    status: text("status").notNull().default("draft"),
    widgetEnabled: boolean("widget_enabled").notNull().default(true),
    widgetDomains: text("widget_domains").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("agents_project_idx").on(t.projectId)],
);

export const leads = pgTable(
  "leads",
  {
    id: serial("id").primaryKey(),
    projectId: integer("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    agentId: integer("agent_id").references(() => agents.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    email: text("email").notNull(),
    phone: text("phone").notNull().default(""),
    message: text("message").notNull().default(""),
    source: text("source").notNull().default("chat"),
    host: text("host").notNull().default(""),
    transcript: jsonb("transcript")
      .$type<{ role: "user" | "assistant"; content: string }[]>()
      .notNull()
      .default([]),
    status: text("status").notNull().default("new"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("leads_project_idx").on(t.projectId),
    index("leads_status_idx").on(t.status),
    index("leads_created_idx").on(t.createdAt),
  ],
);

export const projectMilestones = pgTable(
  "project_milestones",
  {
    id: serial("id").primaryKey(),
    projectId: integer("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    status: text("status").notNull().default("pending"),
    dueDate: date("due_date"),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (t) => [index("project_milestones_project_idx").on(t.projectId)],
);

export const supportTickets = pgTable(
  "support_tickets",
  {
    id: serial("id").primaryKey(),
    ticketNumber: text("ticket_number").notNull(),
    userId: text("user_id").notNull(),
    subject: text("subject").notNull(),
    category: text("category").notNull().default("general"),
    status: text("status").notNull().default("open"),
    priority: text("priority").notNull().default("normal"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("support_tickets_number_idx").on(t.ticketNumber),
    index("support_tickets_user_idx").on(t.userId),
  ],
);

export const supportMessages = pgTable(
  "support_messages",
  {
    id: serial("id").primaryKey(),
    ticketId: integer("ticket_id")
      .notNull()
      .references(() => supportTickets.id, { onDelete: "cascade" }),
    authorId: text("author_id"),
    authorRole: text("author_role").notNull().default("customer"),
    body: text("body").notNull(),
    isInternal: boolean("is_internal").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("support_messages_ticket_idx").on(t.ticketId)],
);

export const notifications = pgTable(
  "notifications",
  {
    id: serial("id").primaryKey(),
    userId: text("user_id"),
    audience: text("audience").notNull().default("customer"),
    type: text("type").notNull(),
    title: text("title").notNull(),
    body: text("body").notNull().default(""),
    link: text("link"),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("notifications_user_idx").on(t.userId)],
);

export const settings = pgTable(
  "settings",
  {
    key: text("key").primaryKey(),
    value: jsonb("value").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: serial("id").primaryKey(),
    actorId: text("actor_id"),
    actorRole: text("actor_role").notNull().default("system"),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    ip: text("ip"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("audit_logs_entity_idx").on(t.entityType, t.entityId)],
);

export const webhookEvents = pgTable(
  "webhook_events",
  {
    id: serial("id").primaryKey(),
    provider: text("provider").notNull().default("payoneer"),
    eventId: text("event_id").notNull(),
    type: text("type").notNull(),
    payload: jsonb("payload").notNull().default({}),
    processedAt: timestamp("processed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("webhook_events_event_idx").on(t.provider, t.eventId)],
);

export const projectWebhooks = pgTable(
  "project_webhooks",
  {
    id: serial("id").primaryKey(),
    projectId: integer("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    url: text("url").notNull(),
    secret: text("secret").notNull(),
    description: text("description").notNull().default(""),
    isActive: boolean("is_active").notNull().default(true),
    lastDeliveryAt: timestamp("last_delivery_at", { withTimezone: true }),
    lastDeliveryStatus: text("last_delivery_status"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("project_webhooks_project_idx").on(t.projectId)],
);

export const webhookDeliveries = pgTable(
  "webhook_deliveries",
  {
    id: serial("id").primaryKey(),
    webhookId: integer("webhook_id")
      .notNull()
      .references(() => projectWebhooks.id, { onDelete: "cascade" }),
    event: text("event").notNull(),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
    status: text("status").notNull().default("pending"),
    responseStatus: integer("response_status"),
    error: text("error").notNull().default(""),
    durationMs: integer("duration_ms").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("webhook_deliveries_webhook_idx").on(t.webhookId),
    index("webhook_deliveries_created_idx").on(t.createdAt),
  ],
);

export const onboardingChecklist = pgTable("onboarding_checklist", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  step: text("step").notNull(),
  completed: boolean("completed").notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const googleConnections = pgTable(
  "google_connections",
  {
    id: serial("id").primaryKey(),
    userId: text("user_id").notNull(),
    email: text("email").notNull().default(""),
    accessToken: text("access_token").notNull(),
    refreshToken: text("refresh_token").notNull().default(""),
    tokenExpiry: timestamp("token_expiry", { withTimezone: true }),
    scope: text("scope").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("google_connections_user_idx").on(t.userId)],
);

export const projectGoogleSettings = pgTable(
  "project_google_settings",
  {
    id: serial("id").primaryKey(),
    projectId: integer("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    bookingEnabled: boolean("booking_enabled").notNull().default(false),
    notifyEnabled: boolean("notify_enabled").notNull().default(false),
    notifyEmail: text("notify_email").notNull().default(""),
    sheetId: text("sheet_id").notNull().default(""),
    timezone: text("timezone").notNull().default("UTC"),
    durationMinutes: integer("duration_minutes").notNull().default(30),
    windowDays: integer("window_days").notNull().default(14),
    workdayStartHour: integer("workday_start_hour").notNull().default(9),
    workdayEndHour: integer("workday_end_hour").notNull().default(17),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("project_google_settings_project_idx").on(t.projectId)],
);

export const bookings = pgTable(
  "bookings",
  {
    id: serial("id").primaryKey(),
    projectId: integer("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    leadId: integer("lead_id").references(() => leads.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    email: text("email").notNull(),
    notes: text("notes").notNull().default(""),
    startAt: timestamp("start_at", { withTimezone: true }).notNull(),
    endAt: timestamp("end_at", { withTimezone: true }).notNull(),
    timezone: text("timezone").notNull().default("UTC"),
    googleEventId: text("google_event_id").notNull().default(""),
    status: text("status").notNull().default("confirmed"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("bookings_project_idx").on(t.projectId),
    index("bookings_start_idx").on(t.startAt),
  ],
);

export const workspaceAssets = pgTable(
  "workspace_assets",
  {
    id: serial("id").primaryKey(),
    userId: text("user_id").notNull(),
    kind: text("kind").notNull().default("logo"),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull().default(0),
    dataBase64: text("data_base64").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("workspace_assets_user_kind_idx").on(t.userId, t.kind)],
);

export const workspaceSettings = pgTable(
  "workspace_settings",
  {
    id: serial("id").primaryKey(),
    userId: text("user_id").notNull(),
    brandName: text("brand_name").notNull().default(""),
    logoUrl: text("logo_url").notNull().default(""),
    logoAssetId: integer("logo_asset_id").references(() => workspaceAssets.id, {
      onDelete: "set null",
    }),
    primaryColor: text("primary_color").notNull().default("#c2410c"),
    accentColor: text("accent_color").notNull().default("#fb923c"),
    supportEmail: text("support_email").notNull().default(""),
    chatFooterNote: text("chat_footer_note").notNull().default(""),
    welcomeMessage: text("welcome_message").notNull().default(""),
    chatDesign: jsonb("chat_design").$type<Partial<ChatDesign>>().notNull().default({}),
    hideBranding: boolean("hide_branding").notNull().default(false),
    customDomain: text("custom_domain").notNull().default(""),
    domainToken: text("domain_token").notNull().default(""),
    domainVerifiedAt: timestamp("domain_verified_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("workspace_settings_user_idx").on(t.userId),
    index("workspace_settings_domain_idx").on(t.customDomain),
  ],
);

export const projectWorkflows = pgTable(
  "project_workflows",
  {
    id: serial("id").primaryKey(),
    projectId: integer("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    triggerEvent: text("trigger_event").notNull(),
    conditions: jsonb("conditions").$type<{ source?: string }>().notNull().default({}),
    actionType: text("action_type").notNull(),
    actionConfig: jsonb("action_config").$type<Record<string, unknown>>().notNull().default({}),
    draftGraph: jsonb("draft_graph").$type<WorkflowGraph | null>(),
    publishedGraph: jsonb("published_graph").$type<WorkflowGraph | null>(),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    isActive: boolean("is_active").notNull().default(true),
    runCount: integer("run_count").notNull().default(0),
    lastRunAt: timestamp("last_run_at", { withTimezone: true }),
    lastRunStatus: text("last_run_status"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("project_workflows_project_idx").on(t.projectId)],
);

export type ExecutionStep = {
  label: string;
  detail?: string;
  status?: "success" | "failed" | "info" | "skipped";
  at?: string;
  durationMs?: number;
  data?: Record<string, unknown>;
};

export const workflowRuns = pgTable(
  "workflow_runs",
  {
    id: serial("id").primaryKey(),
    workflowId: integer("workflow_id")
      .notNull()
      .references(() => projectWorkflows.id, { onDelete: "cascade" }),
    event: text("event").notNull(),
    status: text("status").notNull(),
    detail: text("detail").notNull().default(""),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
    durationMs: integer("duration_ms").notNull().default(0),
    steps: jsonb("steps").$type<ExecutionStep[]>().notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("workflow_runs_workflow_idx").on(t.workflowId),
    index("workflow_runs_created_idx").on(t.createdAt),
  ],
);

export const conversations = pgTable(
  "conversations",
  {
    id: serial("id").primaryKey(),
    projectId: integer("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    agentId: integer("agent_id").references(() => agents.id, { onDelete: "set null" }),
    sessionId: text("session_id").notNull(),
    source: text("source").notNull().default("chat"),
    host: text("host").notNull().default(""),
    visitorName: text("visitor_name").notNull().default(""),
    visitorEmail: text("visitor_email").notNull().default(""),
    leadId: integer("lead_id").references(() => leads.id, { onDelete: "set null" }),
    status: text("status").notNull().default("open"),
    greetingStored: boolean("greeting_stored").notNull().default(false),
    messageCount: integer("message_count").notNull().default(0),
    lastMessagePreview: text("last_message_preview").notNull().default(""),
    lastMessageAt: timestamp("last_message_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("conversations_session_idx").on(t.projectId, t.sessionId),
    index("conversations_project_idx").on(t.projectId),
    index("conversations_last_idx").on(t.lastMessageAt),
  ],
);

export const conversationMessages = pgTable(
  "conversation_messages",
  {
    id: serial("id").primaryKey(),
    conversationId: integer("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    role: text("role").notNull(),
    content: text("content").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("conversation_messages_conversation_idx").on(t.conversationId)],
);

export const agentRuns = pgTable(
  "agent_runs",
  {
    id: serial("id").primaryKey(),
    projectId: integer("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    agentId: integer("agent_id").references(() => agents.id, { onDelete: "set null" }),
    conversationId: integer("conversation_id").references(() => conversations.id, {
      onDelete: "set null",
    }),
    mode: text("mode").notNull().default("public"),
    source: text("source").notNull().default("chat"),
    host: text("host").notNull().default(""),
    model: text("model").notNull().default(""),
    status: text("status").notNull(),
    latencyMs: integer("latency_ms").notNull().default(0),
    promptTokens: integer("prompt_tokens"),
    completionTokens: integer("completion_tokens"),
    totalTokens: integer("total_tokens"),
    messageCount: integer("message_count").notNull().default(0),
    inputPreview: text("input_preview").notNull().default(""),
    outputPreview: text("output_preview").notNull().default(""),
    error: text("error").notNull().default(""),
    steps: jsonb("steps").$type<ExecutionStep[]>().notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("agent_runs_project_idx").on(t.projectId),
    index("agent_runs_created_idx").on(t.createdAt),
  ],
);

export type LeadRescueStep = { hours: number; subject: string; body: string };

export const leadRescueCampaigns = pgTable(
  "lead_rescue_campaigns",
  {
    id: serial("id").primaryKey(),
    projectId: integer("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    enabled: boolean("enabled").notNull().default(false),
    steps: jsonb("steps").$type<LeadRescueStep[]>().notNull().default([]),
    maxEmails: integer("max_emails").notNull().default(3),
    dailyLimit: integer("daily_limit").notNull().default(25),
    tone: text("tone").notNull().default(""),
    timezone: text("timezone").notNull().default("UTC"),
    workdayStartHour: integer("workday_start_hour").notNull().default(9),
    workdayEndHour: integer("workday_end_hour").notNull().default(17),
    fromName: text("from_name").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("lead_rescue_campaigns_project_idx").on(t.projectId)],
);

export const leadRescueEnrollments = pgTable(
  "lead_rescue_enrollments",
  {
    id: serial("id").primaryKey(),
    projectId: integer("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    campaignId: integer("campaign_id")
      .notNull()
      .references(() => leadRescueCampaigns.id, { onDelete: "cascade" }),
    leadId: integer("lead_id")
      .notNull()
      .references(() => leads.id, { onDelete: "cascade" }),
    status: text("status").notNull().default("active"),
    stopReason: text("stop_reason").notNull().default(""),
    stepIndex: integer("step_index").notNull().default(0),
    nextSendAt: timestamp("next_send_at", { withTimezone: true }).notNull().defaultNow(),
    lastSentAt: timestamp("last_sent_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("lead_rescue_enrollments_lead_idx").on(t.leadId),
    index("lead_rescue_enrollments_project_idx").on(t.projectId),
    index("lead_rescue_enrollments_due_idx").on(t.status, t.nextSendAt),
  ],
);

export const leadRescueMessages = pgTable(
  "lead_rescue_messages",
  {
    id: serial("id").primaryKey(),
    enrollmentId: integer("enrollment_id")
      .notNull()
      .references(() => leadRescueEnrollments.id, { onDelete: "cascade" }),
    projectId: integer("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    leadId: integer("lead_id")
      .notNull()
      .references(() => leads.id, { onDelete: "cascade" }),
    step: integer("step").notNull(),
    toEmail: text("to_email").notNull(),
    subject: text("subject").notNull().default(""),
    body: text("body").notNull().default(""),
    status: text("status").notNull().default("pending"),
    provider: text("provider").notNull().default(""),
    providerMessageId: text("provider_message_id").notNull().default(""),
    error: text("error").notNull().default(""),
    attempts: integer("attempts").notNull().default(0),
    scheduledFor: timestamp("scheduled_for", { withTimezone: true }),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("lead_rescue_messages_step_idx").on(t.enrollmentId, t.step),
    index("lead_rescue_messages_project_idx").on(t.projectId),
    index("lead_rescue_messages_created_idx").on(t.createdAt),
  ],
);

export const leadRescueEvents = pgTable(
  "lead_rescue_events",
  {
    id: serial("id").primaryKey(),
    projectId: integer("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    leadId: integer("lead_id").references(() => leads.id, { onDelete: "set null" }),
    enrollmentId: integer("enrollment_id").references(() => leadRescueEnrollments.id, {
      onDelete: "set null",
    }),
    type: text("type").notNull(),
    detail: text("detail").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("lead_rescue_events_project_idx").on(t.projectId),
    index("lead_rescue_events_created_idx").on(t.createdAt),
  ],
);

export const leadSuppressions = pgTable(
  "lead_suppressions",
  {
    id: serial("id").primaryKey(),
    projectId: integer("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    reason: text("reason").notNull().default("unsubscribe"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("lead_suppressions_project_email_idx").on(t.projectId, t.email)],
);

export const rateLimitBuckets = pgTable(
  "rate_limit_buckets",
  {
    key: text("key").primaryKey(),
    count: integer("count").notNull().default(0),
    resetAt: timestamp("reset_at", { withTimezone: true }).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("rate_limit_buckets_reset_idx").on(t.resetAt)],
);

export const widgetEvents = pgTable(
  "widget_events",
  {
    id: serial("id").primaryKey(),
    projectId: integer("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    host: text("host").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("widget_events_project_type_idx").on(t.projectId, t.type, t.createdAt),
    index("widget_events_created_idx").on(t.createdAt),
  ],
);
