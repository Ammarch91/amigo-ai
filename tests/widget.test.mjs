import { test, expect } from "bun:test";
import {
  hostAllowed,
  normalizeHost,
  parseDomainList,
  widgetSnippet,
} from "../src/lib/widget.ts";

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
  expect(snippet).toContain("async");
});
