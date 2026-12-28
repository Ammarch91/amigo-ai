import type { Metadata } from "next";
import { AuthForm } from "@/components/site/auth-form";

export const metadata: Metadata = { title: "Create Customer Account" };

export default function SignUpPage() {
  return <AuthForm mode="sign-up" />;
}
