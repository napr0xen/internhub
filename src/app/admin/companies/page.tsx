import type { Metadata } from "next";
import Link from "next/link";
import { CompanyToggle } from "@/components/toggle";
import { Empty, Page, Status, Table } from "@/components/ui";
import { listCompanies } from "@/lib/services/admin";
import { requirePage } from "@/lib/session";

export const metadata: Metadata = { title: "Companies" };

export default async function Companies({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const actor = await requirePage("admin");
  const { q } = await searchParams;
  const rows = await listCompanies(actor, q);
  return (
    <Page title="Companies" intro="Newest 100 shown.">
      <form className="mb-4 flex gap-2" role="search">
        <input
          name="q"
          defaultValue={q}
          className="input max-w-xs"
          placeholder="Company name"
          aria-label="Search companies"
        />
        <button className="btn-quiet">Search</button>
      </form>
      {rows.length ? (
        <Table head={["Company", "Members", "Listings", "Status", "Action"]}>
          {rows.map(({ company: c, members, listings }) => (
            <tr key={c.id}>
              <td>
                <Link className="link" href={`/admin/companies/${c.id}`}>
                  {c.name}
                </Link>
              </td>
              <td>{members}</td>
              <td>{listings}</td>
              <td>
                <Status value={c.status} />
              </td>
              <td>
                <CompanyToggle id={c.id} status={c.status} />
              </td>
            </tr>
          ))}
        </Table>
      ) : (
        <Empty title="No companies match" />
      )}
    </Page>
  );
}
