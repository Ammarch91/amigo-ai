import { createHmac, timingSafeEqual } from "node:crypto";
import { and, desc, eq, gt, gte, lt, lte } from "drizzle-orm";
import { db } from "./db";
import {
  bookings,
  googleConnections,
  leads,
  projectGoogleSettings,
  projects,
  user as users,
} from "./schema";
import { decryptSecret, encryptSecret } from "./crypto";
import { appUrl } from "./app-url";
import { isStaging } from "./environment";
import { getProjectOwnerPlan, hasPlanFeature } from "./plans";

export const GOOGLE_SCOPES = [
  "openid",
  "email",
  "profile",
  "https://www.googleapis.com/auth/calendar.freebusy",
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/gmail.send",
  "https://www.googleapis.com/auth/spreadsheets",
];

const AUTH_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
const USERINFO_ENDPOINT = "https://www.googleapis.com/oauth2/v3/userinfo";
const CALENDAR_ENDPOINT = "https://www.googleapis.com/calendar/v3";
const GMAIL_ENDPOINT = "https://gmail.googleapis.com/gmail/v1";
const SHEETS_ENDPOINT = "https://sheets.googleapis.com/v4/spreadsheets";

const STATE_TTL_MS = 10 * 60 * 1000;
const TOKEN_REFRESH_SKEW_MS = 60 * 1000;
const MIN_BOOKING_NOTICE_MS = 60 * 60 * 1000;
const MAX_SLOTS = 48;

export type GoogleSettingsRow = typeof projectGoogleSettings.$inferSelect;
export type GoogleConnectionRow = typeof googleConnections.$inferSelect;

export function googleConfigured() {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

export function googleClient() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new Error(
      "Google is not configured. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to the environment.",
    );
  }
  return { clientId, clientSecret };
}

function stateKey() {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) throw new Error("BETTER_AUTH_SECRET is required to sign OAuth state.");
  return createHmac("sha256", secret).update("google-oauth-state").digest();
}

type StatePayload = {
  userId: string;
  projectId: number;
  redirectUri: string;
  exp: number;
  nonce: string;
};

export function signOAuthState(payload: Omit<StatePayload, "exp" | "nonce">) {
  const full: StatePayload = {
    ...payload,
    exp: Date.now() + STATE_TTL_MS,
    nonce: Math.random().toString(36).slice(2),
  };
  const body = Buffer.from(JSON.stringify(full)).toString("base64url");
  const sig = createHmac("sha256", stateKey()).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function verifyOAuthState(state: string): StatePayload | null {
  const [body, sig] = state.split(".");
  if (!body || !sig) return null;
  const expected = createHmac("sha256", stateKey()).update(body).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as StatePayload;
    if (!parsed.userId || !parsed.projectId || !parsed.redirectUri) return null;
    if (typeof parsed.exp !== "number" || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function buildAuthUrl(input: { redirectUri: string; state: string }) {
  const { clientId } = googleClient();
  const url = new URL(AUTH_ENDPOINT);
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", input.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", GOOGLE_SCOPES.join(" "));
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("prompt", "consent");
  url.searchParams.set("include_granted_scopes", "true");
  url.searchParams.set("state", input.state);
  return url.toString();
}

type TokenResponse = {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  scope?: string;
  error?: string;
  error_description?: string;
};

export async function exchangeCode(code: string, redirectUri: string) {
  const { clientId, clientSecret } = googleClient();
  const res = await fetch(TOKEN_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });
  const json = (await res.json()) as TokenResponse;
  if (!res.ok || !json.access_token) {
    throw new Error(json.error_description || json.error || "Google rejected the authorization code.");
  }
  return json;
}

export async function fetchGoogleEmail(accessToken: string) {
  const res = await fetch(USERINFO_ENDPOINT, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) return "";
  const json = (await res.json()) as { email?: string };
  return json.email ?? "";
}

export async function saveConnection(input: {
  userId: string;
  email: string;
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  scope: string;
}) {
  const tokenExpiry = new Date(Date.now() + input.expiresIn * 1000);
  const encryptedAccess = encryptSecret(input.accessToken);
  const encryptedRefresh = input.refreshToken ? encryptSecret(input.refreshToken) : "";

  const existing = await db
    .select({ id: googleConnections.id, refreshToken: googleConnections.refreshToken })
    .from(googleConnections)
    .where(eq(googleConnections.userId, input.userId))
    .limit(1);

  if (existing[0]) {
    await db
      .update(googleConnections)
      .set({
        email: input.email,
        accessToken: encryptedAccess,
        refreshToken: encryptedRefresh || existing[0].refreshToken,
        tokenExpiry,
        scope: input.scope,
        updatedAt: new Date(),
      })
      .where(eq(googleConnections.id, existing[0].id));
    return;
  }

  await db.insert(googleConnections).values({
    userId: input.userId,
    email: input.email,
    accessToken: encryptedAccess,
    refreshToken: encryptedRefresh,
    tokenExpiry,
    scope: input.scope,
  });
}

export async function getConnection(userId: string) {
  const rows = await db
    .select()
    .from(googleConnections)
    .where(eq(googleConnections.userId, userId))
    .limit(1);
  return rows[0] ?? null;
}

export async function deleteConnection(userId: string) {
  await db.delete(googleConnections).where(eq(googleConnections.userId, userId));
}

async function refreshAccessToken(userId: string, refreshToken: string) {
  const { clientId, clientSecret } = googleClient();
  const res = await fetch(TOKEN_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
  });
  const json = (await res.json()) as TokenResponse;
  if (!res.ok || !json.access_token) {
    throw new Error(json.error_description || json.error || "Could not refresh Google access.");
  }
  const tokenExpiry = new Date(Date.now() + (json.expires_in ?? 3600) * 1000);
  await db
    .update(googleConnections)
    .set({
      accessToken: encryptSecret(json.access_token),
      tokenExpiry,
      updatedAt: new Date(),
    })
    .where(eq(googleConnections.userId, userId));
  return json.access_token;
}

