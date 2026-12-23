import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { loginAction } from "@/app/actions";
import { ActionForm, Field } from "@/components/form";
import { Page } from "@/components/ui";
import { getActor, home } from "@/lib/session";

export const metadata: Metadata = { title: "Sign in" };

export default async function Login({ searchParams }: { searchParams: Promise<{ reset?: string }> }) {
  const actor = await getActor();
  if (actor) redirect(home(actor.role));
  return (
    <Page title="Sign in" narrow>
      {(await searchParams).reset && (
        <p role="status" className="badge mb-4">
          Password updated. Sign in with your new password.
        </p>
      )}
      <div className="card">
        <ActionForm action={loginAction} submit="Sign in">
          <Field label="Email" name="email" type="email" autoComplete="email" required />
          <Field label="Password" name="password" type="password" autoComplete="current-password" required />
        </ActionForm>
        <p className="muted mt-4">
          <Link className="link" href="/forgot-password">
            Forgot your password?
          </Link>{" "}
          · New here?{" "}
          <Link className="link" href="/register">
            Create an account
          </Link>
        </p>
      </div>
    </Page>
  );
}
