import type { Metadata } from "next";
import Link from "next/link";
import { Bars, formatDate, Page, Stat, Table } from "@/components/ui";
import { APPLICATION_STATUSES, label, today } from "@/lib/rules";
import { employerAnalytics } from "@/lib/services/applications";
import { requirePage } from "@/lib/session";

export const metadata: Metadata = { title: "Analytics" };

export default async function Analytics({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const actor = await requirePage("employer");
  const raw = (await searchParams).days;
  const days = raw === "30" || raw === "90" ? Number(raw) : undefined;
  const { counts, total, shortlisted, perListing } = await employerAnalytics(actor, days);
  const soon = today(14);
  const closing = perListing.filter(
    (l) => l.status === "published" && l.deadline && l.deadline >= today() && l.deadline <= soon,
  );
  const rate = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : "—");
  return (
    <Page
      title="Recruitment analytics"
      intro="Applications received in the selected period. Views are all-time."
      actions={[
        ["30", "30 days"],
        ["90", "90 days"],
        ["", "All time"],
      ].map(([value, text]) => (
        <Link
          key={text}
          className={(value || undefined) === (days ? String(days) : undefined) ? "btn" : "btn-quiet"}
          href={value ? `/employer/analytics?days=${value}` : "/employer/analytics"}
        >
          {text}
        </Link>
      ))}
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat name="Applications" value={total} />
        <Stat name="Reached shortlist" value={rate(shortlisted, total)} />
        <Stat name="Accepted" value={rate(counts.accepted, total)} />
      </div>
      <p className="muted mt-2">
        “Reached shortlist” is the share ever shortlisted, interviewed or accepted. “Accepted” is the share currently
        accepted.
      </p>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="card">
          <h2 className="mb-3">Current status of applications</h2>
          <Bars rows={APPLICATION_STATUSES.map((s) => ({ name: label(s), value: counts[s] }))} />
        </section>
        <section className="card">
          <h2 className="mb-3">Deadlines in the next 14 days</h2>
          {closing.length ? (
            <ul className="space-y-2 text-sm">
              {closing.map((l) => (
                <li key={l.id} className="flex justify-between gap-3">
                  <Link className="link" href={`/employer/listings/${l.id}`}>
                    {l.title}
                  </Link>
                  <span className="muted">{formatDate(l.deadline)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">No published listing closes soon.</p>
          )}
        </section>
      </div>
      <h2 className="mb-3 mt-8">Listing performance</h2>
      <Table head={["Listing", "Views", "Applications", "Reached shortlist"]}>
        {perListing.map((l) => (
          <tr key={l.id}>
            <td>
              <Link className="link" href={`/employer/listings/${l.id}`}>
                {l.title}
              </Link>
            </td>
            <td>{l.views}</td>
            <td>{l.applications}</td>
            <td>{rate(l.shortlisted, l.applications)}</td>
          </tr>
        ))}
      </Table>
    </Page>
  );
}
