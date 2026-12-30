import type { Metadata } from "next";
import { AuthForm } from "@/components/site/auth-form";

export const metadata: Metadata = { title: "Create Customer Account" };

export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string; billing?: string; template?: string }>;
}) {
  const params = await searchParams;
  const planSlug = params.plan?.trim() || null;
  const billingInterval =
    params.billing === "year" ? "year" : params.billing === "month" ? "month" : null;
  const templateId = params.template?.trim() || null;

  return (
    <AuthForm
      mode="sign-up"
      planSlug={planSlug}
      billingInterval={billingInterval}
      templateId={templateId}
    />
  );
}
