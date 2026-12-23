import type { Metadata } from "next";
import { profileAction, removeStudentFileAction, studentFileAction } from "@/app/actions";
import { ActionForm, Field } from "@/components/form";
import { Page } from "@/components/ui";
import { getStudentProfile } from "@/lib/services/profiles";
import { requirePage } from "@/lib/session";

export const metadata: Metadata = { title: "My profile" };

export default async function Profile({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const actor = await requirePage("student");
  const p = await getStudentProfile(actor.id);
  return (
    <Page title="My profile" intro="Companies see this after you apply to them.">
      {(await searchParams).welcome && (
        <p role="status" className="badge mb-4">
          Welcome to InternHub. Add your resume to be ready to apply.
        </p>
      )}
      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="card">
          <ActionForm action={profileAction} submit="Save profile">
            <Field label="Full name" name="name" defaultValue={p.name} required />
            <Field label="University" name="university" defaultValue={p.university} />
            <Field label="Degree or programme" name="degree" defaultValue={p.degree} />
            <Field label="Major or field of study" name="major" defaultValue={p.major} />
            <Field label="Graduation year" name="graduationYear" type="number" defaultValue={p.graduationYear} />
            <Field label="Location" name="location" defaultValue={p.location} />
            <Field label="Skills" name="skills" defaultValue={p.skills.join(", ")} hint="Separate with commas." />
            <Field label="Professional biography" name="bio" rows={5} defaultValue={p.bio} />
          </ActionForm>
        </div>
        <div className="space-y-6">
          {(["resume", "photo"] as const).map((kind) => {
            const id = kind === "resume" ? p.resumeId : p.photoId;
            return (
              <section key={kind} className="card space-y-3">
                <h2>{kind === "resume" ? "Resume" : "Profile photo"}</h2>
                {!id ? (
                  <p className="muted">Nothing uploaded.</p>
                ) : kind === "resume" ? (
                  <a className="link text-sm" href={`/files/${id}`}>
                    Download {p.resumeName}
                  </a>
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={`/files/${id}`} alt="Your profile photo" className="size-24 rounded-md object-cover" />
                )}
                <ActionForm
                  action={studentFileAction.bind(null, kind)}
                  submit="Upload"
                  submitClass="btn-quiet"
                  resetOnSuccess
                >
                  <Field
                    label={kind === "resume" ? "New resume (PDF, max 4 MB)" : "New photo (PNG, JPEG or WebP, max 1 MB)"}
                    name={kind}
                    type="file"
                    accept={kind === "resume" ? "application/pdf" : "image/png,image/jpeg,image/webp"}
                    required
                  />
                </ActionForm>
                {id && (
                  <form action={removeStudentFileAction.bind(null, kind)}>
                    <button className="btn-danger">Remove</button>
                  </form>
                )}
              </section>
            );
          })}
        </div>
      </div>
    </Page>
  );
}
