import type { Metadata } from "next";
import { Bars, formatDateTime, Page, Stat, Table } from "@/components/ui";
import { APPLICATION_STATUSES, label } from "@/lib/rules";
import { overview, recentActivity, trends } from "@/lib/services/admin";
import { requirePage } from "@/lib/session";

export const metadata: Metadata = { title: "Administration" };

export default async function AdminOverview() {
  const actor = await requirePage("admin");
  const [o, t, activity] = await Promise.all([overview(actor), trends(actor), recentActivity(actor)]);
  return (
    <Page title="Platform overview">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat name="Students" value={o.students} href="/admin/users?role=student" />
        <Stat name="Employer accounts" value={o.employers} href="/admin/users?role=employer" />
        <Stat name="Companies" value={o.companies} href="/admin/companies" />
        <Stat name="Open reports" value={o.openReports} href="/admin/reports" />
        <Stat name="Internships" value={o.internships} href="/admin/listings" />
        <Stat name="Active internships" value={o.activeInternships} href="/admin/listings" />
        <Stat name="Applications" value={o.applications} />
      </div>
      <h2 className="mb-3 mt-8">Last six months</h2>
      <Table head={["Month (UTC)", "New students", "New employers", "Listings created", "Applications"]}>
        {t.months.map((m) => (
          <tr key={m.month}>
            <td>{m.month}</td>
            <td>{m.students}</td>
            <td>{m.employers}</td>
            <td>{m.listings}</td>
            <td>{m.applications}</td>
          </tr>
        ))}
      </Table>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="card">
          <h2 className="mb-3">Application status distribution</h2>
          <Bars
            rows={APPLICATION_STATUSES.map((s) => ({
              name: label(s),
              value: t.status.find((x) => x.status === s)?.n ?? 0,
            }))}
          />
        </section>
        <section className="card">
          <h2 className="mb-3">Recent activity</h2>
          <ul className="divide-y divide-line text-sm">
            {activity.map((a, i) => (
              <li key={i} className="flex flex-wrap justify-between gap-2 py-2">
                <span>
                  <span className="font-medium">{a.kind}:</span> {a.label}
                </span>
                <span className="muted">{formatDateTime(a.at)}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </Page>
  );
}
