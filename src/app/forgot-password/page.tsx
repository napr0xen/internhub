import type { Metadata } from "next";
import { forgotPasswordAction } from "@/app/actions";
import { ActionForm, Field } from "@/components/form";
import { Page } from "@/components/ui";
import { mailConfigured } from "@/lib/mail";

export const metadata: Metadata = { title: "Reset password" };

export default function ForgotPassword() {
  const unavailable = !mailConfigured() && process.env.NODE_ENV === "production";
  return (
    <Page title="Reset your password" narrow>
      <div className="card">
        {unavailable ? (
          <p>Password reset by email is not set up on this server yet. Please contact the site administrator.</p>
        ) : (
          <ActionForm action={forgotPasswordAction} submit="Send reset link">
            <Field label="Email" name="email" type="email" autoComplete="email" required />
          </ActionForm>
        )}
        {!mailConfigured() && !unavailable && (
          <p className="muted mt-3">Development mode: the link is printed in the server log.</p>
        )}
      </div>
    </Page>
  );
}
