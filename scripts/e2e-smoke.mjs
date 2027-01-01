#!/usr/bin/env bun
/**
 * Browser-free end-to-end smoke checks.
 *
 * Usage:
 *   BASE_URL=http://localhost:4000 bun run test:e2e
 *   BASE_URL=https://your-app.vercel.app E2E_PROD=1 bun run test:e2e
 *
 * Optional:
 *   E2E_PROJECT_ID=<id>  also checks a real published assistant
 *   E2E_PROD=1           also asserts scheduler auth is enforced (production)
 */

const BASE = (process.env.BASE_URL ?? "http://localhost:4000").replace(/\/+$/, "");
const PROJECT_ID = process.env.E2E_PROJECT_ID ?? "";
const IS_PROD = process.env.E2E_PROD === "1";

const results = [];

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function expectStatus(path, status) {
  const res = await fetch(`${BASE}${path}`, { redirect: "manual" });
  assert(res.status === status, `expected ${status} for ${path}, got ${res.status}`);
  return res;
}

async function expectRedirect(path, location) {
  const res = await expectStatus(path, 308);
  assert(
    res.headers.get("location") === location,
    `expected ${path} -> ${location}, got ${res.headers.get("location")}`,
  );
}

const checks = [
  {
    name: "marketing home renders",
    async run() {
      const res = await expectStatus("/", 200);
      const html = await res.text();
      assert(/Amigo/i.test(html), "home page is missing the Amigo brand");
    },
  },
  {
    name: "pricing page renders",
    async run() {
      await expectStatus("/pricing", 200);
    },
  },
  {
    name: "sign-in page renders",
    async run() {
      await expectStatus("/auth/sign-in", 200);
    },
  },
  {
    name: "widget loader is served",
    async run() {
      const res = await expectStatus("/widget.js", 200);
      assert(
        (res.headers.get("content-type") ?? "").includes("javascript"),
        "widget.js is not served as JavaScript",
      );
      const body = await res.text();
      assert(body.includes("Amigo AI chat widget"), "widget.js payload is unexpected");
    },
  },
  {
    name: "unknown assistant config is 404",
    async run() {
      await expectStatus("/api/widget/config?project=99999999", 404);
    },
  },
  {
    name: "widget ingest rejects an empty payload",
    async run() {
      const res = await fetch(`${BASE}/api/widget/events`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      assert(res.status === 400, `expected 400, got ${res.status}`);
    },
  },
  {
    name: "unknown custom domain is 404",
    async run() {
      await expectStatus("/domains/e2e-unknown.invalid", 404);
    },
  },
  {
    name: "legacy services URL redirects",
    async run() {
      await expectRedirect("/services", "/pricing");
    },
  },
  {
    name: "legacy order URL redirects",
    async run() {
      await expectRedirect("/order", "/pricing");
    },
  },
];

if (PROJECT_ID) {
  checks.push({
    name: `published assistant ${PROJECT_ID} is reachable`,
    async run() {
      await expectStatus(`/embed/${PROJECT_ID}`, 200);
      await expectStatus(`/api/widget/config?project=${PROJECT_ID}`, 200);
    },
  });
}

if (IS_PROD) {
  checks.push({
    name: "scheduler is protected",
    async run() {
      // 401 when a secret is configured, 403 on a staging deployment where the
      // scheduler is disabled outright — both mean no anonymous run happened.
      const res = await fetch(`${BASE}/api/cron/lead-rescue`, { redirect: "manual" });
      assert(
        res.status === 401 || res.status === 403,
        `expected 401 or 403 for /api/cron/lead-rescue, got ${res.status}`,
      );
    },
  });
}

for (const check of checks) {
  try {
    await check.run();
    results.push({ name: check.name, ok: true });
    console.log(`  ok   ${check.name}`);
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    results.push({ name: check.name, ok: false, detail });
    console.log(`  FAIL ${check.name}\n       ${detail}`);
  }
}

const failed = results.filter((result) => !result.ok);
console.log(
  `\n${results.length - failed.length}/${results.length} smoke checks passed against ${BASE}`,
);
process.exit(failed.length === 0 ? 0 : 1);
