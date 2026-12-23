import type { Metadata } from "next";
import Link from "next/link";
import { Empty, formatDate, Page, Status, Table } from "@/components/ui";
import { companyListings } from "@/lib/services/internships";
import { requirePage } from "@/lib/session";

export const metadata: Metadata = { title: "Listings" };

export default async function Listings() {
  const rows = await companyListings(await requirePage("employer"));
  return (
    <Page
      title="Internship listings"
      actions={
        <Link className="btn" href="/employer/listings/new">
          Post an internship
        </Link>
      }
    >
      {rows.length ? (
        <Table head={["Title", "Status", "Deadline", "Views", "Applications"]}>
          {rows.map(({ listing: l, applications }) => (
            <tr key={l.id}>
              <td>
                <Link className="link" href={`/employer/listings/${l.id}`}>
                  {l.title}
                </Link>
              </td>
              <td>
                <Status value={l.removed ? "removed" : l.status} />
              </td>
              <td>{formatDate(l.deadline)}</td>
              <td>{l.views}</td>
              <td>
                <Link className="link" href={`/employer/applications?internship=${l.id}`}>
                  {applications}
                </Link>
              </td>
            </tr>
          ))}
        </Table>
      ) : (
        <Empty title="No listings yet">Post your first internship. It stays a draft until you publish it.</Empty>
      )}
    </Page>
  );
}