export async function getAccessToken(userId: string) {
  const connection = await getConnection(userId);
  if (!connection) return null;
  const expiry = connection.tokenExpiry?.getTime() ?? 0;
  if (expiry > Date.now() + TOKEN_REFRESH_SKEW_MS) {
    return { accessToken: decryptSecret(connection.accessToken), connection };
  }
  if (!connection.refreshToken) {
    return { accessToken: decryptSecret(connection.accessToken), connection };
  }
  const accessToken = await refreshAccessToken(userId, decryptSecret(connection.refreshToken));
  return { accessToken, connection };
}

export async function getOwnedProject(projectId: number, userId: string) {
  const rows = await db
    .select({ id: projects.id, title: projects.title, customerId: projects.customerId })
    .from(projects)
    .where(and(eq(projects.id, projectId), eq(projects.customerId, userId)))
    .limit(1);
  return rows[0] ?? null;
}

export async function getProjectSettings(projectId: number) {
  const rows = await db
    .select()
    .from(projectGoogleSettings)
    .where(eq(projectGoogleSettings.projectId, projectId))
    .limit(1);
  if (rows[0]) return rows[0];
  const [created] = await db
    .insert(projectGoogleSettings)
    .values({ projectId })
    .onConflictDoNothing()
    .returning();
  if (created) return created;
  const fallback = await db
    .select()
    .from(projectGoogleSettings)
    .where(eq(projectGoogleSettings.projectId, projectId))
    .limit(1);
  return fallback[0]!;
}

export async function findProjectSettings(projectId: number) {
  const rows = await db
    .select()
    .from(projectGoogleSettings)
    .where(eq(projectGoogleSettings.projectId, projectId))
    .limit(1);
  return rows[0] ?? null;
}

export function serializeGoogleSettings(row: GoogleSettingsRow) {
  return {
    bookingEnabled: row.bookingEnabled,
    notifyEnabled: row.notifyEnabled,
    notifyEmail: row.notifyEmail,
    sheetId: row.sheetId,
    timezone: row.timezone,
    durationMinutes: row.durationMinutes,
    windowDays: row.windowDays,
    workdayStartHour: row.workdayStartHour,
    workdayEndHour: row.workdayEndHour,
  };
}

/* ------------------------------------------------------------------ */
/* Timezone + availability helpers                                     */
/* ------------------------------------------------------------------ */

export function isValidTimeZone(timeZone: string) {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
}

function tzOffsetMs(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(date);
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  const asUtc = Date.UTC(
    get("year"),
    get("month") - 1,
    get("day"),
    get("hour"),
    get("minute"),
    get("second"),
  );
  return asUtc - date.getTime();
}

