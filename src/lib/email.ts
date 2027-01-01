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

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: settings.emailNotifications.fromAddress || "Amigo AI <onboarding@resend.dev>",
      to: [input.to],
      subject: input.subject,
      text: input.body,
      ...(input.html ? { html: input.html } : {}),
      ...(input.replyTo ? { reply_to: [input.replyTo] } : {}),
    }),
  });

  if (!res.ok) {
    const detail = await res.text();
    console.error(`[email:resend] failed ${res.status} ${detail}`);
    return { delivered: false, provider: "resend", detail: "Email provider rejected the message." };
  }

  return { delivered: true, provider: "resend", detail: "Email sent." };
}
