import { AuthLayout } from "@/components/AuthLayout";
import { ResetPasswordForm } from "@/components/PasswordForms";

export const dynamic = "force-dynamic";

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const sp = await searchParams;
  const token = (sp.token ?? "").trim();
  return (
    <AuthLayout
      heading="Choose a new password"
      sub="Pick a password you haven't used before. You'll be signed out of all devices."
      asideTitle="Almost done."
      asideHighlight="Set a new password."
      asideText="Your reset link works once and expires an hour after it was requested. After this step you can sign in again with your new password."
    >
      <ResetPasswordForm token={token} />
    </AuthLayout>
  );
}
