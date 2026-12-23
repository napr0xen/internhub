import type { getApplication } from "@/lib/services/applications";
import { label } from "@/lib/rules";
import { formatDateTime, Status } from "./ui";

const STOPS = ["submitted", "under_review", "shortlisted", "interview", "accepted"] as const;

/** Where this application is. Filled stations are ones it really passed through; skipped ones stay hollow. */
function StatusRoute({ status, seen }: { status: string; seen: Set<string> }) {
  const ended = status === "rejected" || status === "withdrawn";
  const stops: string[] = ended ? [...STOPS.filter((s) => seen.has(s)), status] : [...STOPS];
  const at = stops.indexOf(status);
  return (
    <ol aria-label="Application progress" className="card mb-6 flex !px-2 !py-4">
      {stops.map((s, i) => (
        <li
          key={s}
          aria-current={i === at ? "step" : undefined}
          className="relative flex flex-1 flex-col items-center gap-2 text-center text-xs sm:text-sm"
        >
          {i > 0 && (
            <span aria-hidden className="absolute right-1/2 top-[9px] h-[3px] w-full bg-line">
              {i <= at && <span className="grow block h-full bg-brand" style={{ animationDelay: `${i * 0.12}s` }} />}
            </span>
          )}
          <span
            aria-hidden
            className={`station !mt-0 ${
              i === at
                ? `station-here bg-white ${ended ? "border-red-700" : "border-accent"}`
                : seen.has(s)
                  ? "border-brand bg-brand"
                  : "border-line bg-white"
            }`}
          />
          <span className={i === at ? "font-semibold" : "text-muted"}>{label(s)}</span>
        </li>
      ))}
    </ol>
  );
}

/** The parts of an application both sides may see: what was sent, interviews and status history. */
export function ApplicationBody({ data }: { data: Awaited<ReturnType<typeof getApplication>> }) {
  const { application: a, events, interviews, resumeName } = data;
  return (
    <>
      <StatusRoute status={a.status} seen={new Set(events.map((e) => e.status))} />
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
    </>
  );
}
