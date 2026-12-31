import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { workspaceAssets } from "@/lib/schema";

export const dynamic = "force-dynamic";

/**
 * Public logo bytes. Safe to cache forever: the URL carries `?v=<assetId>` and
 * that id changes whenever the logo is replaced.
 */
export async function GET(
  _req: Request,
  context: { params: Promise<{ userId: string }> },
) {
  const { userId } = await context.params;
  const rows = await db
    .select({
      id: workspaceAssets.id,
      mimeType: workspaceAssets.mimeType,
      dataBase64: workspaceAssets.dataBase64,
    })
    .from(workspaceAssets)
    .where(and(eq(workspaceAssets.userId, userId), eq(workspaceAssets.kind, "logo")))
    .limit(1);

  const asset = rows[0];
  if (!asset) return new Response(null, { status: 404 });

  const bytes = Buffer.from(asset.dataBase64, "base64");
  return new Response(new Uint8Array(bytes), {
    headers: {
      "content-type": asset.mimeType,
      "content-length": String(bytes.byteLength),
      "cache-control": "public, max-age=31536000, immutable",
      etag: `"logo-${asset.id}"`,
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'; sandbox",
      "content-disposition": "inline",
    },
  });
}
