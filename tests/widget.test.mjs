import { test, expect } from "bun:test";
import {
  buildWidgetConfig,
  hostAllowed,
  normalizeHost,
  parseDomainList,
  widgetSnippet,
} from "../src/lib/widget.ts";
import { DEFAULT_CHAT_DESIGN } from "../src/lib/chat-design.ts";

test("normalizeHost strips scheme, path, port and www", () => {
  expect(normalizeHost("https://www.Example.com/path?q=1")).toBe("example.com");
  expect(normalizeHost("http://example.com:3000")).toBe("example.com");
  expect(normalizeHost("example.com.")).toBe("example.com");
  expect(normalizeHost("  EXAMPLE.COM  ")).toBe("example.com");
  expect(normalizeHost("")).toBe("");
});

test("parseDomainList dedupes, trims and drops junk", () => {
  expect(parseDomainList("example.com, www.example.com\n*.shop.io ;  ")).toEqual([
    "example.com",
    "*.shop.io",
  ]);
  expect(parseDomainList("")).toEqual([]);
  expect(parseDomainList(null)).toEqual([]);
  expect(parseDomainList("*")).toEqual([]);
});

test("an empty allowlist permits any host", () => {
  expect(hostAllowed("anything.test", [])).toBe(true);
});

test("exact hosts match regardless of www", () => {
  const list = parseDomainList("example.com");
  expect(hostAllowed("example.com", list)).toBe(true);
  expect(hostAllowed("www.example.com", list)).toBe(true);
  expect(hostAllowed("app.example.com", list)).toBe(false);
});

test("wildcards cover subdomains and the apex", () => {
  const list = parseDomainList("*.example.com");
  expect(hostAllowed("shop.example.com", list)).toBe(true);
  expect(hostAllowed("a.b.example.com", list)).toBe(true);
  expect(hostAllowed("example.com", list)).toBe(true);
  expect(hostAllowed("notexample.com", list)).toBe(false);
});

test("lookalike and suffix-trick hosts are rejected", () => {
  const list = parseDomainList("example.com");
  expect(hostAllowed("evil-example.com", list)).toBe(false);
  expect(hostAllowed("example.com.evil.net", list)).toBe(false);
  expect(hostAllowed("", list)).toBe(false);
});

test("widget snippet points at the loader with the project id", () => {
  const snippet = widgetSnippet("https://amigoaibot.vercel.app/", 12);
  expect(snippet).toContain('src="https://amigoaibot.vercel.app/widget.js"');
  expect(snippet).toContain('data-project="12"');
  expect(snippet).toContain('data-position="right"');
  expect(snippet).toContain('data-vertical="bottom"');
  expect(snippet).toContain("async");
});

test("widget snippet reflects the saved launcher position", () => {
  const leftTop = widgetSnippet("https://amigoaibot.vercel.app", 5, {
    side: "left",
    vertical: "top",
  });
  expect(leftTop).toContain('data-position="left"');
  expect(leftTop).toContain('data-vertical="top"');

  const fallback = widgetSnippet("https://amigoaibot.vercel.app", 5);
  expect(fallback).toContain('data-position="right"');
  expect(fallback).toContain('data-vertical="bottom"');
});

test("buildWidgetConfig carries branding, logo and greeting to the launcher", () => {
  const config = buildWidgetConfig({
    projectId: 10,
    brandName: "Acme",
    logoUrl: "https://cdn.test/logo.png",
    primaryColor: "#7c3aed",
    accentColor: "#d946ef",
    welcomeMessage: "Welcome! How can I help you today?",
    design: DEFAULT_CHAT_DESIGN,
  });
  expect(config.projectId).toBe(10);
  expect(config.label).toBe("Chat with Acme");
  expect(config.side).toBe("right");
  expect(config.vertical).toBe("bottom");
  expect(config.logoUrl).toBe("https://cdn.test/logo.png");
  expect(config.teaser).toBe("Welcome! How can I help you today?");
  expect(config.fontFamily).toContain("sans-serif");
});

test("buildWidgetConfig prefers the bubble message over the welcome message", () => {
  const config = buildWidgetConfig({
    projectId: 4,
    brandName: "",
    logoUrl: "",
    primaryColor: "#7c3aed",
    accentColor: "#d946ef",
    welcomeMessage: "Welcome back",
    design: { ...DEFAULT_CHAT_DESIGN, teaserText: "Need a hand?" },
  });
  expect(config.label).toBe("Chat with us");
  expect(config.teaser).toBe("Need a hand?");
});

test("buildWidgetConfig hides the logo and greeting when turned off", () => {
  const config = buildWidgetConfig({
    projectId: 7,
    brandName: "Acme",
    logoUrl: "https://cdn.test/logo.png",
    primaryColor: "#7c3aed",
    accentColor: "#d946ef",
    welcomeMessage: "Hello",
    design: { ...DEFAULT_CHAT_DESIGN, showLauncherLogo: false, showTeaser: false },
  });
  expect(config.logoUrl).toBe("");
  expect(config.teaser).toBe("");
});

test("buildWidgetConfig carries the launcher corner", () => {
  const config = buildWidgetConfig({
    projectId: 3,
    brandName: "Acme",
    logoUrl: "",
    primaryColor: "#7c3aed",
    accentColor: "#d946ef",
    welcomeMessage: "",
    design: { ...DEFAULT_CHAT_DESIGN, launcherSide: "left", launcherVertical: "top" },
  });
  expect(config.side).toBe("left");
  expect(config.vertical).toBe("top");
});
