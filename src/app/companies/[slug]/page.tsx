import { ListingCard, ListingGrid, Logo } from "@/components/listing";
import { Empty, Page } from "@/components/ui";
import { companyOpenListings } from "@/lib/services/internships";
import { getPublicCompany } from "@/lib/services/profiles";
import { orNotFound } from "@/lib/session";

export default async function Company({ params }: { params: Promise<{ slug: string }> }) {
  const company = await orNotFound(getPublicCompany((await params).slug));
  const listings = await companyOpenListings(company.id);
  return (
    <Page title={company.name} intro={[company.industry, company.location].filter(Boolean).join(" · ")}>
      <div className="card mb-8 flex flex-col gap-4 sm:flex-row">
        <Logo id={company.logoId} name={company.name} size={72} />
        <div className="space-y-2 text-sm">
          <p className="whitespace-pre-line leading-6">
            {company.description || "This company has not added a description yet."}
          </p>
          {company.website && (
            <p>
              <a className="link" href={company.website} rel="noopener noreferrer nofollow" target="_blank">
                {company.website}
              </a>
            </p>
          )}
          {company.contactEmail && (
            <p>
              Contact:{" "}
              <a className="link" href={`mailto:${company.contactEmail}`}>
                {company.contactEmail}
              </a>
            </p>
          )}
        </div>
      </div>
      <h2 className="mb-4">Open internships</h2>
      {listings.length ? (
        <ListingGrid>
          {listings.map((l) => (
            <ListingCard key={l.id} listing={l} />
          ))}
        </ListingGrid>
      ) : (
        <Empty title="No open internships right now" />
      )}
    </Page>
  );
}
