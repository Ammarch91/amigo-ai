import { test, expect } from "bun:test";
import {
  adjustToSendWindow,
  campaignFromRow,
  normalizeSteps,
  parseDraftJson,
  parseUnsubscribeToken,
  unsubscribeToken,
  DEFAULT_RESCUE_STEPS,
  nextSendAtForStep,
} from "../src/lib/lead-rescue.ts";

const WINDOW = { timezone: "UTC", workdayStartHour: 9, workdayEndHour: 17 };

test("normalizeSteps falls back to the default 24h/3d/7d sequence", () => {
  const steps = normalizeSteps([]);
  expect(steps.map((step) => step.hours)).toEqual([24, 72, 168]);
  expect(steps).not.toBe(DEFAULT_RESCUE_STEPS);
});

test("normalizeSteps drops invalid and non-increasing delays", () => {
  const steps = normalizeSteps([
    { hours: 24, subject: "Hi", body: "One" },
    { hours: 12, subject: "Duplicate", body: "" },
    { hours: 72, subject: "", body: "" },
    { hours: 0, subject: "", body: "" },
  ]);
  expect(steps.map((step) => step.hours)).toEqual([24, 72]);
  expect(steps[0].subject).toBe("Hi");
});

test("normalizeSteps caps the number of steps at five", () => {
  const input = Array.from({ length: 8 }, (_, i) => ({
    hours: (i + 1) * 12,
    subject: "",
    body: "",
  }));
  expect(normalizeSteps(input)).toHaveLength(5);
});

test("adjustToSendWindow keeps times that already sit inside the window", () => {
  const inside = new Date("2026-03-02T10:30:00.000Z");
  expect(adjustToSendWindow(inside, WINDOW).toISOString()).toBe(inside.toISOString());
});

test("adjustToSendWindow moves early times to the window start", () => {
  const early = new Date("2026-03-02T04:15:00.000Z");
  expect(adjustToSendWindow(early, WINDOW).toISOString()).toBe("2026-03-02T09:00:00.000Z");
});

test("adjustToSendWindow pushes late times to the next day", () => {
  const late = new Date("2026-03-02T20:00:00.000Z");
  expect(adjustToSendWindow(late, WINDOW).toISOString()).toBe("2026-03-03T09:00:00.000Z");
});

test("adjustToSendWindow respects the campaign timezone", () => {
  // 10:00 UTC is 05:00 in New York (EST), before the 09:00 window start.
  const morning = new Date("2026-01-15T10:00:00.000Z");
  const adjusted = adjustToSendWindow(morning, {
    timezone: "America/New_York",
    workdayStartHour: 9,
    workdayEndHour: 17,
  });
  // 09:00 EST == 14:00 UTC.
  expect(adjusted.toISOString()).toBe("2026-01-15T14:00:00.000Z");
});

test("adjustToSendWindow is a no-op when the window is invalid", () => {
  const date = new Date("2026-03-02T04:15:00.000Z");
  expect(
    adjustToSendWindow(date, { timezone: "UTC", workdayStartHour: 17, workdayEndHour: 9 }),
  ).toBe(date);
});

test("nextSendAtForStep adds the delay and lands in the window", () => {
  const enrolledAt = new Date("2026-03-02T08:00:00.000Z");
  const next = nextSendAtForStep(enrolledAt, { hours: 24, subject: "", body: "" }, WINDOW);
  expect(next.toISOString()).toBe("2026-03-03T09:00:00.000Z");
});

test("unsubscribe tokens round-trip and reject tampering", () => {
  const token = unsubscribeToken(42);
  expect(parseUnsubscribeToken(token)).toBe(42);
  expect(parseUnsubscribeToken(token.replace(/\..+$/, ".tampered"))).toBeNull();
  expect(parseUnsubscribeToken("not-a-token")).toBeNull();
  expect(parseUnsubscribeToken("0.abc")).toBeNull();
});

test("parseDraftJson extracts JSON from a noisy model response", () => {
  const parsed = parseDraftJson(
    'Sure!\n{"subject": "Quick follow-up", "body": "Hi Sam,\\n\\nJust checking in."}\nThanks',
  );
  expect(parsed?.subject).toBe("Quick follow-up");
  expect(parsed?.body).toContain("Just checking in.");
  expect(parseDraftJson("no json here")).toBeNull();
});

test("campaignFromRow applies safe defaults for a missing campaign", () => {
  const config = campaignFromRow(null);
  expect(config.enabled).toBe(false);
  expect(config.timezone).toBe("UTC");
  expect(config.maxEmails).toBe(3);
  expect(config.steps.map((step) => step.hours)).toEqual([24, 72, 168]);
});

import { renderLeadRescueEmail } from "../src/lib/email-html.ts";

