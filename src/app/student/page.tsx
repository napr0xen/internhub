import type { Metadata } from "next";
import Link from "next/link";
import { ListingCard, ListingGrid } from "@/components/listing";
import { Ring } from "@/components/visuals";
import { Empty, formatDate, Page, Stat, Status } from "@/components/ui";
import { profileCompletion, today } from "@/lib/rules";
import { ensureDeadlineReminders, studentApplications } from "@/lib/services/applications";
import { latestListings, recommendedListings, savedListings } from "@/lib/services/internships";
import { getStudentProfile } from "@/lib/services/profiles";
import { requirePage } from "@/lib/session";

export const metadata: Metadata = { title: "Dashboard" };

export default async function StudentDashboard() {
  const actor = await requirePage("student");
  await ensureDeadlineReminders(actor);
  const [profile, applications, saved, recommended, latest] = await Promise.all([
    getStudentProfile(actor.id),
    studentApplications(actor),
    savedListings(actor),
    recommendedListings(actor, 3),
    latestListings(3),
  ]);
  const completion = profileCompletion(profile);
  const active = applications.filter((a) => !["accepted", "rejected", "withdrawn"].includes(a.status));
  const deadlines = saved
    .filter((s) => s.status === "published" && s.deadline && s.deadline >= today())
    .sort((a, b) => a.deadline!.localeCompare(b.deadline!))
    .slice(0, 5);
  return (
    <Page
      title="Your dashboard"
      actions={
        <Link className="btn" href="/internships">
          Find internships
        </Link>
      }
    >
      {completion.percent < 100 && (
        <div className="card mb-6 flex items-center gap-4">
          <span className="relative grid shrink-0 place-items-center">
            <Ring share={completion.percent / 100} size={72} label={`Profile ${completion.percent}% complete`} />
            <span aria-hidden className="absolute font-semibold tabular-nums">
              {completion.percent}%
            </span>
          </span>
          <div>
            <p className="font-medium">Your profile is {completion.percent}% complete</p>
            <p className="muted mt-1">
              Still missing: {completion.missing.join(", ")}.{" "}
              <Link className="link" href="/student/profile">
                Complete your profile
              </Link>
            </p>
          </div>
        </div>
      )}
      <div className="stats">
        <Stat name="Applications" value={applications.length} href="/student/applications" />
        <Stat name="In progress" value={active.length} href="/student/applications" />
        <Stat
          name="Interviews"
          value={applications.filter((a) => a.status === "interview").length}
          href="/student/applications"
        />
        <Stat name="Saved" value={saved.length} href="/student/saved" />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="card">
          <h2 className="mb-3">Recent application activity</h2>
          {applications.length ? (
            <ul className="divide-y divide-line text-sm">
              {[...applications]
                .sort((a, b) => +b.updatedAt - +a.updatedAt)
                .slice(0, 5)
                .map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-3 py-2">
                    <Link className="link" href={`/student/applications/${a.id}`}>
                      {a.title}
                    </Link>
                    <span className="flex shrink-0 items-center gap-2">
                      <span className="muted">{formatDate(a.updatedAt)}</span>
                      <Status value={a.status} />
                    </span>
                  </li>
                ))}
            </ul>
          ) : (
            <p className="muted">No applications yet.</p>
          )}
        </section>
        <section className="card">
          <h2 className="mb-3">Upcoming deadlines</h2>
          {deadlines.length ? (
            <ul className="divide-y divide-line text-sm">
              {deadlines.map((d) => (
                <li key={d.id} className="flex justify-between gap-3 py-2">
                  <Link className="link" href={`/internships/${d.id}`}>
                    {d.title}
                  </Link>
                  <span className="muted shrink-0">{formatDate(d.deadline)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">Save internships to see their deadlines here.</p>
          )}
        </section>
      </div>
      <h2 className="mb-3 mt-8">Recommended for your skills</h2>
      {recommended.length ? (
        <ListingGrid>
          {recommended.map((l) => (
            <ListingCard key={l.id} listing={l} note={`Matches: ${l.matched.join(", ")}`} />
          ))}
        </ListingGrid>
      ) : (
        <Empty title="No skill matches yet">
          Add skills to your profile and we will show open roles that ask for them.
        </Empty>
      )}
      {latest.length > 0 && (
        <>
          <h2 className="mb-3 mt-8">Recently posted</h2>
          <ListingGrid>
            {latest.map((l) => (
              <ListingCard key={l.id} listing={l} />
            ))}
          </ListingGrid>
        </>
      )}
    </Page>
  );
}
