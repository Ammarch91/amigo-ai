import { test, expect } from "bun:test";
import {
  CHAT_BUBBLE_STYLES,
  CHAT_BUTTON_STYLES,
  CHAT_DESIGN_PRESETS,
  CHAT_FONTS,
  CHAT_LAUNCHER_SIDES,
  CHAT_LAUNCHER_VERTICALS,
  CHAT_SURFACES,
  DEFAULT_CHAT_DESIGN,
  DEFAULT_DISCLAIMER_TEXT,
  DEFAULT_WELCOME_MESSAGE,
  bubbleRadius,
  defaultChatDesign,
  findChatDesignPreset,
  fontStack,
  normalizeChatDesign,
  normalizeDisclaimer,
  normalizeTeaserText,
  normalizeWelcomeMessage,
  resolveTeaserText,
  sendButtonStyle,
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
    panelBackground: "#112233",
    windowBackground: "#223344",
    headerBackground: "#334455",
    headerText: "#FFFFFF",
    textColor: "#ddeeff",
    botBubbleBackground: "#445566",
    inputBackground: "#556677",
    inputText: "#eef2ff",
    sendButtonStyle: "solid",
    sendButtonBackground: "#ff0000",
    sendButtonText: "#000000",
    borderColor: "#667788",
  });
  expect(design).toEqual({
    bubbleStyle: "pill",
    surface: "glow",
    font: "serif",
    showAvatar: false,
    showDisclaimer: false,
    disclaimerText: "Answers can be wrong.",
    showLauncherLogo: true,
    showTeaser: true,
    teaserText: "",
    launcherSide: "right",
    launcherVertical: "bottom",
    panelBackground: "#112233",
    windowBackground: "#223344",
    headerBackground: "#334455",
    headerText: "#ffffff",
    textColor: "#ddeeff",
    botBubbleBackground: "#445566",
    inputBackground: "#556677",
    inputText: "#eef2ff",
    sendButtonStyle: "solid",
    sendButtonBackground: "#ff0000",
    sendButtonText: "#000000",
    borderColor: "#667788",
  });
});

test("normalizeChatDesign rejects unsafe colour values", () => {
  const design = normalizeChatDesign({
    panelBackground: "red",
    windowBackground: "javascript:alert(1)",
    headerBackground: "#12345",
    headerText: "#GGGGGG",
    textColor: " #ABCDEF ",
    borderColor: 42,
    sendButtonStyle: "rainbow",
  });
  expect(design.panelBackground).toBe(DEFAULT_CHAT_DESIGN.panelBackground);
  expect(design.windowBackground).toBe(DEFAULT_CHAT_DESIGN.windowBackground);
  expect(design.headerBackground).toBe(DEFAULT_CHAT_DESIGN.headerBackground);
  expect(design.headerText).toBe(DEFAULT_CHAT_DESIGN.headerText);
  expect(design.textColor).toBe("#abcdef");
  expect(design.borderColor).toBe(DEFAULT_CHAT_DESIGN.borderColor);
  expect(design.sendButtonStyle).toBe("gradient");
});

test("normalizeChatDesign keeps launcher and bubble greeting settings", () => {
  const design = normalizeChatDesign({
    showLauncherLogo: false,
    showTeaser: false,
    teaserText: "  Hi there!   Need a hand?  ",
  });
  expect(design.showLauncherLogo).toBe(false);
  expect(design.showTeaser).toBe(false);
  expect(design.teaserText).toBe("Hi there! Need a hand?");
  expect(normalizeChatDesign({ showLauncherLogo: "no", showTeaser: 1 }).showLauncherLogo).toBe(
    true,
  );
  expect(normalizeChatDesign({ showTeaser: null }).showTeaser).toBe(true);
  expect(normalizeChatDesign({ teaserText: 42 }).teaserText).toBe("");
  expect(normalizeChatDesign({ teaserText: "x".repeat(400) }).teaserText.length).toBe(160);
});

test("normalizeChatDesign keeps launcher position and ignores unknown corners", () => {
  const design = normalizeChatDesign({ launcherSide: "left", launcherVertical: "top" });
  expect(design.launcherSide).toBe("left");
  expect(design.launcherVertical).toBe("top");

  const fallback = normalizeChatDesign({ launcherSide: "centre", launcherVertical: "middle" });
  expect(fallback.launcherSide).toBe("right");
  expect(fallback.launcherVertical).toBe("bottom");
  expect(CHAT_LAUNCHER_SIDES).toEqual(["left", "right"]);
  expect(CHAT_LAUNCHER_VERTICALS).toEqual(["top", "bottom"]);
});

test("normalizeTeaserText trims, collapses whitespace and caps length", () => {
  expect(normalizeTeaserText("  Need a hand?\n".repeat(4))).toBe(
    "Need a hand? Need a hand? Need a hand? Need a hand?",
  );
  expect(normalizeTeaserText(null)).toBe("");
});

test("resolveTeaserText falls back to the welcome message and respects the toggle", () => {
  const base = DEFAULT_CHAT_DESIGN;
  expect(resolveTeaserText({ ...base, teaserText: "Hola" }, "Welcome!")).toBe("Hola");
  expect(resolveTeaserText({ ...base, teaserText: "   " }, "  Hello there  ")).toBe("Hello there");
  expect(resolveTeaserText({ ...base, teaserText: "" }, "")).toBe(DEFAULT_WELCOME_MESSAGE);
  expect(resolveTeaserText({ ...base, showTeaser: false, teaserText: "Hola" }, "Welcome!")).toBe(
    "",
  );
});

test("normalizeWelcomeMessage trims, collapses whitespace and caps length", () => {
  expect(normalizeWelcomeMessage("  Welcome!\n\nHow can I help?  ")).toBe(
    "Welcome! How can I help?",
  );
  expect(normalizeWelcomeMessage(null)).toBe("");
  expect(normalizeWelcomeMessage("x".repeat(400)).length).toBe(300);
  expect(DEFAULT_WELCOME_MESSAGE).toBe("Welcome! How can I help you today?");
});

test("sendButtonStyle uses the flat brand colour unless a solid colour is set", () => {
  const brand = sendButtonStyle({
    ...DEFAULT_CHAT_DESIGN,
    sendButtonStyle: "gradient",
    sendButtonText: "#111111",
  });
  expect(String(brand.backgroundColor)).toContain("var(--brand-from");
  expect(brand.backgroundImage).toBeUndefined();
  expect(brand.color).toBe("#111111");

  const solid = sendButtonStyle({
    ...DEFAULT_CHAT_DESIGN,
    sendButtonStyle: "solid",
    sendButtonBackground: "#00ff00",
    sendButtonText: "#000000",
  });
  expect(solid.backgroundColor).toBe("#00ff00");
  expect(solid.backgroundImage).toBeUndefined();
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
  expect(CHAT_BUTTON_STYLES).toEqual(["gradient", "solid"]);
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
    expect(preset.design.panelBackground).toMatch(/^#[0-9a-f]{6}$/i);
    expect(preset.design.windowBackground).toMatch(/^#[0-9a-f]{6}$/i);
    expect(preset.design.headerBackground).toMatch(/^#[0-9a-f]{6}$/i);
    expect(preset.design.borderColor).toMatch(/^#[0-9a-f]{6}$/i);
  }
});

test("findChatDesignPreset looks presets up by id", () => {
  expect(findChatDesignPreset("aurora")?.name).toBe("Aurora");
  expect(findChatDesignPreset("missing")).toBeNull();
});
