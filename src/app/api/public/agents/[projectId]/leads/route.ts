import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { after } from "next/server";
import { db } from "@/lib/db";
import { agents, leads, projects } from "@/lib/schema";
import { fail, guardRateLimit, ok } from "@/lib/api";
import { notify, notifyAdmins } from "@/lib/notifications";
import { audit } from "@/lib/audit";
import { dispatchProjectWebhooks } from "@/lib/webhooks";
import { dispatchProjectWorkflows } from "@/lib/workflows";
import { dispatchGoogleLeadNotifications } from "@/lib/google";
import { linkConversationToLead, normalizeChatHost, normalizeChatSource } from "@/lib/conversations";
import { appUrl } from "@/lib/app-url";
import { getUserPlan } from "@/lib/plans";
import { maybeEnrollLead } from "@/lib/lead-rescue";

const schema = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(120),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(200)
    .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Enter a valid email address."),
  phone: z.string().trim().max(60).default(""),
  message: z.string().trim().max(2000).default(""),
  transcript: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().trim().min(1).max(2000),
      }),
    )
    .max(30)
    .default([]),
  sessionId: z.string().trim().max(80).optional(),
  source: z.string().trim().max(20).optional(),
  host: z.string().trim().max(200).optional(),
});

async function projectIdFrom(context: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await context.params;
  const parsed = z.coerce.number().int().positive().safeParse(projectId);
  return parsed.success ? parsed.data : null;
}

export async function POST(req: Request, context: { params: Promise<{ projectId: string }> }) {
  const projectId = await projectIdFrom(context);
  if (!projectId) return fail("Chat not found.", 404);

  const limited = await guardRateLimit(req, `public-agent-leads:${projectId}`, 5, 60_000);
  if (limited) return limited;

  try {
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Check your details and try again.", 422);
    }
    const input = parsed.data;
    const transcriptChars = input.transcript.reduce((sum, message) => sum + message.content.length, 0);
    if (transcriptChars > 16000) {
      return fail("This conversation is too long to attach. Please start a new chat and try again.", 422);
    }

    const rows = await db
      .select({ agent: agents, customerId: projects.customerId })
      .from(agents)
      .innerJoin(projects, eq(agents.projectId, projects.id))
      .where(and(eq(agents.projectId, projectId), eq(agents.status, "ready")))
      .limit(1);
    const row = rows[0];
    if (!row) return fail("This chat isn't available right now.", 404);

    const plan = await getUserPlan(row.customerId);
    if (!plan.hasAccess) {
      return fail("This form is temporarily unavailable. Please contact the business directly.", 402);
    }

    const [lead] = await db
      .insert(leads)
      .values({
        projectId,
        agentId: row.agent.id,
        name: input.name,
        email: input.email,
        phone: input.phone,
        message: input.message,
        source: normalizeChatSource(input.source),
        host: normalizeChatHost(input.host),
        transcript: input.transcript,
      })
      .returning();

    if (!lead) return fail("Could not save your details. Please try again.", 500);

    try {
      await linkConversationToLead({
        projectId,
        sessionId: input.sessionId ?? null,
        leadId: lead.id,
        name: lead.name,
        email: lead.email,
      });
    } catch (linkError) {
      console.error("[public-agent-leads] could not link conversation", linkError);
    }

    await Promise.all([
      notifyAdmins({
        type: "lead_created",
        title: `New lead: ${input.name}`,
        body: `${input.email} shared their details through ${row.agent.name || "an agent"}.`,
        link: `/admin/leads/${lead.id}`,
      }),
      notify({
        audience: "customer",
        userId: row.customerId,
        type: "lead_created",
        title: `New lead: ${input.name}`,
        body: `${input.email} shared their details through ${row.agent.name || "your agent"}.`,
        link: `/dashboard/leads/${lead.id}`,
      }),
      audit({
        actorRole: "system",
        action: "lead.create",
        entityType: "lead",
        entityId: lead.id,
        metadata: { projectId, source: "chat" },
      }),
    ]);

    after(async () => {
      try {
        await maybeEnrollLead({ projectId, leadId: lead.id });
      } catch (err) {
        console.error("[lead-rescue] enrollment failed", err);
      }
      try {
        await dispatchGoogleLeadNotifications({
          projectId,
          leadId: lead.id,
          name: lead.name,
          email: lead.email,
          phone: lead.phone,
          message: lead.message,
          source: lead.source,
        });
      } catch (err) {
        console.error("[google] lead notification dispatch failed", err);
      }
      try {
        await dispatchProjectWebhooks({
          projectId,
          event: "lead.created",
          payload: {
            event: "lead.created",
            project: { id: projectId },
            agent: { id: row.agent.id, name: row.agent.name || "AI agent" },
            lead: {
              id: lead.id,
              name: lead.name,
              email: lead.email,
              phone: lead.phone,
              message: lead.message,
              source: lead.source,
              transcript: lead.transcript,
              createdAt: lead.createdAt,
            },
            links: { dashboard: appUrl(`/dashboard/leads/${lead.id}`) },
          },
        });
      } catch (err) {
        console.error("[webhooks] lead.created dispatch failed", err);
      }
      try {
        await dispatchProjectWorkflows({
          projectId,
          event: "lead.created",
          payload: {
            event: "lead.created",
            source: lead.source,
            project: { id: projectId },
            agent: { id: row.agent.id, name: row.agent.name || "AI agent" },
            lead: {
              id: lead.id,
              name: lead.name,
              email: lead.email,
              phone: lead.phone,
              message: lead.message,
              source: lead.source,
              createdAt: lead.createdAt,
            },
            links: { dashboard: appUrl(`/dashboard/leads/${lead.id}`) },
          },
        });
      } catch (err) {
        console.error("[workflows] lead.created dispatch failed", err);
      }
    });

    return ok({ id: lead.id }, { status: 201 });
  } catch (err) {
    console.error("[public-agent-leads]", err);
    return fail("Could not save your details. Please try again.", 500);
  }
}
