import QRCode from "qrcode";
import { fail, handleError, ok, requireCustomerSession } from "@/lib/api";

const TOTP_URI_PREFIX = "otpauth://totp/";

export async function POST(req: Request) {
  const auth = await requireCustomerSession();
  if ("error" in auth) return auth.error;

  try {
    const body = (await req.json()) as { uri?: unknown };
    const uri = typeof body.uri === "string" ? body.uri.trim() : "";

    if (!uri.startsWith(TOTP_URI_PREFIX) || uri.length > 1024) {
      return fail("That is not a two-factor setup link.", 422);
    }

    const svg = await QRCode.toString(uri, {
      type: "svg",
      margin: 1,
      width: 232,
      errorCorrectionLevel: "M",
      color: { dark: "#0b0913ff", light: "#ffffffff" },
    });

    return ok({ svg });
  } catch (err) {
    return handleError(err);
  }
}
