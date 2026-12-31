/**
 * Cloudflare Email Worker: forwards inbound replies to the Lead Rescue webhook.
 *
 * Deploy as a Worker and bind it to Email Routing (Catch-all -> this Worker) on
 * the domain that goes into `Reply-To: reply+<token>@<LEAD_RESCUE_INBOUND_DOMAIN>`.
 *
 * Worker variables (Settings -> Variables and Secrets):
 *   RESCUE_WEBHOOK_URL     https://<your-app>/api/webhooks/lead-rescue/reply?key=<LEAD_RESCUE_WEBHOOK_SECRET>
 *   RESCUE_WEBHOOK_SECRET  same value as LEAD_RESCUE_WEBHOOK_SECRET in the app
 *
 * Reply delivery must never bounce, so every failure is logged and dropped.
 */
const worker = {
  async email(message, env, ctx) {
    const url = env.RESCUE_WEBHOOK_URL;
    const secret = env.RESCUE_WEBHOOK_SECRET;
    if (!url || !secret) {
      console.error("lead-rescue: RESCUE_WEBHOOK_URL / RESCUE_WEBHOOK_SECRET missing");
      return;
    }

    const payload = {
      recipient: message.to,
      from: message.from,
      subject: message.headers.get("subject") || "",
      messageId: message.headers.get("message-id") || "",
      receivedAt: new Date().toISOString(),
    };

    ctx.waitUntil(
      fetch(url, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-rescue-secret": secret,
        },
        body: JSON.stringify(payload),
      })
        .then(async (response) => {
          if (!response.ok) {
            console.error(
              `lead-rescue: webhook ${response.status} for ${payload.recipient}`,
              await response.text().catch(() => ""),
            );
          }
        })
        .catch((err) => console.error("lead-rescue: webhook unreachable", err)),
    );
  },
};

export default worker;
