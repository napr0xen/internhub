import type { Metadata } from "next";
import Link from "next/link";
import { companyAction } from "../actions";
import { ActionForm, Field } from "@/components/form";
import { Logo } from "@/components/listing";
import { Page } from "@/components/ui";
import { getCompany } from "@/lib/services/profiles";
import { requirePage } from "@/lib/session";

export const metadata: Metadata = { title: "Company profile" };

export default async function CompanySettings({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const actor = await requirePage("employer");
  const c = await getCompany(actor.companyId!);
  return (
    <Page
      title="Company profile"
      narrow
      actions={
        <Link className="btn-quiet" href={`/companies/${c.slug}`}>
          View public profile
        </Link>
      }
    >
      {(await searchParams).welcome && (
        <p role="status" className="badge mb-4">
          Welcome to InternHub. Complete your profile, then post an internship.
        </p>
      )}
      <div className="card">
        <div className="mb-4">
          <Logo id={c.logoId} name={c.name} size={72} />
        </div>
        <ActionForm action={companyAction} submit="Save company">
          <Field
            label="Logo (PNG, JPEG or WebP, max 1 MB)"
            name="logo"
            type="file"
            accept="image/png,image/jpeg,image/webp"
          />
          <Field label="Company name" name="name" defaultValue={c.name} required />
          <Field label="Industry" name="industry" defaultValue={c.industry} />
          <Field label="Website" name="website" type="url" defaultValue={c.website} />
          <Field
            label="Public contact email"
            name="contactEmail"
            type="email"
            defaultValue={c.contactEmail}
            hint="Shown on your public profile."
          />
          <Field label="Location" name="location" defaultValue={c.location} />
          <Field label="Description" name="description" rows={6} defaultValue={c.description} />
        </ActionForm>
      </div>
    </Page>
  );
}