export function zonedTimeToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  timeZone: string,
) {
  const wallClock = Date.UTC(year, month - 1, day, hour, minute, 0);
  let candidate = wallClock;
  for (let i = 0; i < 3; i += 1) {
    candidate = wallClock - tzOffsetMs(new Date(candidate), timeZone);
  }
  return new Date(candidate);
}

export function localDateParts(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  return { year: get("year"), month: get("month"), day: get("day") };
}

export type SlotInterval = { start: string; end: string };

export type SlotInput = {
  timeZone: string;
  durationMinutes: number;
  windowDays: number;
  workdayStartHour: number;
  workdayEndHour: number;
  busy: SlotInterval[];
  booked?: SlotInterval[];
  now?: Date;
};

export function computeSlots(input: SlotInput): (SlotInterval & { date: string })[] {
  const now = input.now ?? new Date();
  const timeZone = isValidTimeZone(input.timeZone) ? input.timeZone : "UTC";
  const stepMinutes = Math.max(15, input.durationMinutes);
  const durationMs = stepMinutes * 60 * 1000;
  const startHour = Math.min(23, Math.max(0, input.workdayStartHour));
  const endHour = Math.min(24, Math.max(startHour + 1, input.workdayEndHour));
  const windowDays = Math.min(60, Math.max(1, input.windowDays));

  const toMs = (interval: SlotInterval) => ({
    start: new Date(interval.start).getTime(),
    end: new Date(interval.end).getTime(),
  });
  const blockers = [...input.busy, ...(input.booked ?? [])]
    .map(toMs)
    .filter((interval) => Number.isFinite(interval.start) && Number.isFinite(interval.end));

  const earliest = now.getTime() + MIN_BOOKING_NOTICE_MS;
  const today = localDateParts(now, timeZone);
  const slots: (SlotInterval & { date: string })[] = [];

  for (let offset = 0; offset < windowDays && slots.length < MAX_SLOTS; offset += 1) {
    const dayCursor = new Date(Date.UTC(today.year, today.month - 1, today.day + offset));
    const weekday = dayCursor.getUTCDay();
    if (weekday === 0 || weekday === 6) continue;
    const year = dayCursor.getUTCFullYear();
    const month = dayCursor.getUTCMonth() + 1;
    const day = dayCursor.getUTCDate();
    const dateKey = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

    for (let minutes = startHour * 60; minutes + stepMinutes <= endHour * 60; minutes += stepMinutes) {
      const hour = Math.floor(minutes / 60);
      const minute = minutes % 60;
      const slotStart = zonedTimeToUtc(year, month, day, hour, minute, timeZone);
      const startMs = slotStart.getTime();
      const endMs = startMs + durationMs;
      if (startMs < earliest) continue;
      const overlaps = blockers.some((interval) => startMs < interval.end && endMs > interval.start);
      if (overlaps) continue;
      slots.push({ start: slotStart.toISOString(), end: new Date(endMs).toISOString(), date: dateKey });
      if (slots.length >= MAX_SLOTS) break;
    }
  }

  return slots;
}

/* ------------------------------------------------------------------ */
/* Google API calls                                                    */
/* ------------------------------------------------------------------ */

export async function getBusyIntervals(input: {
  accessToken: string;
  timeMin: Date;
  timeMax: Date;
  timeZone: string;
}) {
  const res = await fetch(`${CALENDAR_ENDPOINT}/freeBusy`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${input.accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      timeMin: input.timeMin.toISOString(),
      timeMax: input.timeMax.toISOString(),
      timeZone: input.timeZone,
      items: [{ id: "primary" }],
    }),
  });
  if (!res.ok) {
    const detail = await res.text();
    throw new Error(`Google Calendar freebusy failed (${res.status}): ${detail.slice(0, 200)}`);
  }
  const json = (await res.json()) as {
    calendars?: Record<string, { busy?: { start: string; end: string }[] }>;
  };
  const busy = json.calendars?.primary?.busy ?? [];
  return busy.map((interval) => ({ start: interval.start, end: interval.end }));
}

