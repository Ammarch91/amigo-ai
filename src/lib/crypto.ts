import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";

// Keep this salt stable: it derives the key that encrypts stored Google OAuth
// tokens, so changing it would make existing encrypted tokens unreadable.
const SALT = "botflow-google-token-v1";

function key() {
  const secret = process.env.GOOGLE_TOKEN_SECRET || process.env.BETTER_AUTH_SECRET;
  if (!secret) {
    throw new Error(
      "Cannot encrypt integration tokens: set GOOGLE_TOKEN_SECRET or BETTER_AUTH_SECRET.",
    );
  }
  return scryptSync(secret, SALT, 32);
}

/**
 * Encrypts a small string (OAuth token) with AES-256-GCM.
 * Format: v1.<iv>.<tag>.<ciphertext> using base64url segments.
 */
export function encryptSecret(plain: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const encrypted = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return ["v1", iv.toString("base64url"), tag.toString("base64url"), encrypted.toString("base64url")].join(
    ".",
  );
}

export function decryptSecret(value: string) {
  const [version, ivPart, tagPart, dataPart] = value.split(".");
  if (version !== "v1" || !ivPart || !tagPart || !dataPart) {
    throw new Error("Unsupported encrypted value format.");
  }
  const decipher = createDecipheriv("aes-256-gcm", key(), Buffer.from(ivPart, "base64url"));
  decipher.setAuthTag(Buffer.from(tagPart, "base64url"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataPart, "base64url")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}
