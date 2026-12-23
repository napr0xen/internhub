import type { Metadata } from "next";
import { createListingAction } from "../../actions";
import { ActionForm } from "@/components/form";
import { ListingFields } from "@/components/listing-fields";
import { Page } from "@/components/ui";

export const metadata: Metadata = { title: "New listing" };

export default function NewListing() {
  return (
    <Page title="New internship" intro="Saved as a draft. You can review it before publishing." narrow>
      <div className="card">
        <ActionForm action={createListingAction} submit="Save draft">
          <ListingFields />
        </ActionForm>
      </div>
    </Page>
  );
}
