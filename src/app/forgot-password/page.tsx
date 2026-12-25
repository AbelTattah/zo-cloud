import { redirect } from "next/navigation";
import { AuthLayout } from "@/components/AuthLayout";
import { ForgotPasswordForm } from "@/components/PasswordForms";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function ForgotPasswordPage() {
  const user = await getCurrentUser().catch(() => null);
  if (user) redirect("/dashboard/settings");
  return (
    <AuthLayout
      heading="Reset your password"
      sub="Enter your account email and we'll send you a secure link to choose a new password."
      asideTitle="Forgot your password?"
      asideHighlight="Get back in safely."
      asideText="We'll email you a one-time link that expires after an hour. Your password stays unchanged until you set a new one."
    >
      <ForgotPasswordForm />
    </AuthLayout>
  );
}
