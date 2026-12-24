import { NextResponse } from "next/server";
import {
  exchangeCode,
  fetchGoogleEmail,
  getOwnedProject,
  googleConfigured,
  requestOrigin,
  saveConnection,
  verifyOAuthState,
} from "@/lib/google";
import { audit } from "@/lib/audit";

export async function GET(req: Request) {
  const origin = requestOrigin(req);
  const params = new URL(req.url).searchParams;
  const failRedirect = (reason: string) =>
    NextResponse.redirect(new URL(`/dashboard/projects?google=${reason}`, origin));

  if (!googleConfigured()) return failRedirect("not_configured");

  const error = params.get("error");
  if (error) return failRedirect("denied");

  const code = params.get("code");
  const state = verifyOAuthState(params.get("state") ?? "");
  if (!code || !state) return failRedirect("invalid_state");

  try {
    const project = await getOwnedProject(state.projectId, state.userId);
    if (!project) return failRedirect("invalid_state");

    const tokens = await exchangeCode(code, state.redirectUri);
    const email = await fetchGoogleEmail(tokens.access_token!);
    await saveConnection({
      userId: state.userId,
      email,
      accessToken: tokens.access_token!,
      refreshToken: tokens.refresh_token ?? "",
      expiresIn: tokens.expires_in ?? 3600,
      scope: tokens.scope ?? "",
    });

    await audit({
      actorId: state.userId,
      actorRole: "customer",
      action: "google.connect",
      entityType: "google_connection",
      entityId: state.userId,
      metadata: { projectId: state.projectId, email },
    });

    return NextResponse.redirect(
      new URL(`/dashboard/projects/${state.projectId}?google=connected`, origin),
    );
  } catch (err) {
    console.error("[google:callback]", err);
    return failRedirect("error");
  }
}
