import Link from "next/link";
import { eq, inArray } from "drizzle-orm";
import { RefreshCw, ScrollText, Search, ShieldCheck } from "lucide-react";
import { db } from "@/lib/db";
import {
  bookings,
  customerProfiles,
  invoices,
  leads,
  orders,
  payments,
  projects,
  subscriptions,
  user as users,
} from "@/lib/schema";
import { Card, EmptyState, PageHeader } from "@/components/ui-blocks";
import { Pager, parsePage } from "@/components/pager";
import { listAuditLogs, type AuditLogRow } from "@/lib/audit";
import { formatDateTime } from "@/lib/format";

export const metadata = { title: "Audit Logs — Admin" };

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const PER_PAGE_OPTIONS = [25, 50, 100] as const;

const CATEGORY_TONE: Record<string, string> = {
  customer: "border-sky-500/30 bg-sky-500/10 text-sky-300",
  system: "border-orange-500/30 bg-orange-500/10 text-orange-300",
};

const ACTION_LABELS: Record<string, string> = {
  "settings.update": "Updated system settings",
  "report.export": "Exported report",
  "lead.create": "New lead captured",
  "lead.status": "Updated lead status",
  "customer.update": "Updated customer details",
  "payment.verify": "Verified payment",
  "payment.set_status": "Updated payment status",
  "admin.create": "Created admin",
  "admin.promote": "Promoted admin",
  "admin.demote": "Demoted admin",
  "admin.ban": "Banned admin",
  "admin.unban": "Unbanned admin",
  "project.create": "Created assistant",
  "project.update": "Updated assistant",
  "project.delete": "Deleted assistant",
  "project.template.apply": "Applied template",
  "agent.save": "Saved assistant configuration",
  "agent.template.apply": "Applied assistant template",
  "workspace.update": "Updated workspace",
  "workspace.logo.upload": "Uploaded workspace logo",
  "subscription.plan_change": "Changed subscription plan",
  "subscription.cancel": "Cancelled subscription",
  "subscription.set_status": "Updated subscription status",
  "subscription.end_trial": "Ended trial",
  "subscription.extend_trial": "Extended trial",
  "subscription.start_trial": "Started trial",
  "subscription.generate_invoice": "Generated subscription invoice",
  "order.create_subscription": "Created subscription from order",
  "order.issue_invoice": "Issued invoice",
  "order.confirm_price": "Confirmed order price",
  "order.set_status": "Updated order status",
  "order.approve": "Approved order",
  "order.cancel": "Cancelled order",
  "invoice.create": "Created invoice",
  "invoice.update": "Updated invoice",
  "package.create": "Created pricing package",
  "package.update": "Updated pricing package",
  "package.archive": "Archived pricing package",
  "notifications.delete": "Deleted notification",
  "notifications.delete_all": "Cleared all notifications",
  "lead_rescue.run_now": "Ran lead rescue campaign",
  "lead_rescue.stop": "Stopped lead rescue",
  "lead_rescue.campaign_update": "Updated lead rescue campaign",
  "booking.create": "Created booking",
  "booking.cancel": "Cancelled booking",
  "booking.reschedule": "Rescheduled booking",
  "google.connect": "Connected Google account",
  "google.disconnect": "Disconnected Google account",
  "google.settings.update": "Updated Google settings",
  "webhook.create": "Created webhook",
  "webhook.update": "Updated webhook",
};

function parseDateParam(value: string | undefined, endOfDay: boolean) {
  if (!value || !DATE_RE.test(value)) return null;
  const date = new Date(`${value}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}Z`);
  if (Number.isNaN(date.getTime())) return null;
  return date;
}

