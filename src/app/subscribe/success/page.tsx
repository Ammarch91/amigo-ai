import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { Bot, CheckCircle2, CircleAlert } from "lucide-react";
import { db } from "@/lib/db";
import { subscriptions } from "@/lib/schema";
import { getSession } from "@/lib/session";
import { getStripe } from "@/lib/stripe";
import { syncStripeSubscription } from "@/lib/billing";
import { formatDate } from "@/lib/format";
import { SuccessRedirect } from "@/components/subscribe/success-redirect";

export const metadata: Metadata = { title: "Subscription confirmed" };

export default async function SubscribeSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ session_id?: string }>;
}) {
  const session = await getSession();
  if (!session?.user) redirect("/auth/sign-in");

  const params = await searchParams;
  const sessionId = params.session_id?.trim();
  if (!sessionId) redirect("/dashboard/plan");

  let subscriptionId: string | null = null;
  let failure: string | null = null;

  try {
    const stripe = getStripe();
    const checkout = await stripe.checkout.sessions.retrieve(sessionId, {
      expand: ["subscription"],
    });

    const checkoutUserId =
      checkout.metadata?.userId ?? checkout.client_reference_id ?? null;
    if (checkoutUserId !== session.user.id) {
      failure = "We couldn't match this checkout to your account.";
    } else if (checkout.subscription) {
      subscriptionId =
        typeof checkout.subscription === "string"
          ? checkout.subscription
          : checkout.subscription.id;
      await syncStripeSubscription(subscriptionId);
    } else {
      failure = "Checkout completed but no subscription was created.";
    }
  } catch (err) {
    console.error("[stripe] Could not confirm checkout session", err);
    failure = "We couldn't confirm your payment. If you were charged, contact support.";
  }

  let local = null;
  if (subscriptionId && !failure) {
    const rows = await db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.stripeSubscriptionId, subscriptionId))
      .limit(1);
    local = rows[0] ?? null;
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#05040a] px-4 py-10 sm:py-14">
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <div className="absolute left-1/2 top-[-18%] h-[520px] w-[760px] -translate-x-1/2 rounded-full bg-emerald-600/10 blur-[130px]" />
      </div>

      <div className="relative mx-auto w-full max-w-xl">
        <div className="flex justify-center">
          <Link href="/" className="inline-flex items-center gap-2.5" aria-label="BotFlow AI home">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-600 shadow-lg shadow-violet-900/40">
              <Bot className="h-6 w-6 text-white" aria-hidden="true" />
            </span>
            <span className="text-xl font-semibold tracking-tight text-white">
              BotFlow <span className="brand-gradient-text">AI</span>
            </span>
          </Link>
        </div>

        <div className="mt-8 rounded-3xl border border-white/10 bg-[#0f0a1e] p-8 text-center shadow-[0_40px_140px_-50px_rgba(139,92,246,0.55)] sm:p-10">
          {failure ? (
            <>
              <CircleAlert className="mx-auto h-12 w-12 text-amber-400" aria-hidden="true" />
              <h1 className="mt-4 text-2xl font-bold tracking-tight text-white">
                We couldn&apos;t confirm your subscription
              </h1>
              <p className="mt-2 text-sm text-zinc-400">{failure}</p>
              <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
                <Link
                  href="/dashboard/plan"
                  className="inline-flex items-center justify-center rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-5 py-2.5 text-sm font-medium text-white"
                >
                  Go to my plan
                </Link>
                <Link
                  href="/contact"
                  className="inline-flex items-center justify-center rounded-xl border border-white/15 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-white/5"
                >
                  Contact support
                </Link>
              </div>
            </>
          ) : (
            <>
              <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-400" aria-hidden="true" />
              <h1 className="mt-4 text-2xl font-bold tracking-tight text-white">
                Your subscription is ready
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                {local?.status === "trialing"
                  ? `Your free trial is active until ${formatDate(local.accessEndsAt ?? local.nextBillingDate)}. Your card is saved and will be charged automatically after the trial.`
                  : "Your payment was successful and your subscription is active."}
              </p>

              <div className="mt-6 rounded-2xl border border-white/10 bg-white/[0.02] p-5 text-left text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-zinc-400">Status</span>
                  <span className="font-medium capitalize text-white">
                    {local?.status ?? "active"}
                  </span>
                </div>
                {local?.paymentMethodLast4 ? (
                  <div className="mt-3 flex items-center justify-between">
                    <span className="text-zinc-400">Payment method</span>
                    <span className="font-medium capitalize text-white">
                      {local.paymentMethodBrand ?? "Card"} •••• {local.paymentMethodLast4}
                    </span>
                  </div>
                ) : null}
                <div className="mt-3 flex items-center justify-between">
                  <span className="text-zinc-400">
                    {local?.status === "trialing" ? "Trial ends" : "Next charge"}
                  </span>
                  <span className="font-medium text-white">
                    {formatDate(local?.nextBillingDate ?? local?.accessEndsAt ?? null)}
                  </span>
                </div>
              </div>

              <SuccessRedirect />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
