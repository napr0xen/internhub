import type { Metadata } from "next";
import Link from "next/link";
import { formatDate, Page, Stat, Status } from "@/components/ui";
import { companyApplications, employerAnalytics } from "@/lib/services/applications";
import { companyListings } from "@/lib/services/internships";
import { getCompany } from "@/lib/services/profiles";
import { requirePage } from "@/lib/session";

export const metadata: Metadata = { title: "Dashboard" };

export default async function EmployerDashboard() {
  const actor = await requirePage("employer");
  const [company, listings, stats, recent] = await Promise.all([
    getCompany(actor.companyId!),
    companyListings(actor),
    employerAnalytics(actor),
    companyApplications(actor),
  ]);
  const count = (status: string) => listings.filter((l) => l.listing.status === status).length;
  return (
    <Page
      title={company.name}
      intro={
        <Link className="link" href={`/companies/${company.slug}`}>
          View public profile
        </Link>
      }
      actions={
        <Link className="btn" href="/employer/listings/new">
          Post an internship
        </Link>
      }
    >
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat name="Total internships" value={listings.length} href="/employer/listings" />
        <Stat name="Published" value={count("published")} href="/employer/listings" />
        <Stat name="Drafts" value={count("draft")} href="/employer/listings" />
        <Stat name="Total applications" value={stats.total} href="/employer/applications" />
        <Stat name="Awaiting review" value={stats.counts.submitted} href="/employer/applications?status=submitted" />
        <Stat name="Shortlisted" value={stats.counts.shortlisted} href="/employer/applications?status=shortlisted" />
        <Stat name="Interviews" value={stats.counts.interview} href="/employer/applications?status=interview" />
        <Stat name="Accepted" value={stats.counts.accepted} href="/employer/applications?status=accepted" />
      </div>
      <section className="card mt-6">
        <h2 className="mb-3">Latest applications</h2>
        {recent.length ? (
          <ul className="divide-y divide-line text-sm">
            {recent.slice(0, 8).map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>
                  <Link className="link" href={`/employer/applications/${a.id}`}>
                    {a.studentName}
                  </Link>{" "}
                  · {a.title}
                </span>
                <span className="flex items-center gap-2">
                  <span className="muted">{formatDate(a.createdAt)}</span>
                  <Status value={a.status} />
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">Applications appear here once students apply to a published listing.</p>
        )}
      </section>
    </Page>
  );
}
