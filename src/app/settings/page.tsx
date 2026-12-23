import type { Metadata } from "next";
import { changePasswordAction, deleteAccountAction } from "@/app/actions";
import { ActionForm, Field } from "@/components/form";
import { Page } from "@/components/ui";
import { requirePage } from "@/lib/session";

export const metadata: Metadata = { title: "Settings" };

export default async function Settings() {
  const actor = await requirePage();
  return (
    <Page title="Account settings" intro={`Signed in as ${actor.email}`} narrow>
      <section className="card mb-6">
        <h2 className="mb-3">Change password</h2>
        <ActionForm action={changePasswordAction} submit="Change password" resetOnSuccess>
          <Field
            label="Current password"
            name="currentPassword"
            type="password"
            autoComplete="current-password"
            required
          />
          <Field
            label="New password"
            name="password"
            type="password"
            autoComplete="new-password"
            hint="At least 10 characters."
            required
          />
        </ActionForm>
      </section>
      {actor.role !== "admin" && (
        <section className="card border-red-200">
          <h2>Delete account</h2>
          <p className="muted my-3">
            {actor.role === "student"
              ? "This permanently deletes your profile, files and applications."
              : "This permanently deletes your user. If you are your company’s only user, the company is disabled and its listings are closed."}
          </p>
          <ActionForm
            action={deleteAccountAction}
            submit="Delete my account"
            submitClass="btn-danger"
            confirm="Permanently delete your account? This cannot be undone."
          >
            <Field label="Password" name="password" type="password" autoComplete="current-password" required />
          </ActionForm>
        </section>
      )}
    </Page>
  );
}
