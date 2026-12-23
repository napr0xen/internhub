import type { Metadata } from "next";
import Link from "next/link";
import { Empty, formatDate, Page, Status, Table } from "@/components/ui";
import { studentApplications } from "@/lib/services/applications";
import { requirePage } from "@/lib/session";

export const metadata: Metadata = { title: "My applications" };

export default async function Applications() {
  const rows = await studentApplications(await requirePage("student"));
  return (
    <Page title="My applications">
      {rows.length ? (
        <Table head={["Internship", "Company", "Applied", "Status"]}>
          {rows.map((a) => (
            <tr key={a.id}>
              <td>
                <Link className="link" href={`/student/applications/${a.id}`}>
                  {a.title}
                </Link>
              </td>
              <td>{a.companyName}</td>
              <td>{formatDate(a.createdAt)}</td>
              <td>
                <Status value={a.status} />
              </td>
            </tr>
          ))}
        </Table>
      ) : (
        <Empty title="You have not applied anywhere yet">
          <Link className="link" href="/internships">
            Find an internship
          </Link>
        </Empty>
      )}
    </Page>
  );
}
