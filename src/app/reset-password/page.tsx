import type { Metadata } from "next";
import { resetPasswordAction } from "@/app/actions";
import { ActionForm, Field } from "@/components/form";
import { Page } from "@/components/ui";

export const metadata: Metadata = { title: "Choose a new password", referrer: "no-referrer" };

export default async function ResetPassword({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const token = String((await searchParams).token ?? "");
  return (
    <Page title="Choose a new password" narrow>
      <div className="card">
        <ActionForm action={resetPasswordAction.bind(null, token)} submit="Update password">
          <Field
            label="New password"
            name="password"
            type="password"
            autoComplete="new-password"
            hint="At least 10 characters."
            required
          />
        </ActionForm>
      </div>
    </Page>
  );
}
