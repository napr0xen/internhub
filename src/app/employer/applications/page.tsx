import type { Metadata } from "next";
import Link from "next/link";
import { Empty, formatDate, Page, Status, Table } from "@/components/ui";
import { APPLICATION_STATUSES, label } from "@/lib/rules";
import { companyApplications } from "@/lib/services/applications";
import { companyListings } from "@/lib/services/internships";
import { requirePage, uuidParam } from "@/lib/session";

export const metadata: Metadata = { title: "Applications" };

export default async function Applications({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; internship?: string }>;
}) {
  const actor = await requirePage("employer");
  const { status, internship } = await searchParams;
  const internshipId = internship ? uuidParam(internship) : undefined;
  const [rows, listings] = await Promise.all([
    companyApplications(actor, { status, internshipId }),
    companyListings(actor),
  ]);
  return (
    <Page title="Applications">
      <form key={`${status}-${internship}`} className="mb-4 flex flex-wrap items-end gap-3">
        <label className="text-sm font-medium">
          Listing
          <select name="internship" defaultValue={internship ?? ""} className="input mt-1 max-w-xs">
            <option value="">All listings</option>
            {listings.map(({ listing }) => (
              <option key={listing.id} value={listing.id}>
                {listing.title}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium">
          Status
          <select name="status" defaultValue={status ?? ""} className="input mt-1">
            <option value="">Any status</option>
            {APPLICATION_STATUSES.map((s) => (
              <option key={s} value={s}>
                {label(s)}
              </option>
            ))}
          </select>
        </label>
        <button className="btn-quiet">Filter</button>
      </form>
      {rows.length ? (
        <Table head={["Candidate", "Listing", "Applied", "Status"]}>
          {rows.map((a) => (
            <tr key={a.id}>
              <td>
                <Link className="link" href={`/employer/applications/${a.id}`}>
                  {a.studentName}
                </Link>
              </td>
              <td>{a.title}</td>
              <td>{formatDate(a.createdAt)}</td>
              <td>
                <Status value={a.status} />
              </td>
            </tr>
          ))}
        </Table>
      ) : (
        <Empty title="No applications match" />
      )}
    </Page>
  );
}
