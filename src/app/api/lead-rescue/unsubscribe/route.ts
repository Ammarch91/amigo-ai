import { parseUnsubscribeToken, unsubscribeEnrollment } from "@/lib/lead-rescue";

export const dynamic = "force-dynamic";

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function page(input: { title: string; message: string; token?: string; confirm?: boolean }) {
  const form =
    input.confirm && input.token
      ? `<form method="post" style="margin-top:20px;">
          <input type="hidden" name="token" value="${escapeHtml(input.token)}" />
          <button type="submit" style="display:inline-flex;align-items:center;justify-content:center;width:100%;border:0;border-radius:12px;background:linear-gradient(90deg,#f97316,#fb923c);color:#fff;font-size:14px;font-weight:600;padding:12px 18px;cursor:pointer;">
            Unsubscribe me
          </button>
        </form>`
      : "";

  return new Response(
    `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex" />
    <title>${escapeHtml(input.title)}</title>
  </head>
  <body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#121212;color:#e4e4e7;font-family:ui-sans-serif,system-ui,-apple-system,'Segoe UI',sans-serif;padding:24px;">
    <div style="max-width:440px;width:100%;border:1px solid rgba(255,255,255,0.08);border-radius:20px;background:#1a1a1a;padding:32px;text-align:center;">
      <p style="margin:0 0 8px;font-size:11px;letter-spacing:0.18em;text-transform:uppercase;color:#fb923c;">Lead Rescue</p>
      <h1 style="margin:0 0 12px;font-size:20px;line-height:1.3;color:#fff;">${escapeHtml(input.title)}</h1>
      <p style="margin:0;font-size:14px;line-height:1.6;color:#a1a1aa;">${escapeHtml(input.message)}</p>
      ${form}
    </div>
  </body>
</html>`,
    {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
      },
    },
  );
}

async function tokenFrom(req: Request) {
  const url = new URL(req.url);
  const queryToken = url.searchParams.get("token");
  if (queryToken) return queryToken;
  if (!req.headers.get("content-type")?.includes("application/x-www-form-urlencoded")) {
    return "";
  }
  try {
    const body = await req.formData();
    const value = body.get("token");
    return typeof value === "string" ? value : "";
  } catch {
    return "";
  }
}

/**
 * GET only shows a confirmation form so email link scanners can't unsubscribe a
 * real person by prefetching the URL. POST performs the opt-out.
 */
export async function GET(req: Request) {
  const token = await tokenFrom(req);
  const enrollmentId = token ? parseUnsubscribeToken(token) : null;
  if (!enrollmentId) {
    return page({
      title: "This unsubscribe link is invalid",
      message: "The link may be incomplete or expired. Reply to the email and ask to be removed.",
    });
  }
  return page({
    title: "Unsubscribe from follow-ups?",
    message:
      "Confirm below and we'll stop the follow-up emails from this business. You won't receive any more Lead Rescue messages.",
    token,
    confirm: true,
  });
}

export async function POST(req: Request) {
  try {
    const token = await tokenFrom(req);
    const enrollmentId = token ? parseUnsubscribeToken(token) : null;
    if (!enrollmentId) {
      return page({
        title: "This unsubscribe link is invalid",
        message: "The link may be incomplete or expired. Reply to the email and ask to be removed.",
      });
    }
    const result = await unsubscribeEnrollment(enrollmentId);
    if (!result.ok) {
      return page({
        title: "This follow-up is already closed",
        message: "You won't receive any more follow-ups from this conversation.",
      });
    }
    return page({
      title: "You're unsubscribed",
      message:
        "You won't receive any more follow-up emails from this business. Thanks for letting us know.",
    });
  } catch (err) {
    console.error("[lead-rescue] unsubscribe failed", err);
    return page({
      title: "Something went wrong",
      message: "We couldn't process that request. Please try the link again in a moment.",
    });
  }
}
