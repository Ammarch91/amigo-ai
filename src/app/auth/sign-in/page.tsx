import type { Metadata } from "next";
import { AuthForm } from "@/components/site/auth-form";

export const metadata: Metadata = { title: "Client Portal Sign In" };

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ template?: string }>;
}) {
  const params = await searchParams;
  const templateId = params.template?.trim() || null;

  return <AuthForm mode="sign-in" templateId={templateId} />;
}
