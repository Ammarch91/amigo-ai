import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { workspaceSettings } from "@/lib/schema";
import { fail, handleError, ok, requireCustomerSession } from "@/lib/api";
import { audit } from "@/lib/audit";
import {
  DEFAULT_ACCENT_COLOR,
  DEFAULT_PRIMARY_COLOR,
  domainTakenByOther,
  getOrCreateWorkspace,
  isValidDomain,
  isValidHexColor,
  newDomainToken,
  normalizeDomain,
  serializeWorkspace,
} from "@/lib/workspace";
import { getUserPlan, hasPlanFeature } from "@/lib/plans";
import {
  CHAT_BUBBLE_STYLES,
  CHAT_BUTTON_STYLES,
  CHAT_DISCLAIMER_MAX,
  CHAT_FONTS,
  CHAT_LAUNCHER_SIDES,
  CHAT_LAUNCHER_VERTICALS,
  CHAT_SURFACES,
  CHAT_TEASER_MAX,
  CHAT_WELCOME_MAX,
  normalizeChatDesign,
  normalizeWelcomeMessage,
} from "@/lib/chat-design";

const schema = z.object({
  brandName: z.string().trim().max(80).optional(),
  logoUrl: z
    .string()
    .trim()
    .max(500)
    .refine(
      (value) => value === "" || /^https?:\/\/[^\s]+$/i.test(value),
      "Enter a full image URL starting with https://.",
    )
    .optional(),
  primaryColor: z.string().trim().optional(),
  accentColor: z.string().trim().optional(),
  supportEmail: z
    .string()
    .trim()
    .toLowerCase()
    .max(200)
    .refine(
      (value) => value === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value),
      "Enter a valid support email.",
    )
    .optional(),
  chatFooterNote: z.string().trim().max(200).optional(),
  welcomeMessage: z.string().max(CHAT_WELCOME_MAX).optional(),
  chatDesign: z
    .object({
      bubbleStyle: z.enum(CHAT_BUBBLE_STYLES),
      surface: z.enum(CHAT_SURFACES),
      font: z.enum(CHAT_FONTS),
      showAvatar: z.boolean(),
      showDisclaimer: z.boolean(),
      disclaimerText: z.string().max(CHAT_DISCLAIMER_MAX),
      showLauncherLogo: z.boolean(),
      showTeaser: z.boolean(),
      teaserText: z.string().max(CHAT_TEASER_MAX),
      launcherSide: z.enum(CHAT_LAUNCHER_SIDES),
      launcherVertical: z.enum(CHAT_LAUNCHER_VERTICALS),
      panelBackground: z.string().max(7),
      windowBackground: z.string().max(7),
      headerBackground: z.string().max(7),
      headerText: z.string().max(7),
      textColor: z.string().max(7),
      botBubbleBackground: z.string().max(7),
      inputBackground: z.string().max(7),
      inputText: z.string().max(7),
      sendButtonStyle: z.enum(CHAT_BUTTON_STYLES),
      sendButtonBackground: z.string().max(7),
      sendButtonText: z.string().max(7),
      borderColor: z.string().max(7),
    })
    .optional(),
  hideBranding: z.boolean().optional(),
  customDomain: z.string().trim().max(253).optional(),
});

export async function GET() {
  const auth = await requireCustomerSession();
  if ("error" in auth) return auth.error;
  try {
    const workspace = await getOrCreateWorkspace(auth.session.user.id);
    return ok({ workspace: serializeWorkspace(workspace) });
  } catch (err) {
    return handleError(err);
  }
}

export async function PATCH(req: Request) {
  const auth = await requireCustomerSession();
  if ("error" in auth) return auth.error;
  try {
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Check the workspace settings.", 422);
    }
    const input = parsed.data;

    if (input.primaryColor !== undefined && !isValidHexColor(input.primaryColor)) {
      return fail("Primary colour must be a hex value like #ea580c.", 422);
    }
    if (input.accentColor !== undefined && !isValidHexColor(input.accentColor)) {
      return fail("Accent colour must be a hex value like #fb923c.", 422);
    }

    const plan = await getUserPlan(auth.session.user.id);
    if (input.hideBranding === true && !hasPlanFeature(plan, "whiteLabel")) {
      return fail(
        plan.hasAccess
          ? "White-label branding is available on the Scale plan. Upgrade to hide Amigo branding."
          : "Choose a plan to use white-label branding.",
        402,
      );
    }
    if (
      input.customDomain !== undefined &&
      normalizeDomain(input.customDomain) !== "" &&
      !hasPlanFeature(plan, "customDomain")
    ) {
      return fail(
        plan.hasAccess
          ? "Custom domains are available on the Growth and Scale plans. Upgrade to connect your domain."
          : "Choose a plan to connect a custom domain.",
        402,
      );
    }
    if (
      input.customDomain !== undefined &&
      normalizeDomain(input.customDomain) !== "" &&
      plan.limits.maxCustomDomains !== null &&
      plan.limits.maxCustomDomains <= 0
    ) {
      return fail("Your current plan doesn't include a custom domain.", 402);
    }

    const current = await getOrCreateWorkspace(auth.session.user.id);

    let domainPatch: Partial<{
      customDomain: string;
      domainToken: string;
      domainVerifiedAt: Date | null;
    }> = {};
    if (input.customDomain !== undefined) {
      const domain = normalizeDomain(input.customDomain);
      if (domain === "") {
        domainPatch = { customDomain: "", domainToken: "", domainVerifiedAt: null };
      } else if (!isValidDomain(domain)) {
        return fail("Enter a valid domain like chat.yourbrand.com.", 422);
      } else {
        if (await domainTakenByOther(domain, auth.session.user.id)) {
          return fail("That domain is already connected to another workspace.", 409);
        }
        if (domain !== current.customDomain) {
          domainPatch = {
            customDomain: domain,
            domainToken: newDomainToken(),
            domainVerifiedAt: null,
          };
        }
      }
    }

    const [updated] = await db
      .update(workspaceSettings)
      .set({
        ...(input.brandName !== undefined ? { brandName: input.brandName } : {}),
        ...(input.logoUrl !== undefined
          ? { logoUrl: input.logoUrl, logoAssetId: input.logoUrl ? null : current.logoAssetId }
          : {}),
        ...(input.primaryColor !== undefined
          ? { primaryColor: input.primaryColor || DEFAULT_PRIMARY_COLOR }
          : {}),
        ...(input.accentColor !== undefined
          ? { accentColor: input.accentColor || DEFAULT_ACCENT_COLOR }
          : {}),
        ...(input.supportEmail !== undefined ? { supportEmail: input.supportEmail } : {}),
        ...(input.chatFooterNote !== undefined ? { chatFooterNote: input.chatFooterNote } : {}),
        ...(input.welcomeMessage !== undefined
          ? { welcomeMessage: normalizeWelcomeMessage(input.welcomeMessage) }
          : {}),
        ...(input.chatDesign !== undefined
          ? { chatDesign: normalizeChatDesign(input.chatDesign) }
          : {}),
        ...(input.hideBranding !== undefined ? { hideBranding: input.hideBranding } : {}),
        ...domainPatch,
        updatedAt: new Date(),
      })
      .where(eq(workspaceSettings.id, current.id))
      .returning();

    await audit({
      actorId: auth.session.user.id,
      actorRole: "customer",
      action: "workspace.update",
      entityType: "workspace",
      entityId: current.id,
      metadata: { keys: Object.keys(input) },
    });

    return ok({ workspace: serializeWorkspace(updated!) });
  } catch (err) {
    return handleError(err);
  }
}