export async function getProjectAvailability(projectId: number) {
  const rows = await db
    .select({ customerId: projects.customerId })
    .from(projects)
    .where(eq(projects.id, projectId))
    .limit(1);
  const owner = rows[0];
  if (!owner) return { ok: false as const, reason: "project_not_found" };

  const plan = await getProjectOwnerPlan(projectId);
  if (!plan || !hasPlanFeature(plan, "calendarBooking")) {
    return { ok: false as const, reason: "plan_restricted" };
  }

  const settings = await findProjectSettings(projectId);
  if (!settings?.bookingEnabled) return { ok: false as const, reason: "booking_disabled" };
  if (!googleConfigured()) return { ok: false as const, reason: "not_configured" };

  const token = await getAccessToken(owner.customerId);
  if (!token) return { ok: false as const, reason: "not_connected" };

  const now = new Date();
  const timeZone = isValidTimeZone(settings.timezone) ? settings.timezone : "UTC";
  const timeMax = new Date(now.getTime() + settings.windowDays * 24 * 60 * 60 * 1000 + 24 * 60 * 60 * 1000);
  const [busy, existing] = await Promise.all([
    getBusyIntervals({ accessToken: token.accessToken, timeMin: now, timeMax, timeZone }),
    db
      .select({ startAt: bookings.startAt, endAt: bookings.endAt })
      .from(bookings)
      .where(
        and(
          eq(bookings.projectId, projectId),
          eq(bookings.status, "confirmed"),
          gte(bookings.startAt, now),
          lte(bookings.startAt, timeMax),
        ),
      ),
  ]);

  const slots = computeSlots({
    timeZone,
    durationMinutes: settings.durationMinutes,
    windowDays: settings.windowDays,
    workdayStartHour: settings.workdayStartHour,
    workdayEndHour: settings.workdayEndHour,
    busy,
    booked: existing.map((row) => ({
      start: row.startAt.toISOString(),
      end: row.endAt.toISOString(),
    })),
    now,
  });

  return {
    ok: true as const,
    timezone: timeZone,
    durationMinutes: settings.durationMinutes,
    slots,
  };
}

export async function createCalendarEvent(input: {
  accessToken: string;
  timeZone: string;
  startAt: Date;
  endAt: Date;
  summary: string;
  description: string;
  attendeeEmail: string;
  attendeeName: string;
}) {
  const res = await fetch(
    `${CALENDAR_ENDPOINT}/calendars/primary/events?sendUpdates=all`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${input.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        summary: input.summary,
        description: input.description,
        start: { dateTime: input.startAt.toISOString(), timeZone: input.timeZone },
        end: { dateTime: input.endAt.toISOString(), timeZone: input.timeZone },
        attendees: [{ email: input.attendeeEmail, displayName: input.attendeeName }],
        reminders: { useDefault: true },
      }),
    },
  );
  if (!res.ok) {
    const detail = await res.text();
    throw new Error(`Google Calendar event failed (${res.status}): ${detail.slice(0, 200)}`);
  }
  const json = (await res.json()) as { id?: string };
  return json.id ?? "";
}

function headerSafe(value: string) {
  return value.replace(/[\r\n]+/g, " ").trim();
}

function encodeSubject(value: string) {
  const safe = headerSafe(value);
  if (/^[\x20-\x7e]*$/.test(safe)) return safe;
  return `=?UTF-8?B?${Buffer.from(safe, "utf8").toString("base64")}?=`;
}

function base64Lines(value: string) {
  const encoded = Buffer.from(value, "utf8").toString("base64");
  const lines: string[] = [];
  for (let index = 0; index < encoded.length; index += 76) {
    lines.push(encoded.slice(index, index + 76));
  }
  return lines.join("\r\n");
}

export function buildGmailRaw(input: {
  to: string;
  subject: string;
  body: string;
  html?: string;
  replyTo?: string;
  boundary?: string;
}) {
  const headers = [
    `To: ${headerSafe(input.to)}`,
    `Subject: ${encodeSubject(input.subject)}`,
    "MIME-Version: 1.0",
    ...(input.replyTo ? [`Reply-To: ${headerSafe(input.replyTo)}`] : []),
  ];

  if (!input.html) {
    return [...headers, 'Content-Type: text/plain; charset="UTF-8"', "", input.body].join("\r\n");
  }

  const boundary =
    input.boundary ?? `amigo_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  return [
    ...headers,
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    "",
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    base64Lines(input.body),
    `--${boundary}`,
    'Content-Type: text/html; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    base64Lines(input.html),
    `--${boundary}--`,
    "",
  ].join("\r\n");
}

export async function sendGmail(input: {
  accessToken: string;
  to: string;
  subject: string;
  body: string;
  html?: string;
  replyTo?: string;
}) {
  if (isStaging()) {
    console.info(`[gmail:staging-suppressed] to=${input.to} subject=${input.subject}`);
    throw new Error("Staging environment: Gmail delivery is disabled.");
  }
  const message = buildGmailRaw(input);
  const raw = Buffer.from(message, "utf8").toString("base64url");
  const res = await fetch(`${GMAIL_ENDPOINT}/users/me/messages/send`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${input.accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ raw }),
  });
  if (!res.ok) {
    const detail = await res.text();
    throw new Error(`Gmail send failed (${res.status}): ${detail.slice(0, 200)}`);
  }
  return true;
}

export async function appendSheetRow(input: {
  accessToken: string;
  spreadsheetId: string;
  values: (string | number)[];
}) {
  const range = encodeURIComponent("Sheet1!A1");
  const res = await fetch(
    `${SHEETS_ENDPOINT}/${encodeURIComponent(input.spreadsheetId)}/values/${range}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${input.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ values: [input.values] }),
    },
  );
  if (!res.ok) {
    const detail = await res.text();
    throw new Error(`Google Sheets append failed (${res.status}): ${detail.slice(0, 200)}`);
  }
  return true;
}