function humanizeKey(key: string) {
  const spaced = key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .trim();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

function actionTitle(action: string) {
  const known = ACTION_LABELS[action.toLowerCase()];
  if (known) return known;
  return action
    .replace(/[._-]+/g, " ")
    .split(" ")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function formatMetadataValue(key: string, value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (Array.isArray(value)) return value.map(String).join(", ") || "—";
  if (typeof value === "number") {
    if (key.toLowerCase().includes("cents")) return `$${(value / 100).toFixed(2)}`;
    return value.toLocaleString("en-US");
  }
  if (typeof value === "object") return JSON.stringify(value);
  const text = String(value);
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(text)) {
    return formatDateTime(text);
  }
  return text;
}

function categoryOf(row: AuditLogRow): "customer" | "system" {
  const action = row.action.toLowerCase();
  const entity = row.entityType.toLowerCase();
  if (
    action.startsWith("settings.") ||
    action.startsWith("admin.") ||
    action.startsWith("package.") ||
    action.startsWith("notifications.") ||
    action.startsWith("report.") ||
    action.startsWith("google.")
  ) {
    return "system";
  }
  if (["settings", "admin", "package", "notifications", "notification", "report"].includes(entity)) {
    return "system";
  }
  return "customer";
}

function describeAction(row: AuditLogRow): string {
  const m = row.metadata;
  const from = typeof m.from === "string" ? m.from : null;
  const to = typeof m.to === "string" ? m.to : null;
  if (from && to) {
    return `${humanizeKey(row.entityType)} changed from ${from} to ${to}.`;
  }
  if (row.action === "payment.verify") {
    const tx = typeof m.transactionId === "string" ? m.transactionId : null;
    const amount =
      typeof m.amountCents === "number" ? formatMetadataValue("amountCents", m.amountCents) : null;
    return `Payment verified${tx ? ` (${tx})` : ""}${amount ? ` for ${amount}` : ""}.`;
  }
  if (row.action === "subscription.plan_change") {
    const fromPlan = typeof m.fromPlan === "string" ? m.fromPlan : "previous plan";
    const toPlan = typeof m.toPlan === "string" ? m.toPlan : "new plan";
    const interval = typeof m.interval === "string" ? ` (${m.interval})` : "";
    const amount =
      typeof m.amountCents === "number"
        ? ` — ${formatMetadataValue("amountCents", m.amountCents)}`
        : "";
    return `Plan changed from ${fromPlan} to ${toPlan}${interval}${amount}.`;
  }
  if (row.action === "lead.create") {
    const source = typeof m.source === "string" ? m.source : "unknown source";
    return `New lead captured via ${source}.`;
  }
  if (row.action === "booking.create") {
    const email = typeof m.email === "string" ? m.email : "customer";
    return `Booking created for ${email}.`;
  }
  if (row.action === "lead_rescue.run_now") {
    const outcome = typeof m.outcome === "string" ? m.outcome : "completed";
    return `Lead rescue run finished — outcome: ${outcome}.`;
  }
  if (row.action === "workspace.update" || row.action === "google.settings.update") {
    const keys = Array.isArray(m.keys) ? m.keys.map(String).join(", ") : null;
    return keys ? `Updated fields: ${keys}.` : "Updated settings.";
  }
  if (row.action === "google.connect") {
    const email = typeof m.email === "string" ? m.email : "Google account";
    return `Connected ${email}.`;
  }
  if (row.action === "report.export") {
    const type = row.entityId ?? "report";
    return `Exported ${type} data${from ? ` from ${formatDateTime(from)}` : ""}${to ? ` to ${formatDateTime(to)}` : ""}.`;
  }
  if (row.action === "notifications.delete_all") {
    return "Cleared all notifications.";
  }
  if (row.action === "notifications.delete") {
    return "Deleted a notification.";
  }
  return `${actionTitle(row.action)}${
    row.entityType
      ? ` (${humanizeKey(row.entityType)}${row.entityId ? ` #${row.entityId}` : ""})`
      : ""
  }.`;
}

function metadataEntries(row: AuditLogRow) {
  return Object.entries(row.metadata).filter(([key]) => key !== "projectId");
}

type LocationContext = {
  getProjectLocation: (projectId: number | null | undefined) => string | null;
  getUserLocation: (userId: string | null | undefined) => string | null;
  leadProject: Map<number, number>;
  bookingProject: Map<number, number>;
  orderInfo: Map<number, { userId: string | null; businessName: string | null }>;
  subscriptionUser: Map<number, string | null>;
  paymentUser: Map<number, string | null>;
  invoiceUser: Map<number, string | null>;
};

async function buildLocationContext(rows: AuditLogRow[]): Promise<LocationContext> {
  const projectIds = new Set<number>();
  const userIds = new Set<string>();
  const leadIds = new Set<number>();
  const bookingIds = new Set<number>();
  const orderIds = new Set<number>();
  const subscriptionIds = new Set<number>();
  const paymentIds = new Set<number>();
  const invoiceIds = new Set<number>();

  for (const row of rows) {
    const metaProject = Number(row.metadata?.projectId);
    if (Number.isInteger(metaProject) && metaProject > 0) projectIds.add(metaProject);
    const entityNum =
      row.entityId != null && /^\d+$/.test(row.entityId) ? Number(row.entityId) : null;
    if (entityNum == null) continue;
    if (row.entityType === "project") projectIds.add(entityNum);
    if (row.entityType === "customer" && row.entityId) userIds.add(row.entityId);
    if (row.entityType === "lead") leadIds.add(entityNum);
    if (row.entityType === "booking") bookingIds.add(entityNum);
    if (row.entityType === "order") orderIds.add(entityNum);
    if (row.entityType === "subscription") subscriptionIds.add(entityNum);
    if (row.entityType === "payment") paymentIds.add(entityNum);
    if (row.entityType === "invoice") invoiceIds.add(entityNum);
  }

  const [leadRows, bookingRows, orderRows, subscriptionRows, paymentRows, invoiceRows] =
    await Promise.all([
      leadIds.size > 0
        ? db
            .select({ id: leads.id, projectId: leads.projectId })
            .from(leads)
            .where(inArray(leads.id, [...leadIds]))
        : Promise.resolve([]),
      bookingIds.size > 0
        ? db
            .select({ id: bookings.id, projectId: bookings.projectId })
            .from(bookings)
            .where(inArray(bookings.id, [...bookingIds]))
        : Promise.resolve([]),
      orderIds.size > 0
        ? db
            .select({ id: orders.id, userId: orders.userId, businessName: orders.businessName })
            .from(orders)
            .where(inArray(orders.id, [...orderIds]))
        : Promise.resolve([]),
      subscriptionIds.size > 0
        ? db
            .select({ id: subscriptions.id, userId: subscriptions.userId })
            .from(subscriptions)
            .where(inArray(subscriptions.id, [...subscriptionIds]))
        : Promise.resolve([]),
      paymentIds.size > 0
        ? db
            .select({ id: payments.id, userId: payments.userId })
            .from(payments)
            .where(inArray(payments.id, [...paymentIds]))
        : Promise.resolve([]),
      invoiceIds.size > 0
        ? db
            .select({ id: invoices.id, userId: invoices.userId })
            .from(invoices)
            .where(inArray(invoices.id, [...invoiceIds]))
        : Promise.resolve([]),
    ]);

  const leadProject = new Map<number, number>();
  for (const row of leadRows) {
    leadProject.set(row.id, row.projectId);
    projectIds.add(row.projectId);
  }
  const bookingProject = new Map<number, number>();
  for (const row of bookingRows) {
    bookingProject.set(row.id, row.projectId);
    projectIds.add(row.projectId);
  }
  const orderInfo = new Map<number, { userId: string | null; businessName: string | null }>();
  for (const row of orderRows) {
    orderInfo.set(row.id, { userId: row.userId, businessName: row.businessName });
    if (row.userId) userIds.add(row.userId);
  }
  const subscriptionUser = new Map<number, string | null>();
  for (const row of subscriptionRows) {
    subscriptionUser.set(row.id, row.userId);
    if (row.userId) userIds.add(row.userId);
  }
  const paymentUser = new Map<number, string | null>();
  for (const row of paymentRows) {
    paymentUser.set(row.id, row.userId);
    if (row.userId) userIds.add(row.userId);
  }
  const invoiceUser = new Map<number, string | null>();
  for (const row of invoiceRows) {
    invoiceUser.set(row.id, row.userId);
    if (row.userId) userIds.add(row.userId);
  }

  const projectRows =
    projectIds.size > 0
      ? await db
          .select({ id: projects.id, title: projects.title, customerId: projects.customerId })
          .from(projects)
          .where(inArray(projects.id, [...projectIds]))
      : [];
  const projectMap = new Map<number, { title: string; customerId: string | null }>();
  for (const row of projectRows) {
    projectMap.set(row.id, { title: row.title, customerId: row.customerId });
    if (row.customerId) userIds.add(row.customerId);
  }

  const [profileRows, userRows] = await Promise.all([
    userIds.size > 0
      ? db
          .select({ userId: customerProfiles.userId, businessName: customerProfiles.businessName })
          .from(customerProfiles)
          .where(inArray(customerProfiles.userId, [...userIds]))
      : Promise.resolve([]),
    userIds.size > 0
      ? db.select({ id: users.id, name: users.name }).from(users).where(inArray(users.id, [...userIds]))
      : Promise.resolve([]),
  ]);
  const profileMap = new Map<string, string | null>();
  for (const row of profileRows) profileMap.set(row.userId, row.businessName);
  const userNameMap = new Map<string, string>();
  for (const row of userRows) userNameMap.set(row.id, row.name);

  const getUserLocation = (userId: string | null | undefined) => {
    if (!userId) return null;
    return profileMap.get(userId) || userNameMap.get(userId) || null;
  };
  const getProjectLocation = (projectId: number | null | undefined) => {
    if (!projectId) return null;
    const project = projectMap.get(projectId);
    if (!project) return `Project #${projectId}`;
    return getUserLocation(project.customerId) || project.title;
  };

  return {
    getProjectLocation,
    getUserLocation,
    leadProject,
    bookingProject,
    orderInfo,
    subscriptionUser,
    paymentUser,
    invoiceUser,
  };
}

function resolveLocation(row: AuditLogRow, ctx: LocationContext): string | null {
  const entityNum =
    row.entityId != null && /^\d+$/.test(row.entityId) ? Number(row.entityId) : null;
  if (row.entityType === "project" && entityNum != null) return ctx.getProjectLocation(entityNum);
  if (row.entityType === "customer") return ctx.getUserLocation(row.entityId);
  if (row.entityType === "workspace") return ctx.getUserLocation(row.actorId);
  if (row.entityType === "lead" && entityNum != null) {
    return ctx.getProjectLocation(ctx.leadProject.get(entityNum));
  }
  if (row.entityType === "booking" && entityNum != null) {
    return ctx.getProjectLocation(ctx.bookingProject.get(entityNum));
  }
  if (row.entityType === "order" && entityNum != null) {
    const info = ctx.orderInfo.get(entityNum);
    return info?.businessName || ctx.getUserLocation(info?.userId);
  }
  if (row.entityType === "subscription" && entityNum != null) {
    return ctx.getUserLocation(ctx.subscriptionUser.get(entityNum));
  }
  if (row.entityType === "payment" && entityNum != null) {
    return ctx.getUserLocation(ctx.paymentUser.get(entityNum));
  }
  if (row.entityType === "invoice" && entityNum != null) {
    return ctx.getUserLocation(ctx.invoiceUser.get(entityNum));
  }
  const metaProject = Number(row.metadata?.projectId);
  if (Number.isInteger(metaProject) && metaProject > 0) {
    return ctx.getProjectLocation(metaProject);
  }
  if (row.actorRole === "customer") return ctx.getUserLocation(row.actorId);
  return null;
}

function actorDisplay(row: AuditLogRow) {
  if (row.actorName || row.actorEmail) {
    return {
      name: row.actorName || row.actorRole,
      email: row.actorEmail || "",
    };
  }
  if (row.actorRole === "system") return { name: "System", email: "Automated action" };
  if (row.actorRole === "customer") {
    return { name: "Customer", email: row.actorId ? row.actorId.slice(0, 8) : "" };
  }
  return { name: row.actorRole, email: "" };
}

export default async function AdminAuditPage({
  searchParams,
}: {
  searchParams: Promise<{
    category?: string;
    q?: string;
    admin?: string;
    from?: string;
    to?: string;
    perPage?: string;
    page?: string;
  }>;
}) {
  const params = await searchParams;
  const category =
    params.category === "customer" || params.category === "system" ? params.category : "";
  const q = params.q?.trim() ?? "";
  const adminId = params.admin?.trim() ?? "";
  const fromStr = params.from?.trim() ?? "";
  const toStr = params.to?.trim() ?? "";
  const fromDate = parseDateParam(fromStr, false);
  const toDate = parseDateParam(toStr, true);
  const requestedPerPage = Number(params.perPage);
  const perPage = (PER_PAGE_OPTIONS as readonly number[]).includes(requestedPerPage)
    ? requestedPerPage
    : 50;
  const page = parsePage(params.page);

  const [rawRows, admins] = await Promise.all([
    listAuditLogs({
      actorId: adminId || undefined,
      from: fromDate ?? undefined,
      to: toDate ?? undefined,
      limit: 500,
    }),
    db
      .select({ id: users.id, name: users.name, email: users.email })
      .from(users)
      .where(eq(users.role, "admin"))
      .orderBy(users.name),
  ]);

  const ctx = await buildLocationContext(rawRows);

  const enriched = rawRows.map((row) => {
    const cat = categoryOf(row);
    const title = actionTitle(row.action);
    const description = describeAction(row);
    const location = resolveLocation(row, ctx);
    const entries = metadataEntries(row);
    const metadataText = entries
      .map(([key, value]) => `${humanizeKey(key)} ${formatMetadataValue(key, value)}`)
      .join(" ");
    const actor = actorDisplay(row);
    return {
      row,
      category: cat,
      title,
      description,
      location,
      entries,
      actor,
      searchText: [
        title,
        description,
        location,
        actor.name,
        actor.email,
        row.action,
        row.entityType,
        row.entityId,
        metadataText,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase(),
    };
  });

  const query = q.toLowerCase();
  const filtered = enriched.filter((item) => {
    if (category && item.category !== category) return false;
    if (query && !item.searchText.includes(query)) return false;
    return true;
  });

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / perPage));
  const current = Math.min(page, totalPages);
  const rows = filtered.slice((current - 1) * perPage, current * perPage);

  function hrefWith(overrides: Record<string, string | undefined>) {
    const next: Record<string, string | undefined> = {
      category: category || undefined,
      q: q || undefined,
      admin: adminId || undefined,
      from: fromDate ? fromStr : undefined,
      to: toDate ? toStr : undefined,
      perPage: perPage !== 50 ? String(perPage) : undefined,
      ...overrides,
    };
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(next)) {
      if (value) search.set(key, value);
    }
    const qs = search.toString();
    return qs ? `/admin/audit?${qs}` : "/admin/audit";
  }

  const tabs = [
    { key: "", label: "All Actions" },
    { key: "customer", label: "Customer Actions" },
    { key: "system", label: "System Settings" },
  ] as const;
  const hasFilters = Boolean(category || q || adminId || fromDate || toDate || perPage !== 50);

  return (
    <div>
      <PageHeader
        eyebrow="Operations"
        title="Audit Logs"
        icon={<ScrollText className="h-5 w-5" aria-hidden="true" />}
        description="Super Admin log of customer actions and system settings changes."
        action={
          <a href={hrefWith({ page: undefined })} className="brand-btn-secondary">
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Refresh
          </a>
        }
      />

      <Card className="mb-6">
        <div className="flex flex-wrap items-center gap-2">
          {tabs.map((tab) => {
            const active = category === tab.key;
            return (
              <Link
                key={tab.key || "all"}
                href={hrefWith({ category: tab.key || undefined, page: undefined })}
                className={
                  active
                    ? "brand-btn-primary px-4 py-2 text-sm"
                    : "brand-btn-secondary px-4 py-2 text-sm"
                }
                aria-current={active ? "page" : undefined}
              >
                {tab.label}
              </Link>
            );
          })}
        </div>

        <form method="get" action="/admin/audit" className="mt-5 border-t border-white/[0.07] pt-5">
          {category ? <input type="hidden" name="category" value={category} /> : null}
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex min-w-[240px] flex-1 flex-col gap-1.5 text-xs text-zinc-400">
              Search
              <div className="flex items-center gap-2">
                <div className="relative min-w-0 flex-1">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    name="q"
                    defaultValue={q}
                    placeholder="Location, admin, number, action..."
                    className="brand-input w-full pl-9"
                  />
                </div>
                <button type="submit" className="brand-btn-primary shrink-0 px-4 py-2.5 text-sm">
                  Search
                </button>
              </div>
            </label>

            <label className="flex flex-col gap-1.5 text-xs text-zinc-400">
              Admin
              <select name="admin" defaultValue={adminId} className="brand-input w-48">
                <option value="">All admins</option>
                {admins.map((admin) => (
                  <option key={admin.id} value={admin.id}>
                    {admin.name} ({admin.email})
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5 text-xs text-zinc-400">
              From date
              <input
                type="date"
                name="from"
                defaultValue={fromDate ? fromStr : ""}
                className="brand-input w-40"
              />
            </label>

            <label className="flex flex-col gap-1.5 text-xs text-zinc-400">
              To date
              <input
                type="date"
                name="to"
                defaultValue={toDate ? toStr : ""}
                className="brand-input w-40"
              />
            </label>

            <label className="flex flex-col gap-1.5 text-xs text-zinc-400">
              Per page
              <select name="perPage" defaultValue={String(perPage)} className="brand-input w-24">
                {PER_PAGE_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>

            {hasFilters ? (
              <a href="/admin/audit" className="brand-btn-secondary px-4 py-2.5 text-sm">
                Clear
              </a>
            ) : null}
          </div>
        </form>
      </Card>

      {rows.length === 0 ? (
        <EmptyState
          icon={<ShieldCheck className="h-5 w-5" aria-hidden="true" />}
          title={hasFilters ? "No matching audit entries" : "No audit entries"}
          description={
            hasFilters
              ? "Try a different search term, category, admin or date range."
              : "Entries appear here as admins and customers perform actions."
          }
        />
      ) : (
        <Card className="overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[940px] text-left">
              <thead>
                <tr className="border-b border-white/[0.07] bg-white/[0.02] text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-500">
                  <th className="px-5 py-3.5">Category</th>
                  <th className="px-5 py-3.5">Action &amp; details</th>
                  <th className="px-5 py-3.5">Location</th>
                  <th className="px-5 py-3.5">Admin / Actor</th>
                  <th className="px-5 py-3.5">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {rows.map((item) => (
                  <tr key={item.row.id} className="align-top transition hover:bg-white/[0.02]">
                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                          CATEGORY_TONE[item.category] ?? CATEGORY_TONE.system
                        }`}
                      >
                        {item.category === "customer" ? "Customer Action" : "System Settings"}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <p className="text-sm font-semibold text-white">{item.title}</p>
                      <p className="mt-1 max-w-xl text-xs leading-relaxed text-zinc-400">
                        {item.description}
                      </p>
                      {item.entries.length > 0 ? (
                        <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[11px] text-zinc-400">
                          {item.entries.map(([key, value]) => (
                            <span key={key}>
                              <span className="text-zinc-500">{humanizeKey(key)}:</span>{" "}
                              <span className="text-zinc-300">
                                {formatMetadataValue(key, value)}
                              </span>
                            </span>
                          ))}
                        </div>
                      ) : null}
                    </td>
                    <td className="px-5 py-4">
                      {item.location ? (
                        <span className="text-sm text-sky-300">{item.location}</span>
                      ) : (
                        <span className="text-sm text-zinc-500">N/A</span>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      <p className="text-sm font-medium text-white">{item.actor.name}</p>
                      {item.actor.email ? (
                        <p className="mt-0.5 break-all text-xs text-zinc-500">{item.actor.email}</p>
                      ) : null}
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 text-sm text-zinc-300">
                      {formatDateTime(item.row.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager
            page={current}
            total={total}
            basePath="/admin/audit"
            pageSize={perPage}
            query={{
              category: category || undefined,
              q: q || undefined,
              admin: adminId || undefined,
              from: fromDate ? fromStr : undefined,
              to: toDate ? toStr : undefined,
              perPage: perPage !== 50 ? String(perPage) : undefined,
            }}
          />
        </Card>
      )}
    </div>
  );
}
