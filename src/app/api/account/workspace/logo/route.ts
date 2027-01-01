import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { workspaceAssets, workspaceSettings } from "@/lib/schema";
import { fail, guardRateLimit, handleError, ok, requireCustomerSession } from "@/lib/api";
import { audit } from "@/lib/audit";
import { getOrCreateWorkspace } from "@/lib/workspace";
import {
  logoAssetPath,
  MAX_LOGO_BYTES,
  validateLogo,
} from "@/lib/assets";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const auth = await requireCustomerSession();
  if ("error" in auth) return auth.error;
  const userId = auth.session.user.id;

  try {
    const limited = await guardRateLimit(req, `logo-upload:${userId}`, 10, 60_000);
    if (limited) return limited;

    const form = await req.formData().catch(() => null);
    const file = form?.get("file");
    if (!(file instanceof File)) {
      return fail("Choose an image file to upload.", 422);
    }
    if (file.size === 0) return fail("That file is empty.", 422);
    if (file.size > MAX_LOGO_BYTES) {
      return fail(
        `Logos must be under ${Math.round(MAX_LOGO_BYTES / 1024)} KB. Use a square image around 512px.`,
        413,
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const check = validateLogo({ mimeType: file.type, buffer });
    if (!check.ok) return fail(check.error, 422);

    const dataBase64 = check.bytes.toString("base64");
    const [asset] = await db
      .insert(workspaceAssets)
      .values({
        userId,
        kind: "logo",
        mimeType: check.mimeType,
        sizeBytes: check.bytes.byteLength,
        dataBase64,
      })
      .onConflictDoUpdate({
        target: [workspaceAssets.userId, workspaceAssets.kind],
        set: {
          mimeType: check.mimeType,
          sizeBytes: check.bytes.byteLength,
          dataBase64,
          updatedAt: new Date(),
        },
      })
      .returning({ id: workspaceAssets.id });
    if (!asset) return fail("Could not store that logo.", 500);

    const workspace = await getOrCreateWorkspace(userId);
    await db
      .update(workspaceSettings)
      .set({ logoAssetId: asset.id, logoUrl: "", updatedAt: new Date() })
      .where(eq(workspaceSettings.id, workspace.id));

    await audit({
      actorId: userId,
      actorRole: "customer",
      action: "workspace.logo.upload",
      entityType: "workspace",
      entityId: workspace.id,
      metadata: { assetId: asset.id, mimeType: check.mimeType, sizeBytes: check.bytes.byteLength },
    });

    return ok({ assetId: asset.id, url: logoAssetPath(userId, asset.id) });
  } catch (err) {
    return handleError(err);
  }
}

export async function DELETE(req: Request) {
  const auth = await requireCustomerSession();
  if ("error" in auth) return auth.error;
  const userId = auth.session.user.id;

  try {
    const limited = await guardRateLimit(req, `logo-delete:${userId}`, 10, 60_000);
    if (limited) return limited;

    const workspace = await getOrCreateWorkspace(userId);
    await db
      .delete(workspaceAssets)
      .where(and(eq(workspaceAssets.userId, userId), eq(workspaceAssets.kind, "logo")));
    await db
      .update(workspaceSettings)
      .set({ logoAssetId: null, updatedAt: new Date() })
      .where(eq(workspaceSettings.id, workspace.id));

    await audit({
      actorId: userId,
      actorRole: "customer",
      action: "workspace.logo.remove",
      entityType: "workspace",
      entityId: workspace.id,
    });

    return ok({ removed: true });
  } catch (err) {
    return handleError(err);
  }
}
