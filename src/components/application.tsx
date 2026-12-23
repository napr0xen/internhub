import type { getApplication } from "@/lib/services/applications";
import { formatDateTime, Status } from "./ui";

/** The parts of an application both sides may see: what was sent, interviews and status history. */
export function ApplicationBody({ data }: { data: Awaited<ReturnType<typeof getApplication>> }) {
  const { application: a, events, interviews, resumeName } = data;
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
      <div className="card space-y-5 text-sm">
        <section>
          <h2>Resume</h2>
          {a.status === "withdrawn" && data.employer ? (
            <p className="muted mt-1">The candidate withdrew, so the resume is no longer available.</p>
          ) : (
            <a className="link mt-1 inline-block" href={`/files/${a.resumeId}`}>
              Download {resumeName}
            </a>
          )}
        </section>
        <section>
          <h2>Cover letter</h2>
          <p className="mt-1 whitespace-pre-line leading-6">{a.coverLetter || "No cover letter was included."}</p>
        </section>
        {a.answers.map((x) => (
          <section key={x.question}>
            <h3 className="font-semibold">{x.question}</h3>
            <p className="mt-1 whitespace-pre-line leading-6">{x.answer}</p>
          </section>
        ))}
      </div>
      <aside className="space-y-4">
        {interviews.length > 0 && (
          <div className="card text-sm">
            <h2 className="mb-2">Interviews</h2>
            <ul className="space-y-3">
              {interviews.map((i) => (
                <li key={i.id}>
                  <p className="font-medium">{formatDateTime(i.scheduledAt)}</p>
                  <p className="break-words">{i.location}</p>
                  {i.details && <p className="muted whitespace-pre-line">{i.details}</p>}
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="card text-sm">
          <h2 className="mb-2">History</h2>
          <ol className="space-y-2">
            {events.map((e) => (
              <li key={e.id} className="flex items-center justify-between gap-2">
                <Status value={e.status} />
                <span className="muted">{formatDateTime(e.createdAt)}</span>
              </li>
            ))}
          </ol>
        </div>
      </aside>
    </div>
  );
}
