import { getSettings } from "./settings";
import { isStaging } from "./environment";

type EmailInput = {
  to: string;
  subject: string;
  body: string;
  html?: string;
  replyTo?: string;
};

type EmailResult = { delivered: boolean; provider: string; detail: string };

/**
 * Email delivery.
 *
 * No email provider is configured yet, so messages are logged to the server
 * console instead of being sent. The app never claims an email was sent.
 * To enable real delivery, set EMAIL_PROVIDER=resend and RESEND_API_KEY.
 */
export async function sendEmail(input: EmailInput): Promise<EmailResult> {
  if (isStaging()) {
    console.info(
      `[email:staging-suppressed] to=${input.to} subject=${input.subject}\n${input.body}`,
    );
    return {
      delivered: false,
      provider: "console",
      detail: "Staging environment: outbound email is suppressed.",
    };
  }

  const settings = await getSettings();
  const envProvider = process.env.EMAIL_PROVIDER?.toLowerCase();
  const provider = (envProvider || settings.emailNotifications.provider).toLowerCase();
  const enabled = settings.emailNotifications.enabled;

  if (!enabled || provider !== "resend") {
    console.info(
      `[email:console] to=${input.to} subject=${input.subject}\n${input.body}`,
    );
    return {
      delivered: false,
      provider: "console",
      detail: "Email logged to server console. No email provider is configured, so this message was not sent.",
    };
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.info(`[email:console] to=${input.to} subject=${input.subject}\n${input.body}`);
    return {
      delivered: false,
      provider: "console",
      detail: "RESEND_API_KEY is not configured, so the message was logged instead of sent.",
    };
  }

  const res = await sendWithRetry(apiKey, settings.emailNotifications.fromAddress, input);

  if (!res.ok) {
    const detail = await res.text();
    console.error(`[email:resend] failed ${res.status} ${detail.slice(0, 300)}`);
    return { delivered: false, provider: "resend", detail: "Email provider rejected the message." };
  }

  return { delivered: true, provider: "resend", detail: "Email sent." };
}

const MAX_ATTEMPTS = 3;
const RETRYABLE_STATUS = new Set([408, 425, 429, 500, 502, 503, 504]);

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Retries transient provider failures (rate limits and 5xx) with exponential
 * backoff. Permanent 4xx errors are returned immediately so the caller fails
 * fast instead of sending a message the provider will always reject.
 */
async function sendWithRetry(
  apiKey: string,
  fromAddress: string | null | undefined,
  input: EmailInput,
): Promise<Response> {
  let lastError: unknown = null;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromAddress || "Amigo AI <onboarding@resend.dev>",
          to: [input.to],
          subject: input.subject,
          text: input.body,
          ...(input.html ? { html: input.html } : {}),
          ...(input.replyTo ? { reply_to: [input.replyTo] } : {}),
        }),
      });

      if (res.ok || !RETRYABLE_STATUS.has(res.status)) return res;

      const retryAfter = Number(res.headers.get("retry-after"));
      const delay = Number.isFinite(retryAfter) && retryAfter > 0
        ? Math.min(retryAfter * 1000, 3000)
        : 300 * 2 ** (attempt - 1);
      console.warn(`[email:resend] attempt ${attempt} got ${res.status}, retrying in ${delay}ms`);
      if (attempt === MAX_ATTEMPTS) return res;
      await sleep(delay);
    } catch (err) {
      lastError = err;
      if (attempt === MAX_ATTEMPTS) throw err;
      await sleep(300 * 2 ** (attempt - 1));
    }
  }

  throw lastError instanceof Error ? lastError : new Error("Email delivery failed.");
}
