import { afterEach, test, expect } from "bun:test";
import { normalizeChatHost, normalizeChatSource } from "../src/lib/conversations.ts";
import { replyDetectionStatus } from "../src/lib/lead-rescue.ts";

const ENV_KEYS = ["LEAD_RESCUE_INBOUND_DOMAIN", "LEAD_RESCUE_WEBHOOK_SECRET", "CRON_SECRET"];
const saved = Object.fromEntries(ENV_KEYS.map((key) => [key, process.env[key]]));

afterEach(() => {
  for (const key of ENV_KEYS) {
    if (saved[key] === undefined) delete process.env[key];
    else process.env[key] = saved[key];
  }
});

test("normalizeChatSource keeps known sources and defaults to chat", () => {
  expect(normalizeChatSource("widget")).toBe("widget");
  expect(normalizeChatSource("domain")).toBe("domain");
  expect(normalizeChatSource("email")).toBe("chat");
  expect(normalizeChatSource(undefined)).toBe("chat");
});

test("normalizeChatHost reduces URLs and casing to a bare hostname", () => {
  expect(normalizeChatHost("Shop.Example.com")).toBe("shop.example.com");
  expect(normalizeChatHost("HTTPS://Shop.Example.com:443/path?x=1")).toBe("shop.example.com");
  expect(normalizeChatHost("  localhost:3000 ")).toBe("localhost");
  expect(normalizeChatHost("bad host")).toBe("");
  expect(normalizeChatHost("")).toBe("");
  expect(normalizeChatHost(null)).toBe("");
});

test("reply detection needs both the inbound domain and a secret", () => {
  delete process.env.LEAD_RESCUE_INBOUND_DOMAIN;
  delete process.env.LEAD_RESCUE_WEBHOOK_SECRET;
  delete process.env.CRON_SECRET;
  expect(replyDetectionStatus()).toEqual({
    inboundDomain: "",
    webhookSecretConfigured: false,
    ready: false,
  });

  process.env.LEAD_RESCUE_INBOUND_DOMAIN = "@In.Example.com";
  expect(replyDetectionStatus()).toEqual({
    inboundDomain: "in.example.com",
    webhookSecretConfigured: false,
    ready: false,
  });

  process.env.LEAD_RESCUE_WEBHOOK_SECRET = "secret";
  expect(replyDetectionStatus()).toEqual({
    inboundDomain: "in.example.com",
    webhookSecretConfigured: true,
    ready: true,
  });

  delete process.env.LEAD_RESCUE_WEBHOOK_SECRET;
  process.env.CRON_SECRET = "shared";
  expect(replyDetectionStatus().ready).toBe(true);
});
