import { NextResponse } from "next/server";
import { z } from "zod";
import { requireCustomerSession } from "@/lib/api";
import {
  buildAuthUrl,
  getOwnedProject,
  googleConfigured,
  googleRedirectUri,
  signOAuthState,
} from "@/lib/google";

export async function GET(req: Request) {
  const auth = await requireCustomerSession();
  if ("error" in auth) return auth.error;
  if (!googleConfigured()) {
    return NextResponse.json(
      { ok: false, error: "Google isn't configured on this server yet." },
      { status: 503 },
    );
  }

  const projectId = z.coerce
    .number()
    .int()
    .positive()
    .safeParse(new URL(req.url).searchParams.get("projectId"));
  if (!projectId.success) {
    return NextResponse.json({ ok: false, error: "Invalid project." }, { status: 400 });
  }

  const project = await getOwnedProject(projectId.data, auth.session.user.id);
  if (!project) {
    return NextResponse.json({ ok: false, error: "Project not found." }, { status: 404 });
  }

  const redirectUri = googleRedirectUri(req);
  const state = signOAuthState({
    userId: auth.session.user.id,
    projectId: project.id,
    redirectUri,
  });

  return NextResponse.redirect(buildAuthUrl({ redirectUri, state }));
}
