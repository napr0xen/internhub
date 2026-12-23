import type { Metadata } from "next";
import Link from "next/link";
import { ListingToggle } from "@/components/toggle";
import { Empty, Page, Status, Table } from "@/components/ui";
import { listListings } from "@/lib/services/admin";
import { requirePage } from "@/lib/session";

export const metadata: Metadata = { title: "Listings" };

export default async function Moderation({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const actor = await requirePage("admin");
  const { q } = await searchParams;
  const rows = await listListings(actor, q);
  return (
    <Page
      title="Listing moderation"
      intro="Published and past listings, newest 100. Drafts are private to their company."
    >
      <form className="mb-4 flex gap-2" role="search">
        <input
          name="q"
          defaultValue={q}
          className="input max-w-xs"
          placeholder="Title or company"
          aria-label="Search listings"
        />
        <button className="btn-quiet">Search</button>
      </form>
      {rows.length ? (
        <Table head={["Title", "Company", "Status", "Action"]}>
          {rows.map(({ listing: l, company }) => (
            <tr key={l.id}>
              <td>
                <Link className="link" href={`/internships/${l.id}`}>
                  {l.title}
                </Link>
              </td>
              <td>
                <Link className="link" href={`/admin/companies/${l.companyId}`}>
                  {company}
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
      ) : (
        <Empty title="No listings match" />
      )}
    </Page>
  );
}