export async function bookSlot(input: {
  projectId: number;
  name: string;
  email: string;
  notes: string;
  startAt: Date;
  leadId?: number | null;
}) {
  const rows = await db
    .select({ customerId: projects.customerId, title: projects.title })
    .from(projects)
    .where(eq(projects.id, input.projectId))
    .limit(1);
  const project = rows[0];
  if (!project) return { ok: false as const, reason: "project_not_found" };

  const settings = await findProjectSettings(input.projectId);
  if (!settings?.bookingEnabled) return { ok: false as const, reason: "booking_disabled" };

  const token = await getAccessToken(project.customerId);
  if (!token) return { ok: false as const, reason: "not_connected" };

  const timeZone = isValidTimeZone(settings.timezone) ? settings.timezone : "UTC";
  const durationMs = settings.durationMinutes * 60 * 1000;
  const startAt = input.startAt;
  const endAt = new Date(startAt.getTime() + durationMs);

  if (startAt.getTime() < Date.now() + MIN_BOOKING_NOTICE_MS) {
    return { ok: false as const, reason: "too_soon" };
  }

  const clash = await db
    .select({ id: bookings.id })
    .from(bookings)
    .where(
      and(
        eq(bookings.projectId, input.projectId),
        eq(bookings.status, "confirmed"),
        lt(bookings.startAt, endAt),
        gt(bookings.endAt, startAt),
      ),
    )
    .limit(1);
  if (clash[0]) return { ok: false as const, reason: "slot_taken" };

  const eventId = await createCalendarEvent({
    accessToken: token.accessToken,
    timeZone,
    startAt,
    endAt,
    summary: `Call with ${input.name} — ${project.title}`,
    description: [input.notes, appUrl(`/dashboard/projects/${input.projectId}`)]
      .filter(Boolean)
      .join("\n\n"),
    attendeeEmail: input.email,
    attendeeName: input.name,
  });

  const [booking] = await db
    .insert(bookings)
    .values({
      projectId: input.projectId,
      leadId: input.leadId ?? null,
      name: input.name,
      email: input.email,
      notes: input.notes,
      startAt,
      endAt,
      timezone: timeZone,
      googleEventId: eventId,
    })
    .returning();

  return { ok: true as const, booking: booking!, eventId };
}

