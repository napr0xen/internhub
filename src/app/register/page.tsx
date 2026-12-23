import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { registerAction } from "@/app/actions";
import { ActionForm, Field } from "@/components/form";
import { Page } from "@/components/ui";
import { getActor, home } from "@/lib/session";

export const metadata: Metadata = { title: "Create account" };

export default async function Register({ searchParams }: { searchParams: Promise<{ role?: string }> }) {
  const actor = await getActor();
  if (actor) redirect(home(actor.role));
  const role = (await searchParams).role === "employer" ? "employer" : "student";
  const tab = (value: string, text: string) => (
    <Link
      href={`/register?role=${value}`}
      aria-current={role === value ? "page" : undefined}
      className={role === value ? "btn" : "btn-quiet"}
    >
      {text}
    </Link>
  );
  return (
    <Page title={role === "student" ? "Create your student account" : "Create your employer account"} narrow>
      <nav aria-label="Account type" className="mb-4 flex gap-2">
        {tab("student", "I’m a student")}
        {tab("employer", "I’m an employer")}
      </nav>
      <div className="card">
        <ActionForm key={role} action={registerAction} submit="Create account">
          <input type="hidden" name="role" value={role} />
          <Field label={role === "student" ? "Full name" : "Your name"} name="name" autoComplete="name" required />
          <Field
            label={role === "student" ? "Email" : "Work email"}
            name="email"
            type="email"
            autoComplete="email"
            required
          />
          <Field
            label="Password"
            name="password"
            type="password"
            autoComplete="new-password"
            hint="At least 10 characters."
            required
          />
          {role === "student" ? (
            <>
              <Field label="University" name="university" />
              <Field label="Degree or programme" name="degree" />
              <Field label="Major or field of study" name="major" />
              <Field label="Graduation year" name="graduationYear" type="number" min={1990} max={2100} />
              <Field label="Location" name="location" />
              <Field label="Skills" name="skills" hint="Separate with commas, for example: React, SQL, Figma" />
              <Field label="Short biography" name="bio" rows={4} />
            </>
          ) : (
            <>
              <Field label="Company name" name="companyName" required />
              <Field label="Industry" name="industry" />
              <Field label="Website" name="website" type="url" placeholder="https://" />
              <Field label="Company location" name="location" />
              <Field label="Company description" name="description" rows={4} />
            </>
          )}
          <label className="flex gap-2 text-sm">
            <input type="checkbox" name="consent" value="yes" required className="mt-1" />
            <span>
              I have read the{" "}
              <Link className="link" href="/privacy" target="_blank">
                privacy notice
              </Link>
              .
            </span>
          </label>
        </ActionForm>
        <p className="muted mt-4">
          Already registered?{" "}
          <Link className="link" href="/login">
            Sign in
          </Link>
        </p>
      </div>
    </Page>
  );
}
