import { test, expect } from "bun:test";
import {
  detectImageType,
  logoAssetPath,
  MAX_LOGO_BYTES,
  validateLogo,
} from "../src/lib/assets.ts";

const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.alloc(32, 1),
]);
const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(32, 2)]);
const webp = Buffer.concat([
  Buffer.from("RIFF"),
  Buffer.from([0x20, 0x00, 0x00, 0x00]),
  Buffer.from("WEBPVP8 "),
  Buffer.alloc(32, 3),
]);
const svg = Buffer.from('<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg"></svg>');
const gif = Buffer.from("GIF89a----------------");

test("detectImageType recognises the supported image signatures", () => {
  expect(detectImageType(png)).toBe("image/png");
  expect(detectImageType(jpeg)).toBe("image/jpeg");
  expect(detectImageType(webp)).toBe("image/webp");
});

test("detectImageType rejects SVG, GIF and junk", () => {
  expect(detectImageType(svg)).toBe("");
  expect(detectImageType(gif)).toBe("");
  expect(detectImageType(Buffer.from("not an image at all"))).toBe("");
  expect(detectImageType(Buffer.from([0x89, 0x50]))).toBe("");
});

test("validateLogo accepts real images and reports the detected type", () => {
  const check = validateLogo({ mimeType: "image/png", buffer: png });
  expect(check.ok).toBe(true);
  if (check.ok) expect(check.mimeType).toBe("image/png");
});

test("validateLogo trusts the bytes over the declared mime type", () => {
  const check = validateLogo({ mimeType: "image/png", buffer: svg });
  expect(check.ok).toBe(false);

  const disguised = validateLogo({ mimeType: "image/png", buffer: jpeg });
  expect(disguised.ok).toBe(false);
});

test("validateLogo enforces the size cap and rejects empty files", () => {
  const tooBig = validateLogo({
    mimeType: "image/png",
    buffer: Buffer.concat([png, Buffer.alloc(MAX_LOGO_BYTES, 1)]),
  });
  expect(tooBig.ok).toBe(false);

  const empty = validateLogo({ mimeType: "image/png", buffer: Buffer.alloc(0) });
  expect(empty.ok).toBe(false);
});

test("logoAssetPath is versioned and URL-encodes the user id", () => {
  expect(logoAssetPath("user 1/2", 7)).toBe("/api/branding/logo/user%201%2F2?v=7");
});