export async function dispatchGoogleLeadNotifications(input: {
  projectId: number;
  leadId: number;
  name: string;
  email: string;
  phone: string;
  message: string;
  source: string;
}) {
  if (!googleConfigured()) return;
  const plan = await getProjectOwnerPlan(input.projectId);
  if (!plan || !hasPlanFeature(plan, "gmailSheets")) return;
  const settings = await findProjectSettings(input.projectId);
  if (!settings?.notifyEnabled) return;

  const rows = await db
    .select({ customerId: projects.customerId, title: projects.title })
    .from(projects)
    .where(eq(projects.id, input.projectId))
    .limit(1);
  const project = rows[0];
  if (!project) return;

  const token = await getAccessToken(project.customerId);
  if (!token) return;

  const recipient = settings.notifyEmail.trim() || token.connection.email;
  const body = [
    `New lead for ${project.title}`,
    "",
    `Name: ${input.name}`,
    `Email: ${input.email}`,
    `Phone: ${input.phone || "—"}`,
    `Source: ${input.source}`,
    "",
    input.message ? `Message:\n${input.message}` : "No message provided.",
    "",
    `Open in dashboard: ${appUrl(`/dashboard/leads/${input.leadId}`)}`,
  ].join("\n");

  const tasks: Promise<unknown>[] = [];
  if (recipient) {
    tasks.push(
      sendGmail({
        accessToken: token.accessToken,
        to: recipient,
        subject: `New lead: ${input.name}`,
        body,
      }),
    );
  }
  const sheetId = settings.sheetId.trim();
  if (sheetId) {
    tasks.push(
      appendSheetRow({
        accessToken: token.accessToken,
        spreadsheetId: sheetId,
        values: [
          new Date().toISOString(),
          input.name,
          input.email,
          input.phone,
          input.source,
          input.message,
          appUrl(`/dashboard/leads/${input.leadId}`),
        ],
      }),
    );
  }

  const results = await Promise.allSettled(tasks);
  for (const result of results) {
    if (result.status === "rejected") {
      console.error("[google] lead notification failed", result.reason);
    }
  }
}


export type BookingRow = typeof bookings.$inferSelect;

export function serializeBooking(row: BookingRow) {
  return {
    id: row.id,
    projectId: row.projectId,
    leadId: row.leadId,
    name: row.name,
    email: row.email,
    notes: row.notes,
    startAt: row.startAt,
    endAt: row.endAt,
    timezone: row.timezone,
    status: row.status,
    createdAt: row.createdAt,
  };
}

export async function listProjectBookings(projectId: number, limit = 60) {
  return db
    .select()
    .from(bookings)
    .where(eq(bookings.projectId, projectId))
    .orderBy(desc(bookings.startAt))
    .limit(limit);
}

export async function listBookingsForLead(leadId: number) {
  return db
    .select()
    .from(bookings)
    .where(eq(bookings.leadId, leadId))
    .orderBy(desc(bookings.startAt))
    .limit(10);
}

export async function listAllBookings(limit = 100) {
  return db
    .select({
      booking: bookings,
      projectTitle: projects.title,
      customerEmail: users.email,
    })
    .from(bookings)
    .innerJoin(projects, eq(bookings.projectId, projects.id))
    .leftJoin(users, eq(projects.customerId, users.id))
    .orderBy(desc(bookings.startAt))
    .limit(limit);
}

export async function listAllBookingsGrouped() {
  const rows = await listAllBookings();
  const now = Date.now();
  const upcoming = rows
    .filter((row) => row.booking.status === "confirmed" && row.booking.startAt.getTime() >= now)
    .sort((a, b) => a.booking.startAt.getTime() - b.booking.startAt.getTime());
  const history = rows.filter(
    (row) => row.booking.status !== "confirmed" || row.booking.startAt.getTime() < now,
  );
  return { rows, upcoming, history };
}

export async function getOwnedBooking(bookingId: number, projectId: number, userId: string) {
  const rows = await db
    .select({ booking: bookings })
    .from(bookings)
    .innerJoin(projects, eq(bookings.projectId, projects.id))
    .where(
      and(
        eq(bookings.id, bookingId),
        eq(bookings.projectId, projectId),
        eq(projects.customerId, userId),
      ),
    )
    .limit(1);
  return rows[0]?.booking ?? null;
}

export async function getBookingById(bookingId: number) {
  const rows = await db.select().from(bookings).where(eq(bookings.id, bookingId)).limit(1);
  return rows[0] ?? null;
}

async function deleteCalendarEvent(input: { accessToken: string; eventId: string }) {
  const res = await fetch(
    `${CALENDAR_ENDPOINT}/calendars/primary/events/${encodeURIComponent(input.eventId)}?sendUpdates=all`,
    {
      method: "DELETE",
      headers: { Authorization: `Bearer ${input.accessToken}` },
    },
  );
  if (res.status === 404 || res.status === 410) return false;
  if (!res.ok) {
    const detail = await res.text();
    throw new Error(`Google Calendar delete failed (${res.status}): ${detail.slice(0, 200)}`);
  }
  return true;
}

