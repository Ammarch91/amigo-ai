import { afterEach, test, expect } from "bun:test";
import { appEnv, isStaging } from "../src/lib/environment.ts";
import { stripeLiveKeyBlocked, stripeMode, stripeTestKeyBlocked } from "../src/lib/stripe.ts";

const ENV_KEYS = ["APP_ENV", "STRIPE_SECRET_KEY", "STRIPE_REQUIRE_LIVE"];
const saved = Object.fromEntries(ENV_KEYS.map((key) => [key, process.env[key]]));

afterEach(() => {
  for (const key of ENV_KEYS) {
    if (saved[key] === undefined) delete process.env[key];
    else process.env[key] = saved[key];
  }
});

test("appEnv honours APP_ENV and defaults production builds to production", () => {
  delete process.env.APP_ENV;
  expect(appEnv()).toBe(process.env.NODE_ENV === "production" ? "production" : "development");

  process.env.APP_ENV = "staging";
  expect(appEnv()).toBe("staging");
  expect(isStaging()).toBe(true);

  process.env.APP_ENV = "STAGING";
  expect(isStaging()).toBe(true);

  process.env.APP_ENV = "nonsense";
  expect(isStaging()).toBe(false);
});

test("live Stripe keys are refused in staging but allowed in production", () => {
  process.env.APP_ENV = "staging";
  process.env.STRIPE_SECRET_KEY = "sk_live_123";
  expect(stripeLiveKeyBlocked()).toBe(true);

  process.env.STRIPE_SECRET_KEY = "sk_test_123";
  expect(stripeLiveKeyBlocked()).toBe(false);

  process.env.STRIPE_SECRET_KEY = "sk_live_123";
  process.env.APP_ENV = "production";
  expect(stripeLiveKeyBlocked()).toBe(false);
});

test("test Stripe keys are only refused in production when STRIPE_REQUIRE_LIVE is set", () => {
  process.env.STRIPE_SECRET_KEY = "sk_test_123";
  delete process.env.STRIPE_REQUIRE_LIVE;

  process.env.APP_ENV = "production";
  expect(stripeTestKeyBlocked()).toBe(false);

  process.env.STRIPE_REQUIRE_LIVE = "1";
  expect(stripeTestKeyBlocked()).toBe(true);

  process.env.STRIPE_SECRET_KEY = "sk_live_123";
  expect(stripeTestKeyBlocked()).toBe(false);

  process.env.STRIPE_SECRET_KEY = "sk_test_123";
  process.env.APP_ENV = "staging";
  expect(stripeTestKeyBlocked()).toBe(false);
});

test("stripeMode reports live, test, or none", () => {
  delete process.env.STRIPE_SECRET_KEY;
  expect(stripeMode()).toBe("none");

  process.env.STRIPE_SECRET_KEY = "sk_test_123";
  expect(stripeMode()).toBe("test");

  process.env.STRIPE_SECRET_KEY = "sk_live_123";
  expect(stripeMode()).toBe("live");
});
