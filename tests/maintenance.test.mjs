import { test, expect } from "bun:test";
import {
  defaultMaintenanceSettings,
  isMaintenanceExemptPath,
  normalizeMaintenanceSettings,
} from "../src/lib/maintenance.ts";

test("normalizeMaintenanceSettings falls back to defaults for invalid input", () => {
  expect(normalizeMaintenanceSettings(null)).toEqual(defaultMaintenanceSettings);
  expect(normalizeMaintenanceSettings("nope")).toEqual(defaultMaintenanceSettings);
  expect(normalizeMaintenanceSettings([])).toEqual(defaultMaintenanceSettings);
  expect(normalizeMaintenanceSettings({ enabled: "yes", title: "  ", message: 42 })).toEqual(
    defaultMaintenanceSettings,
  );
});

test("normalizeMaintenanceSettings keeps valid values and trims fields", () => {
  expect(
    normalizeMaintenanceSettings({
      enabled: true,
      title: "  Back soon  ",
      message: "  We are upgrading  ",
      expectedReturn: "  18:00 UTC  ",
    }),
  ).toEqual({
    enabled: true,
    title: "Back soon",
    message: "We are upgrading",
    expectedReturn: "18:00 UTC",
  });
});

test("normalizeMaintenanceSettings caps long fields", () => {
  const result = normalizeMaintenanceSettings({
    enabled: true,
    title: "t".repeat(500),
    message: "m".repeat(5000),
    expectedReturn: "r".repeat(500),
  });
  expect(result.title.length).toBe(120);
  expect(result.message.length).toBe(1200);
  expect(result.expectedReturn.length).toBe(160);
  expect(result.enabled).toBe(true);
});

test("isMaintenanceExemptPath exempts admin, api, maintenance and static assets", () => {
  expect(isMaintenanceExemptPath("/maintenance")).toBe(true);
  expect(isMaintenanceExemptPath("/maintenance/status")).toBe(true);
  expect(isMaintenanceExemptPath("/admin")).toBe(true);
  expect(isMaintenanceExemptPath("/admin/settings")).toBe(true);
  expect(isMaintenanceExemptPath("/admin/login")).toBe(true);
  expect(isMaintenanceExemptPath("/api/health")).toBe(true);
  expect(isMaintenanceExemptPath("/_next/static/chunks/main.js")).toBe(true);
  expect(isMaintenanceExemptPath("/favicon.ico")).toBe(true);
  expect(isMaintenanceExemptPath("/widget.js")).toBe(true);
});

test("isMaintenanceExemptPath blocks public site and dashboard routes", () => {
  expect(isMaintenanceExemptPath("/")).toBe(false);
  expect(isMaintenanceExemptPath("/pricing")).toBe(false);
  expect(isMaintenanceExemptPath("/contact")).toBe(false);
  expect(isMaintenanceExemptPath("/auth/sign-in")).toBe(false);
  expect(isMaintenanceExemptPath("/dashboard")).toBe(false);
  expect(isMaintenanceExemptPath("/dashboard/leads")).toBe(false);
  expect(isMaintenanceExemptPath("/dashboard/executions")).toBe(false);
});
