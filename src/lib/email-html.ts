/**
 * Branded HTML email for the Lead Rescue autopilot.
 *
 * Email clients strip <style> blocks and ignore modern CSS, so everything here
 * is table-based with inline styles. The plain-text version stays the source of
 * truth for copy; this only adds presentation.
 */

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function linkify(escaped: string) {
  return escaped.replace(
    /(https?:\/\/[^\s<]+)/g,
    '<a href="$1" style="color:#fb923c;text-decoration:underline;">$1</a>',
  );
}

function paragraphs(text: string) {
  return text
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map(
      (block) =>
        `<p style="margin:0 0 16px;color:#d4d4d8;font-size:15px;line-height:1.75;">${linkify(
          escapeHtml(block).replaceAll("\n", "<br />"),
        )}</p>`,
    )
    .join("");
}

export type RescueEmailContent = {
  subject: string;
  body: string;
  businessName: string;
  agentName: string;
  unsubscribeUrl: string;
  replyTo?: string;
  reason?: string;
};

/**
 * Splits the generated copy into the greeting/message and an optional sign-off
 * so the signature block can be styled separately.
 */
function splitSignature(body: string) {
  const lines = body.trim().split("\n");
  const signOff = /^(best|kind regards|regards|thanks|thank you|cheers|sincerely)[,!.]?$/i;
  for (let index = lines.length - 1; index >= 1; index -= 1) {
    if (signOff.test(lines[index].trim())) {
      const message = lines.slice(0, index).join("\n").trim();
      const signature = lines
        .slice(index + 1)
        .join("\n")
        .trim();
      if (message) return { message, signature };
    }
  }
  return { message: body.trim(), signature: "" };
}

export function renderLeadRescueEmail(content: RescueEmailContent): {
  html: string;
  text: string;
} {
  const { message, signature } = splitSignature(content.body);
  const business = content.businessName || "our team";
  const agent = signature || content.agentName;
  const unsub = content.unsubscribeUrl;
  const reason = content.reason
    ? escapeHtml(content.reason)
    : `You received this email because you contacted ${escapeHtml(business)}. If you&rsquo;d rather not receive follow-ups, you can unsubscribe.`;

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <meta name="color-scheme" content="dark light" />
    <meta name="supported-color-schemes" content="dark light" />
    <title>${escapeHtml(content.subject)}</title>
  </head>
  <body style="margin:0;padding:0;background:#121212;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">
      ${escapeHtml(content.subject)}
    </div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#121212;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;width:100%;background:#1a1a1a;border:1px solid #333333;border-radius:20px;overflow:hidden;">
            <tr>
              <td style="height:5px;line-height:5px;font-size:0;background-color:#f97316;background-image:linear-gradient(90deg,#f97316 0%,#fb923c 100%);">&nbsp;</td>
            </tr>
            <tr>
              <td style="padding:28px 32px 0;">
                <p style="margin:0 0 6px;font-size:11px;letter-spacing:2.5px;text-transform:uppercase;color:#fb923c;font-weight:600;">
                  Follow-up
                </p>
                <p style="margin:0;font-size:15px;font-weight:600;color:#ffffff;">
                  ${escapeHtml(business)}
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:18px 32px 0;">
                <h1 style="margin:0;font-size:21px;line-height:1.35;font-weight:600;color:#ffffff;">
                  ${escapeHtml(content.subject)}
                </h1>
              </td>
            </tr>
            <tr>
              <td style="padding:18px 32px 0;">
                ${paragraphs(message)}
              </td>
            </tr>
            ${
              agent
                ? `<tr>
              <td style="padding:4px 32px 0;">
                <div style="border-top:1px solid #2a2a2a;padding-top:18px;">
                  <p style="margin:0;font-size:14px;line-height:1.6;color:#a1a1aa;">Warm regards,</p>
                  <p style="margin:2px 0 0;font-size:15px;font-weight:600;color:#f4f4f5;">${escapeHtml(agent)}</p>
                  <p style="margin:2px 0 0;font-size:13px;color:#8b8b96;">${escapeHtml(business)}</p>
                </div>
              </td>
            </tr>`
                : ""
            }
            <tr>
              <td style="padding:22px 32px 28px;">
                ${
                  content.replyTo
                    ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0">
                  <tr>
                    <td style="border-radius:12px;background-color:#c2410c;background-image:linear-gradient(90deg,#c2410c 0%,#b45309 100%);padding:12px 22px;">
                      <a href="mailto:${escapeHtml(content.replyTo)}" style="display:inline-block;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;">
                        Reply to book your call
                      </a>
                    </td>
                  </tr>
                </table>`
                    : ""
                }
                <p style="margin:${content.replyTo ? "12" : "0"}px 0 0;font-size:12px;color:#71717a;line-height:1.7;">
                  Prefer to talk? Just reply to this email &mdash; it reaches a real person.
                </p>
              </td>
            </tr>
            <tr>
              <td style="background:#232323;padding:20px 32px 22px;border-top:1px solid #2a2a2a;">
                <p style="margin:0 0 10px;font-size:11px;line-height:1.7;color:#71717a;">
                  ${reason}
                </p>
                <p style="margin:0;font-size:11px;line-height:1.7;">
                  <a href="${escapeHtml(unsub)}" style="color:#fb923c;text-decoration:underline;">Unsubscribe from follow-ups</a>
                </p>
              </td>
            </tr>
          </table>
          <p style="margin:18px 0 0;font-size:10px;color:#4b4b55;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
            Sent by ${escapeHtml(business)}
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const text = [
    content.body.trim(),
    "",
    "---",
    `${content.reason ?? `You received this email because you contacted ${business}.`} If you'd rather not receive follow-ups, unsubscribe here: ${unsub}`,
  ].join("\n");

  return { html, text };
}