async function updateCalendarEvent(input: {
  accessToken: string;
  eventId: string;
  timeZone: string;
  startAt: Date;
  endAt: Date;
}) {
  const res = await fetch(
    `${CALENDAR_ENDPOINT}/calendars/primary/events/${encodeURIComponent(input.eventId)}?sendUpdates=all`,
    {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${input.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        start: { dateTime: input.startAt.toISOString(), timeZone: input.timeZone },
        end: { dateTime: input.endAt.toISOString(), timeZone: input.timeZone },
      }),
    },
  );
  if (!res.ok) {
    const detail = await res.text();
    throw new Error(`Google Calendar update failed (${res.status}): ${detail.slice(0, 200)}`);
  }
  return true;
}

export async function cancelBookingRow(row: BookingRow) {
  if (row.status === "cancelled") return { calendarSynced: false, alreadyCancelled: true };

  const ownerRows = await db
    .select({ customerId: projects.customerId })
    .from(projects)
    .where(eq(projects.id, row.projectId))
    .limit(1);
  const token = ownerRows[0] ? await getAccessToken(ownerRows[0].customerId) : null;

  let calendarSynced = false;
  if (token && row.googleEventId) {
    try {
      calendarSynced = await deleteCalendarEvent({
        accessToken: token.accessToken,
        eventId: row.googleEventId,
      });
    } catch (err) {
      console.error("[google] failed to delete calendar event", err);
    }
  }

  await db.update(bookings).set({ status: "cancelled" }).where(eq(bookings.id, row.id));
  return { calendarSynced, alreadyCancelled: false };
}

export async function rescheduleBookingRow(row: BookingRow, startAt: Date) {
  if (row.status === "cancelled") return { ok: false as const, reason: "cancelled" };

  const settings = await findProjectSettings(row.projectId);
  if (!settings?.bookingEnabled) return { ok: false as const, reason: "booking_disabled" };

  const availability = await getProjectAvailability(row.projectId);
  if (!availability.ok) return { ok: false as const, reason: availability.reason };

  const offered = availability.slots.some(
    (slot) => new Date(slot.start).getTime() === startAt.getTime(),
  );
  if (!offered) return { ok: false as const, reason: "slot_unavailable" };

  const timeZone = isValidTimeZone(settings.timezone) ? settings.timezone : "UTC";
  const endAt = new Date(startAt.getTime() + settings.durationMinutes * 60 * 1000);

  const ownerRows = await db
    .select({ customerId: projects.customerId, title: projects.title })
    .from(projects)
    .where(eq(projects.id, row.projectId))
    .limit(1);
  const project = ownerRows[0];
  const token = project ? await getAccessToken(project.customerId) : null;
  if (!token) return { ok: false as const, reason: "not_connected" };

  let eventId = row.googleEventId;
  if (eventId) {
    await updateCalendarEvent({ accessToken: token.accessToken, eventId, timeZone, startAt, endAt });
  } else {
    eventId = await createCalendarEvent({
      accessToken: token.accessToken,
      timeZone,
      startAt,
      endAt,
      summary: `Call with ${row.name} — ${project.title}`,
      description: row.notes,
      attendeeEmail: row.email,
      attendeeName: row.name,
    });
  }

  const [updated] = await db
    .update(bookings)
    .set({ startAt, endAt, timezone: timeZone, googleEventId: eventId, status: "confirmed" })
    .where(eq(bookings.id, row.id))
    .returning();

  return { ok: true as const, booking: updated! };
}

export async function getRecentBookings(projectId: number, limit = 10) {
  return db
    .select()
    .from(bookings)
    .where(eq(bookings.projectId, projectId))
    .orderBy(bookings.startAt)
    .limit(limit);
}

export async function findLeadForBooking(projectId: number, email: string) {
  const rows = await db
    .select({ id: leads.id })
    .from(leads)
    .where(and(eq(leads.projectId, projectId), eq(leads.email, email)))
    .limit(1);
  return rows[0]?.id ?? null;
}

export function requestOrigin(req: Request) {
  const url = new URL(req.url);
  const proto =
    req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() ||
    url.protocol.replace(":", "");
  const host =
    req.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ||
    req.headers.get("host") ||
    url.host;
  return `${proto}://${host}`.replace(/\/+$/, "");
}

export function googleRedirectUri(req: Request) {
  const override = process.env.GOOGLE_REDIRECT_URI?.trim();
  if (override) return override;
  return `${requestOrigin(req)}/api/google/callback`;
}

export function hasRequiredGoogleScopes(scope: string) {
  const granted = scope.split(/\s+/).filter(Boolean);
  return GOOGLE_SCOPES.filter((item) => item.includes("googleapis.com")).every((item) =>
    granted.includes(item),
  );
}
