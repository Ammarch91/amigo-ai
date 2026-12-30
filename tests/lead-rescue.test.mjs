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
