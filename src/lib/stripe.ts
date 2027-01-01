import Stripe from "stripe";
import { appEnv, isStaging } from "./environment";

let stripeClient: Stripe | null = null;

export const STRIPE_TRIAL_DAYS = 14;

export function stripeConfigured() {
  return Boolean(process.env.STRIPE_SECRET_KEY);
}

/**
 * Guards against a staging deployment accidentally charging real cards with a
 * live key copied from production. Test-mode keys stay allowed.
 */
export function stripeLiveKeyBlocked() {
  const key = process.env.STRIPE_SECRET_KEY ?? "";
  return isStaging() && /^(sk|rk)_live_/.test(key);
}

/**
 * Test cards are for staging only — but only when you are ready to accept real
 * payments. Set STRIPE_REQUIRE_LIVE=1 in production to refuse a test key. Until
 * Stripe is activated (live keys issued), leave it unset so production can keep
 * running in clearly-labelled test mode without breaking checkout.
 */
export function stripeTestKeyBlocked() {
  const key = process.env.STRIPE_SECRET_KEY ?? "";
  const enforce =
    process.env.STRIPE_REQUIRE_LIVE === "1" || process.env.STRIPE_REQUIRE_LIVE === "true";
  return appEnv() === "production" && enforce && /^(sk|rk)_test_/.test(key);
}

export type StripeMode = "live" | "test" | "none";

/** Which mode the configured key uses, for showing a test-mode badge in the UI. */
export function stripeMode(): StripeMode {
  const key = process.env.STRIPE_SECRET_KEY ?? "";
  if (!key) return "none";
  return /^(sk|rk)_live_/.test(key) ? "live" : "test";
}

export function getStripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) {
    throw new Error("STRIPE_SECRET_KEY is not set");
  }
  if (!stripeClient) {
    stripeClient = new Stripe(key);
  }
  return stripeClient;
}

export function requestOrigin(req: Request) {
  const headers = req.headers;
  const host = headers.get("x-forwarded-host") ?? headers.get("host");
  const proto = headers.get("x-forwarded-proto") ?? "https";
  if (host) return `${proto}://${host}`;
  return new URL(req.url).origin;
}

type PlanLike = { id: number; name: string; tagline?: string | null };

export async function ensurePlanProductId(plan: PlanLike): Promise<string> {
  const stripe = getStripe();
  const marker = String(plan.id);
  const existing = await stripe.products.list({ active: true, limit: 100 });
  const match = existing.data.find(
    (p) => p.metadata?.amigoPackageId === marker || p.metadata?.botflowPackageId === marker,
  );
  if (match) return match.id;

  const product = await stripe.products.create({
    name: `${plan.name} plan`,
    description: plan.tagline || undefined,
    metadata: { amigoPackageId: marker, botflowPackageId: marker },
  });
  return product.id;
}