test("rescue email renders branded HTML and escapes user copy", () => {
  const { html, text } = renderLeadRescueEmail({
    subject: "Quick question about <script>",
    body: 'Hi Sam,\n\nInterested in "premium" <b>plans</b>?\n\nBest,\nSarah',
    businessName: "Acme & Co",
    agentName: "Sarah",
    unsubscribeUrl: "https://example.com/api/lead-rescue/unsubscribe?token=abc",
    replyTo: "owner@example.com",
  });

  expect(html).toContain("https://example.com/api/lead-rescue/unsubscribe?token=abc");
  expect(html).toContain("mailto:owner@example.com");
  expect(html).toContain("Acme &amp; Co");
  expect(html).not.toContain("<script>");
  expect(html).not.toContain("<b>plans</b>");
  expect(html).toContain("Warm regards");
  expect(text).toContain("unsubscribe");
});

test("rescue email linkifies plain URLs in the body", () => {
  const { html } = renderLeadRescueEmail({
    subject: "Details",
    body: "See https://example.com/pricing for pricing.",
    businessName: "Acme",
    agentName: "Sam",
    unsubscribeUrl: "https://example.com/unsub",
  });
  expect(html).toContain('<a href="https://example.com/pricing"');
  expect(html).not.toContain("mailto:");
});

import { buildGmailRaw } from "../src/lib/google.ts";

function mimeParts(raw) {
  const boundary = raw.match(/boundary="([^"]+)"/)[1];
  return raw.split(`--${boundary}`).slice(1, -1);
}

function decodePart(part) {
  const [, encoded] = part.split("\r\n\r\n");
  return Buffer.from(encoded.replace(/[\r\n]/g, ""), "base64").toString("utf8");
}

test("gmail raw message becomes a multipart alternative with both parts", () => {
  const raw = buildGmailRaw({
    to: "lead@example.com",
    subject: "Booking follow-up",
    body: "Hello there",
    html: "<p>Hello there</p>",
    boundary: "b1",
  });

  expect(raw).toContain('Content-Type: multipart/alternative; boundary="b1"');
  expect(raw.endsWith("--b1--\r\n")).toBe(true);
  expect(raw.split("\r\n").every((line) => line.length < 1000)).toBe(true);

  const [textPart, htmlPart] = mimeParts(raw);
  expect(textPart).toContain('Content-Type: text/plain; charset="UTF-8"');
  expect(decodePart(textPart)).toBe("Hello there");
  expect(htmlPart).toContain('Content-Type: text/html; charset="UTF-8"');
  expect(decodePart(htmlPart)).toBe("<p>Hello there</p>");
});

test("gmail raw message encodes non-ascii subjects and blocks header injection", () => {
  const raw = buildGmailRaw({
    to: "lead@example.com\r\nBcc: evil@example.com",
    subject: "Café ☕",
    body: "Hi",
  });

  expect(raw).not.toMatch(/\r\nBcc:/i);
  const headerLines = raw.split("\r\n").filter((line) => /^[A-Za-z-]+:/.test(line));
  expect(headerLines.filter((line) => /^Bcc:/i.test(line))).toHaveLength(0);
  expect(headerLines.filter((line) => /^To:/i.test(line))).toHaveLength(1);
  expect(raw).toMatch(/Subject: =\?UTF-8\?B\?/);
});

import { replyToken, parseReplyToken } from "../src/lib/lead-rescue.ts";
import { replyTokenFromValues, emailFromValue } from "../src/lib/reply-inbound.ts";

test("reply tokens round-trip and reject tampering", () => {
  const token = replyToken(42);
  expect(parseReplyToken(token)).toBe(42);
  expect(parseReplyToken(token.replace(/^42\./, "43."))).toBeNull();
  expect(parseReplyToken(`reply+${token}`)).toBe(42);
  expect(parseReplyToken("not-a-token")).toBeNull();
});

test("reply tokens are not interchangeable with unsubscribe tokens", () => {
  const unsubscribe = unsubscribeToken(7);
  expect(parseReplyToken(unsubscribe)).toBeNull();
});

test("reply recipient extraction finds the signed token in provider payloads", () => {
  expect(replyTokenFromValues(["reply+" + replyToken(9) + "@in.example.com"])).toBe(9);
  expect(replyTokenFromValues(["Support <reply+" + replyToken(11) + "@in.example.com>"])).toBe(11);
  expect(replyTokenFromValues(["someone@example.com"])).toBeNull();
  expect(replyTokenFromValues(["reply+999.bogus@in.example.com"])).toBeNull();
});

test("sender email extraction handles display names and display formats", () => {
  expect(emailFromValue("Jane Lead <jane@example.com>")).toBe("jane@example.com");
  expect(emailFromValue("jane@example.com")).toBe("jane@example.com");
  expect(emailFromValue("not an email")).toBe("");
});
