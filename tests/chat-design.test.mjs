import { test, expect } from "bun:test";
import {
  CHAT_BUBBLE_STYLES,
  CHAT_DESIGN_PRESETS,
  CHAT_FONTS,
  CHAT_SURFACES,
  DEFAULT_CHAT_DESIGN,
  DEFAULT_DISCLAIMER_TEXT,
  bubbleRadius,
  defaultChatDesign,
  findChatDesignPreset,
  fontStack,
  normalizeChatDesign,
  normalizeDisclaimer,
} from "../src/lib/chat-design.ts";

test("default chat design is dark, rounded and keeps the disclaimer", () => {
  expect(DEFAULT_CHAT_DESIGN.bubbleStyle).toBe("rounded");
  expect(DEFAULT_CHAT_DESIGN.surface).toBe("plain");
  expect(DEFAULT_CHAT_DESIGN.font).toBe("sans");
  expect(DEFAULT_CHAT_DESIGN.showAvatar).toBe(true);
  expect(DEFAULT_CHAT_DESIGN.showDisclaimer).toBe(true);
  expect(DEFAULT_CHAT_DESIGN.disclaimerText).toBe(DEFAULT_DISCLAIMER_TEXT);
});

test("defaultChatDesign returns a fresh copy each time", () => {
  const first = defaultChatDesign();
  first.bubbleStyle = "square";
  expect(defaultChatDesign().bubbleStyle).toBe("rounded");
});

test("normalizeChatDesign fills defaults from an empty object", () => {
  expect(normalizeChatDesign({})).toEqual(DEFAULT_CHAT_DESIGN);
  expect(normalizeChatDesign(null)).toEqual(DEFAULT_CHAT_DESIGN);
  expect(normalizeChatDesign("nope")).toEqual(DEFAULT_CHAT_DESIGN);
});

test("normalizeChatDesign drops values outside the allowed sets", () => {
  const design = normalizeChatDesign({
    bubbleStyle: "hexagon",
    surface: "stars",
    font: "comic",
    showAvatar: "yes",
    showDisclaimer: 0,
    disclaimerText: 42,
  });
  expect(design.bubbleStyle).toBe("rounded");
  expect(design.surface).toBe("plain");
  expect(design.font).toBe("sans");
  expect(design.showAvatar).toBe(true);
  expect(design.showDisclaimer).toBe(true);
  expect(design.disclaimerText).toBe(DEFAULT_DISCLAIMER_TEXT);
});

test("normalizeChatDesign keeps valid choices", () => {
  const design = normalizeChatDesign({
    bubbleStyle: "pill",
    surface: "glow",
    font: "serif",
    showAvatar: false,
    showDisclaimer: false,
    disclaimerText: "  Answers can be   wrong.  ",
  });
  expect(design).toEqual({
    bubbleStyle: "pill",
    surface: "glow",
    font: "serif",
    showAvatar: false,
    showDisclaimer: false,
    disclaimerText: "Answers can be wrong.",
  });
});

test("normalizeDisclaimer collapses whitespace and caps the length", () => {
  expect(normalizeDisclaimer("  a\n\nb\tc  ")).toBe("a b c");
  expect(normalizeDisclaimer("")).toBe("");
  expect(normalizeDisclaimer(null)).toBe("");
  expect(normalizeDisclaimer("x".repeat(400)).length).toBe(240);
});

test("bubbleRadius maps every style to a sane corner radius", () => {
  for (const style of CHAT_BUBBLE_STYLES) {
    const radius = bubbleRadius(style);
    expect(radius).toBeGreaterThan(0);
    expect(radius).toBeLessThanOrEqual(24);
  }
  expect(bubbleRadius("square")).toBeLessThan(bubbleRadius("pill"));
});

test("fontStack returns a non-empty stack for every font", () => {
  for (const font of CHAT_FONTS) {
    expect(fontStack(font).length).toBeGreaterThan(5);
  }
  expect(fontStack("mono")).toContain("monospace");
});

test("presets are unique, use valid colours and valid options", () => {
  const ids = new Set(CHAT_DESIGN_PRESETS.map((preset) => preset.id));
  expect(ids.size).toBe(CHAT_DESIGN_PRESETS.length);
  for (const preset of CHAT_DESIGN_PRESETS) {
    expect(preset.primaryColor).toMatch(/^#[0-9a-f]{6}$/i);
    expect(preset.accentColor).toMatch(/^#[0-9a-f]{6}$/i);
    expect(CHAT_BUBBLE_STYLES).toContain(preset.design.bubbleStyle);
    expect(CHAT_SURFACES).toContain(preset.design.surface);
    expect(CHAT_FONTS).toContain(preset.design.font);
  }
});

test("findChatDesignPreset looks presets up by id", () => {
  expect(findChatDesignPreset("aurora")?.name).toBe("Aurora");
  expect(findChatDesignPreset("missing")).toBeNull();
});
