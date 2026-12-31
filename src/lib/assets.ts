/**
 * Uploaded workspace assets (currently the logo).
 *
 * Stored as base64 in Postgres because a logo is a single small image per
 * workspace and this keeps deployment free of extra vendors. The public route
 * serves the bytes straight through with immutable caching, and the URL is
 * versioned by asset id so replacements bust caches automatically.
 */

export const MAX_LOGO_BYTES = 1024 * 1024;
export const ALLOWED_LOGO_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;

export type AllowedLogoType = (typeof ALLOWED_LOGO_TYPES)[number];

export type LogoCheck =
  | { ok: true; mimeType: AllowedLogoType; bytes: Buffer }
  | { ok: false; error: string };

/** Verifies the real file signature so a renamed .exe cannot slip through. */
export function detectImageType(buffer: Uint8Array): AllowedLogoType | "" {
  if (buffer.length < 12) return "";
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "image/png";
  }
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }
  const riff = String.fromCharCode(buffer[0]!, buffer[1]!, buffer[2]!, buffer[3]!);
  const webp = String.fromCharCode(buffer[8]!, buffer[9]!, buffer[10]!, buffer[11]!);
  if (riff === "RIFF" && webp === "WEBP") return "image/webp";
  return "";
}

export function validateLogo(input: { mimeType: string; buffer: Uint8Array }): LogoCheck {
  if (input.buffer.length === 0) return { ok: false, error: "That file is empty." };
  if (input.buffer.length > MAX_LOGO_BYTES) {
    return {
      ok: false,
      error: `Logos must be under ${Math.round(MAX_LOGO_BYTES / 1024)} KB. Use a square image around 512px.`,
    };
  }

  const declared = input.mimeType.split(";")[0]!.trim().toLowerCase();
  const detected = detectImageType(input.buffer);
  if (!detected) {
    return { ok: false, error: "Upload a PNG, JPG or WebP image. SVG is not accepted." };
  }
  if (declared && declared !== detected) {
    return { ok: false, error: "That file does not look like the image type it claims to be." };
  }
  return { ok: true, mimeType: detected, bytes: Buffer.from(input.buffer) };
}

export function logoAssetPath(userId: string, assetId: number) {
  return `/api/branding/logo/${encodeURIComponent(userId)}?v=${assetId}`;
}
