import Link from "next/link";
import { CompanyToggle, ListingToggle } from "@/components/toggle";
import { Page, Status, Table } from "@/components/ui";
import { companyDetail } from "@/lib/services/admin";
import { orNotFound, requirePage, uuidParam } from "@/lib/session";

export default async function CompanyDetail({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requirePage("admin");
  const { company, members, listings } = await orNotFound(companyDetail(actor, uuidParam((await params).id)));
  return (
    <Page
      title={company.name}
      intro={[company.industry, company.location, company.website].filter(Boolean).join(" · ")}
      actions={<CompanyToggle id={company.id} status={company.status} />}
    >
      <p className="mb-4">
        <Status value={company.status} />
      </p>
      <p className="card mb-6 whitespace-pre-line text-sm">{company.description || "No description."}</p>
      <h2 className="mb-3">Accounts</h2>
      <Table head={["Name", "Email", "Status"]}>
        {members.map((m) => (
          <tr key={m.id}>
            <td>
              <Link className="link" href={`/admin/users/${m.id}`}>
                {m.name}
              </Link>
            </td>
            <td>{m.email}</td>
            <td>
              <Status value={m.status} />
            </td>
          </tr>
        ))}
      </Table>
      <h2 className="mb-3 mt-6">Listings</h2>
      <Table head={["Title", "Status", "Moderation"]}>
        {listings.map((l) => (
          <tr key={l.id}>
            <td>
              <Link className="link" href={`/internships/${l.id}`}>
                {l.title}
              </Link>
            </td>
            <td>
              <Status value={l.removed ? "removed" : l.status} />
            </td>
            <td>
              <ListingToggle id={l.id} removed={l.removed} />
            </td>
          </tr>
        ))}
      </Table>
    </Page>
  );
}
