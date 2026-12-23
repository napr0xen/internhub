import type { Metadata } from "next";
import Link from "next/link";
import { saveAction } from "@/app/actions";
import { ActionForm } from "@/components/form";
import { ListingCard, ListingGrid } from "@/components/listing";
import { Empty, Page } from "@/components/ui";
import { savedListings } from "@/lib/services/internships";
import { requirePage } from "@/lib/session";

export const metadata: Metadata = { title: "Saved internships" };

export default async function Saved() {
  const rows = await savedListings(await requirePage("student"));
  return (
    <Page title="Saved internships">
      {rows.length ? (
        <ListingGrid>
          {rows.map((l) => (
            <div key={l.id} className="flex flex-col gap-2">
              <ListingCard listing={l} />
              <ActionForm
                action={saveAction.bind(null, l.id, false)}
                submit="Remove"
                submitClass="btn-quiet"
                className=""
              />
            </div>
          ))}
        </ListingGrid>
      ) : (
        <Empty title="Nothing saved yet">
          <Link className="link" href="/internships">
            Browse internships
          </Link>
        </Empty>
      )}
    </Page>
  );
}
