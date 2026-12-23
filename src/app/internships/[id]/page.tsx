import Link from "next/link";
import { applyAction, reportAction, saveAction } from "@/app/actions";
import { ActionForm, Field } from "@/components/form";
import { Logo } from "@/components/listing";
import { formatDate, formatPay, Page, Status } from "@/components/ui";
import { label } from "@/lib/rules";
import { countView, getListing } from "@/lib/services/internships";
import { getStudentProfile } from "@/lib/services/profiles";
import { getActor, orNotFound, uuidParam } from "@/lib/session";

export default async function Internship({ params }: { params: Promise<{ id: string }> }) {
  const id = uuidParam((await params).id);
  const actor = await getActor();
  const { listing: l, company, open, owner, saved, applicationId } = await orNotFound(getListing(actor, id));
  if (open) await countView(actor, id);
  const profile = actor?.role === "student" ? await getStudentProfile(actor.id) : null;

  const facts = [
    ["Location", l.location],
    ["Work arrangement", label(l.arrangement)],
    ["Schedule", label(l.employmentType)],
    ["Duration", `${l.durationWeeks} weeks`],
    ["Compensation", formatPay(l.monthlyPay, l.currency)],
    ["Expected start", l.startDate && formatDate(l.startDate)],
    ["Apply by", l.deadline && formatDate(l.deadline)],
    ["Openings", l.openings],
  ].filter(([, value]) => value);
  const sections = [
    ["About the role", l.description],
    ["Responsibilities", l.responsibilities],
    ["Qualifications", l.qualifications],
    ["How to apply", l.instructions],
  ].filter(([, body]) => body);

  return (
    <Page
      title={l.title}
      intro={
        <span className="flex items-center gap-2">
          <Logo id={company.logoId} name={company.name} size={28} />
          <Link className="link" href={`/companies/${company.slug}`}>
            {company.name}
          </Link>
          <span className="badge">{l.category}</span>
          {!open && <Status value={l.removed ? "removed" : l.status === "published" ? "closed" : l.status} />}
        </span>
      }
      actions={
        <>
          {owner && (
            <Link className="btn-quiet" href={`/employer/listings/${l.id}`}>
              Manage listing
            </Link>
          )}
          {actor?.role === "student" && (saved || open) && (
            <ActionForm
              action={saveAction.bind(null, id, !saved)}
              submit={saved ? "Remove from saved" : "Save"}
              submitClass="btn-quiet"
              className=""
            />
          )}
          {open && !applicationId && (!actor || actor.role === "student") && (
            <a className="btn" href="#apply">
              Apply
            </a>
          )}
        </>
      }
    >
      <div className="grid gap-6 lg:grid-cols-[1fr_20rem] lg:grid-rows-[auto_1fr]">
        {/* Phones: the key facts come before the long text. */}
        <dl className="card grid h-fit grid-cols-2 gap-3 text-sm lg:col-start-2 lg:row-start-1 lg:grid-cols-1">
          {facts.map(([name, value]) => (
            <div key={name}>
              <dt className="text-muted">{name}</dt>
              <dd className="font-medium">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="space-y-6 lg:col-start-1 lg:row-span-2 lg:row-start-1">
          <div className="card space-y-5">
            {sections.map(([title, body]) => (
              <section key={title}>
                <h2>{title}</h2>
                <p className="mt-2 whitespace-pre-line text-sm leading-6">{body}</p>
              </section>
            ))}
            {l.skills.length > 0 && (
              <section>
                <h2>Skills</h2>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {l.skills.map((s) => (
                    <li key={s} className="badge">
                      {s}
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>

          <section id="apply" className="card scroll-mt-4">
            <h2 className="mb-3">Apply for this internship</h2>
            {applicationId ? (
              <p>
                You have applied.{" "}
                <Link className="link" href={`/student/applications/${applicationId}`}>
                  Track your application
                </Link>
              </p>
            ) : !open ? (
              <p className="muted">This internship is no longer accepting applications.</p>
            ) : !actor ? (
              <p>
                <Link className="link" href="/login">
                  Sign in
                </Link>{" "}
                or{" "}
                <Link className="link" href="/register?role=student">
                  create a student account
                </Link>{" "}
                to apply.
              </p>
            ) : actor.role !== "student" ? (
              <p className="muted">Only student accounts can apply.</p>
            ) : (
              <ActionForm action={applyAction.bind(null, id)} submit="Submit application">
                <Field
                  label="Resume (PDF, up to 4 MB)"
                  name="resume"
                  type="file"
                  accept="application/pdf"
                  required={!profile?.resumeId}
                  hint={
                    profile?.resumeId
                      ? `Leave empty to send your saved resume: ${profile.resumeName}`
                      : "It is also saved to your profile."
                  }
                />
                <Field label="Cover letter" name="coverLetter" rows={6} />
                {l.questions.map((q, i) => (
                  <Field key={q} label={q} name={`answer${i}`} rows={3} required />
                ))}
                <p className="muted">Submitting shares your profile, email address and resume with {company.name}.</p>
              </ActionForm>
            )}
          </section>
        </div>
        {actor && actor.role !== "admin" && !owner && (
          <details className="card h-fit !p-4 text-sm lg:col-start-2">
            <summary className="cursor-pointer font-medium">Report this listing</summary>
            <div className="mt-3">
              <ActionForm action={reportAction.bind(null, id)} submit="Send report" submitClass="btn-quiet">
                <Field label="What is wrong?" name="reason" rows={3} required />
              </ActionForm>
            </div>
          </details>
        )}
      </div>
    </Page>
  );
}
