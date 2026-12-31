"use client";

import Image from "next/image";
import { MessageCircle, Send, Sparkles } from "lucide-react";
import type { ChatDesign } from "@/lib/chat-design";
import { bubbleRadius, chatSurfaceStyle, fontStack, resolveTeaserText } from "@/lib/chat-design";

export function ChatBrandPreview({
  brandName,
  logoUrl,
  primaryColor,
  accentColor,
  chatFooterNote,
  hideBranding,
  welcomeMessage,
  design,
}: {
  brandName: string;
  logoUrl: string;
  primaryColor: string;
  accentColor: string;
  chatFooterNote: string;
  hideBranding: boolean;
  welcomeMessage: string;
  design: ChatDesign;
}) {
  const label = brandName.trim() || "Your brand";
  const initial = label.slice(0, 1).toUpperCase();
  const radius = bubbleRadius(design.bubbleStyle);
  const assistantRadius = { borderRadius: radius, borderTopLeftRadius: Math.min(radius, 6) };
  const userRadius = { borderRadius: radius, borderTopRightRadius: Math.min(radius, 6) };
  const welcome = welcomeMessage.trim() || "Welcome! How can I help you today?";
  const teaser = resolveTeaserText(design, welcomeMessage);
  const showLauncherLogo = design.showLauncherLogo && Boolean(logoUrl);
  const teaserBubble = teaser ? (
    <div
      className="line-clamp-3 max-w-[170px] rounded-2xl border px-3 py-2 text-[11px] leading-snug shadow-lg"
      style={{
        backgroundColor: design.panelBackground,
        borderColor: design.borderColor,
        color: design.textColor,
        fontFamily: fontStack(design.font),
      }}
    >
      {teaser}
    </div>
  ) : null;
  const launcher = (
    <span
      className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full text-white shadow-lg"
      style={{ backgroundImage: `linear-gradient(135deg, ${primaryColor}, ${accentColor})` }}
      aria-hidden="true"
    >
      {showLauncherLogo ? (
        <Image
          src={logoUrl}
          alt=""
          width={30}
          height={30}
          className="h-[30px] w-[30px] rounded-full bg-white object-contain p-0.5"
          unoptimized
        />
      ) : (
        <MessageCircle className="h-5 w-5" />
      )}
    </span>
  );
  const sendStyle =
    design.sendButtonStyle === "solid"
      ? { backgroundColor: design.sendButtonBackground, color: design.sendButtonText }
      : {
          backgroundImage: `linear-gradient(120deg, ${primaryColor}, ${accentColor})`,
          color: design.sendButtonText,
        };

  return (
    <div className="space-y-3">
      <div
        className="overflow-hidden rounded-2xl border"
        style={
          {
            "--brand-from": primaryColor,
            "--brand-to": accentColor,
            backgroundColor: design.panelBackground,
            borderColor: design.borderColor,
            fontFamily: fontStack(design.font),
          } as React.CSSProperties
        }
      >
      <div
        className="flex items-center gap-2.5 border-b px-4 py-3"
        style={{
          backgroundColor: design.headerBackground,
          borderColor: design.borderColor,
          color: design.headerText,
        }}
      >
        {logoUrl ? (
          <Image
            src={logoUrl}
            alt=""
            width={32}
            height={32}
            className="h-8 w-8 rounded-lg border border-white/10 bg-white/[0.06] object-contain p-0.5"
            unoptimized
          />
        ) : (
          <span
            className="flex h-8 w-8 items-center justify-center rounded-lg text-sm font-semibold text-white"
            style={{ backgroundImage: `linear-gradient(135deg, ${primaryColor}, ${accentColor})` }}
          >
            {initial}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold" style={{ color: design.headerText }}>
            {label}
          </p>
          <p className="truncate text-[11px] text-zinc-500">AI assistant</p>
        </div>
      </div>

      <div className="space-y-3 p-4" style={{ backgroundColor: design.windowBackground, ...chatSurfaceStyle(design.surface) }}>
        <div className="flex items-start gap-2">
          {design.showAvatar ? (
            <span
              className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-lg"
              style={{
                backgroundColor: `color-mix(in srgb, ${primaryColor} 16%, transparent)`,
                color: primaryColor,
              }}
            >
              {logoUrl ? (
                <Image
                  src={logoUrl}
                  alt=""
                  width={24}
                  height={24}
                  className="h-full w-full object-contain p-0.5"
                  unoptimized
                />
              ) : (
                <Sparkles className="h-3 w-3" aria-hidden="true" />
              )}
            </span>
          ) : null}
          <div
            className="max-w-[85%] border px-3.5 py-2.5 text-xs"
            style={{
              ...assistantRadius,
              backgroundColor: design.botBubbleBackground,
              borderColor: design.borderColor,
              color: design.textColor,
            }}
          >
            {welcome}
          </div>
        </div>

        <div className="flex items-start justify-end gap-2">
          <div
            className="max-w-[85%] px-3.5 py-2.5 text-xs text-white"
            style={{
              ...userRadius,
              backgroundImage: `linear-gradient(120deg, ${primaryColor}, ${accentColor})`,
            }}
          >
            I&apos;d like to book a call.
          </div>
          {design.showAvatar ? (
            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-white/[0.06] text-[10px] font-semibold text-zinc-300">
              You
            </span>
          ) : null}
        </div>

        <div
          className="flex items-center gap-2 rounded-xl border px-3 py-2"
          style={{ backgroundColor: design.inputBackground, borderColor: design.borderColor }}
        >
          <span className="flex-1 truncate text-xs" style={{ color: design.inputText, opacity: 0.6 }}>
            Type your message…
          </span>
          <span
            className="flex h-6 w-6 items-center justify-center rounded-lg"
            style={sendStyle}
          >
            <Send className="h-3 w-3" />
          </span>
        </div>

        {design.showDisclaimer && design.disclaimerText.trim() ? (
          <p className="text-[10px] leading-snug" style={{ color: design.textColor, opacity: 0.6 }}>
            {design.disclaimerText}
          </p>
        ) : null}
      </div>

      <div
        className="border-t px-4 py-2.5 text-center text-[11px] text-zinc-600"
        style={{ borderColor: design.borderColor }}
      >
        {chatFooterNote.trim() ? (
          <p className="mb-1 text-zinc-500">{chatFooterNote}</p>
        ) : null}
        {hideBranding ? <p>{label}</p> : <p>Powered by Amigo AI</p>}
      </div>
      </div>

      <div className="relative h-28 overflow-hidden rounded-2xl border border-dashed border-white/10 bg-white/[0.02]">
        <div
          className={`absolute flex max-w-[90%] items-end gap-2 ${
            design.launcherSide === "left" ? "left-3" : "right-3"
          } ${design.launcherVertical === "top" ? "top-3" : "bottom-3"}`}
        >
          {design.launcherSide === "left" ? (
            <>
              {launcher}
              {teaserBubble}
            </>
          ) : (
            <>
              {teaserBubble}
              {launcher}
            </>
          )}
        </div>
      </div>
      <p className="text-center text-[10px] text-zinc-600">
        Floating bubble · {design.launcherVertical} {design.launcherSide} of your website
        {design.showLauncherLogo && !logoUrl ? " — upload a logo to show it here" : ""}
      </p>
    </div>
  );
}
