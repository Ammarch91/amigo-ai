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
import { appUrl } from "@/lib/app-url";
import { bookSlot, findLeadForBooking, getProjectAvailability } from "@/lib/google";
import { hasPlanFeature, getUserPlan } from "@/lib/plans";
import { stopRescueForLead } from "@/lib/lead-rescue";

const schema = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(120),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(200)
    .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Enter a valid email address."),
  startAt: z.string().trim().min(1),
  notes: z.string().trim().max(1000).default(""),
});

async function projectIdFrom(context: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await context.params;
  const parsed = z.coerce.number().int().positive().safeParse(projectId);
  return parsed.success ? parsed.data : null;
}

export async function POST(req: Request, context: { params: Promise<{ projectId: string }> }) {
  const projectId = await projectIdFrom(context);
  if (!projectId) return fail("Chat not found.", 404);

  const limited = await guardRateLimit(req, `public-agent-book:${projectId}`, 5, 60_000);
  if (limited) return limited;

  try {
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) {
      return fail(parsed.error.issues[0]?.message ?? "Check your details and try again.", 422);
    }
    const input = parsed.data;
    const startAt = new Date(input.startAt);
    if (Number.isNaN(startAt.getTime())) return fail("Choose a valid time.", 422);

    const rows = await db
      .select({ agent: agents, customerId: projects.customerId })
      .from(agents)
      .innerJoin(projects, eq(agents.projectId, projects.id))
      .where(and(eq(agents.projectId, projectId), eq(agents.status, "ready")))
      .limit(1);
    const row = rows[0];
    if (!row) return fail("Booking isn't available for this chat.", 404);

    const plan = await getUserPlan(row.customerId);
    if (!hasPlanFeature(plan, "calendarBooking")) {
      return fail("Booking isn't available for this chat.", 403);
    }

    const availability = await getProjectAvailability(projectId);
    if (!availability.ok) {
      return fail("Booking isn't available right now.", 409);
    }
    const offered = availability.slots.some(
      (slot) => new Date(slot.start).getTime() === startAt.getTime(),
    );
    if (!offered) return fail("That time is no longer available. Please pick another slot.", 409);

    const existingLeadId = await findLeadForBooking(projectId, input.email);
    let leadId = existingLeadId;
    let createdLead: typeof leads.$inferSelect | null = null;
    if (!leadId) {
      const [created] = await db
        .insert(leads)
        .values({
          projectId,
          agentId: row.agent.id,
          name: input.name,
          email: input.email,
          message: input.notes,
          source: "booking",
        })
        .returning();
      createdLead = created ?? null;
      leadId = created?.id ?? null;
    }

    const result = await bookSlot({
      projectId,
      name: input.name,
      email: input.email,
      notes: input.notes,
      startAt,
      leadId,
    });
    if (!result.ok) {
      if (result.reason === "slot_taken" || result.reason === "too_soon") {
        return fail("That time was just taken. Please pick another slot.", 409);
      }
      return fail("Booking isn't available right now.", 409);
    }

    await Promise.all([
      notifyAdmins({
        type: "booking_created",
        title: `New booking: ${input.name}`,
        body: `${input.email} booked a call for ${result.booking.startAt.toISOString()}.`,
        link: leadId ? `/admin/leads/${leadId}` : `/admin/projects/${projectId}`,
      }),
      notify({
        audience: "customer",
        userId: row.customerId,
        type: "booking_created",
        title: `New booking: ${input.name}`,
        body: `${input.email} booked a call from your published chat.`,
        link: leadId ? `/dashboard/leads/${leadId}` : `/dashboard/projects/${projectId}`,
      }),
      audit({
        actorRole: "system",
        action: "booking.create",
        entityType: "booking",
        entityId: result.booking.id,
        metadata: { projectId, email: input.email },
      }),
    ]);

    after(async () => {
      if (leadId) {
        try {
          await stopRescueForLead({
            leadId,
            reason: "booked",
            detail: "Lead booked a call, so follow-ups stopped.",
          });
        } catch (err) {
          console.error("[lead-rescue] booking stop failed", err);
        }
      }
      try {
        await dispatchProjectWorkflows({
          projectId,
          event: "booking.created",
          payload: {
            event: "booking.created",
            source: "booking",
            project: { id: projectId },
            agent: { id: row.agent.id, name: row.agent.name || "AI agent" },
            booking: {
              id: result.booking.id,
              startAt: result.booking.startAt,
              endAt: result.booking.endAt,
              timezone: result.booking.timezone,
            },
            lead: {
              id: leadId,
              name: input.name,
              email: input.email,
              phone: "",
              message: input.notes,
              source: "booking",
            },
            links: {
              dashboard: leadId
                ? appUrl(`/dashboard/leads/${leadId}`)
                : appUrl(`/dashboard/projects/${projectId}`),
            },
          },
        });
      } catch (err) {
        console.error("[workflows] booking.created dispatch failed", err);
      }

      if (createdLead) {
        const lead = createdLead;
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
                createdAt: lead.createdAt,
              },
              links: { dashboard: appUrl(`/dashboard/leads/${lead.id}`) },
            },
          });
        } catch (err) {
          console.error("[webhooks] booking lead dispatch failed", err);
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
          console.error("[workflows] booking lead dispatch failed", err);
        }
      }
    });

    return ok(
      {
        booking: {
          id: result.booking.id,
          startAt: result.booking.startAt,
          endAt: result.booking.endAt,
          timezone: result.booking.timezone,
        },
      },
      { status: 201 },
    );
  } catch (err) {
    console.error("[public-booking]", err);
    return fail("Could not confirm the booking. Please try again.", 500);
  }
}
