import { test, expect } from "bun:test";
import { safeNotificationLink } from "../src/lib/notifications.ts";
import { timeAgo } from "../src/lib/format.ts";

test("safeNotificationLink keeps internal dashboard paths", () => {
  expect(safeNotificationLink("/dashboard/leads")).toBe("/dashboard/leads");
  expect(safeNotificationLink("  /dashboard/plan  ")).toBe("/dashboard/plan");
  expect(safeNotificationLink("/dashboard/notifications?tab=all")).toBe(
    "/dashboard/notifications?tab=all",
  );
});

test("safeNotificationLink rejects external and malformed links", () => {
  expect(safeNotificationLink("https://evil.example/phish")).toBeNull();
  expect(safeNotificationLink("//evil.example")).toBeNull();
  expect(safeNotificationLink("javascript:alert(1)")).toBeNull();
  expect(safeNotificationLink("dashboard/leads")).toBeNull();
  expect(safeNotificationLink("/dashboard/le ads")).toBeNull();
  expect(safeNotificationLink("/dashboard/a\\b")).toBeNull();
  expect(safeNotificationLink("")).toBeNull();
  expect(safeNotificationLink(null)).toBeNull();
  expect(safeNotificationLink(undefined)).toBeNull();
});

test("safeNotificationLink caps stored length at 300 chars", () => {
  const long = `/${"a".repeat(400)}`;
  const result = safeNotificationLink(long);
  expect(result).not.toBeNull();
  expect(result.length).toBe(300);
});

test("timeAgo gives friendly relative labels and never goes negative", () => {
  const now = new Date("2026-01-01T12:00:00.000Z");
  expect(timeAgo(now, now)).toBe("just now");
  expect(timeAgo(new Date("2026-01-01T11:55:00.000Z"), now)).toBe("5m ago");
  expect(timeAgo(new Date("2026-01-01T09:00:00.000Z"), now)).toBe("3h ago");
  expect(timeAgo(new Date("2025-12-29T12:00:00.000Z"), now)).toBe("3d ago");
  expect(timeAgo(new Date("2026-01-01T12:00:05.000Z"), now)).toBe("just now");
  expect(timeAgo(null, now)).toBe("");
  expect(timeAgo("not-a-date", now)).toBe("");
});
