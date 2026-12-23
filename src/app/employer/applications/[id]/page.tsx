import { applicationStatusAction, interviewAction, noteAction } from "../../actions";
import { ApplicationBody } from "@/components/application";
import { ActionForm, Field } from "@/components/form";
import { formatDateTime, Page, Status } from "@/components/ui";
import { canTransition, EMPLOYER_TRANSITIONS, label } from "@/lib/rules";
import { getApplication } from "@/lib/services/applications";
import { orNotFound, requirePage, uuidParam } from "@/lib/session";

export default async function Candidate({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requirePage("employer");
  const id = uuidParam((await params).id);
  const data = await orNotFound(getApplication(actor, id));
  const { application: a, listing } = data;
  const { name, candidate, notes } = data.employer!;
  const next = EMPLOYER_TRANSITIONS[a.status];
  const mayInterview = a.status === "interview" || canTransition(a.status, "interview");
  return (
    <Page
      title={name}
      intro={
        <span className="flex flex-wrap items-center gap-2">
          {listing.title} <Status value={a.status} />
        </span>
      }
    >
      {!candidate ? (
        <p className="card muted mb-6">The candidate withdrew, so their details are no longer shared.</p>
      ) : (
        <section className="card mb-6 flex flex-col gap-4 text-sm sm:flex-row">
          {candidate.profile.photoId && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`/files/${candidate.profile.photoId}`} alt="" className="size-20 rounded-md object-cover" />
          )}
          <div className="space-y-1">
            <p>
              <a className="link" href={`mailto:${candidate.email}`}>
                {candidate.email}
              </a>
            </p>
            <p>
              {[
                candidate.profile.degree,
                candidate.profile.major,
                candidate.profile.university,
                candidate.profile.graduationYear && `class of ${candidate.profile.graduationYear}`,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <p className="muted">{candidate.profile.location}</p>
            <p className="whitespace-pre-line">{candidate.profile.bio}</p>
            <ul className="flex flex-wrap gap-2">
              {candidate.profile.skills.map((s) => (
                <li key={s} className="badge">
                  {s}
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <ApplicationBody data={data} />

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <section className="card">
          <h2 className="mb-3">Decision</h2>
          <ActionForm
            action={applicationStatusAction.bind(null, id)}
            submit="Update status"
            closed={
              next.length ? undefined : (
                <p className="muted">This application is {label(a.status).toLowerCase()} and cannot change.</p>
              )
            }
          >
            <Field label="New status" name="status" options={next.map((s) => [s, label(s)] as const)} required />
          </ActionForm>
        </section>
        {mayInterview && (
          <section className="card">
            <h2 className="mb-3">Schedule interview</h2>
            <ActionForm action={interviewAction.bind(null, id)} submit="Save interview" resetOnSuccess>
              <Field label="Date and time (UTC)" name="scheduledAt" type="datetime-local" required />
              <Field label="Place or meeting link" name="location" required />
              <Field label="Details for the candidate" name="details" rows={2} />
            </ActionForm>
          </section>
        )}
        <section className="card">
          <h2 className="mb-1">Internal notes</h2>
          <p className="muted mb-3">Only your company can see these.</p>
          <ActionForm action={noteAction.bind(null, id)} submit="Add note" submitClass="btn-quiet" resetOnSuccess>
            <Field label="Note" name="body" rows={3} required />
          </ActionForm>
          <ul className="mt-4 space-y-3 text-sm">
            {notes.map((n) => (
              <li key={n.id} className="border-t border-line pt-2">
                <p className="whitespace-pre-line">{n.body}</p>
                <p className="muted">
                  {n.author ?? "Former member"} · {formatDateTime(n.createdAt)}
                </p>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </Page>
  );
}
