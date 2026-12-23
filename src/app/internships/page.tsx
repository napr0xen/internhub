import type { Metadata } from "next";
import Link from "next/link";
import { ListingCard } from "@/components/listing";
import { Empty, Page, Pager } from "@/components/ui";
import { ARRANGEMENTS, CATEGORIES, EMPLOYMENT_TYPES, label } from "@/lib/rules";
import { locations, searchListings, type SearchParams } from "@/lib/services/internships";

export const metadata: Metadata = { title: "Find internships" };

const KEYS = [
  "q",
  "location",
  "category",
  "arrangement",
  "type",
  "maxWeeks",
  "minPay",
  "paid",
  "posted",
  "closing",
  "sort",
  "page",
] as const;

export default async function Internships({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const raw = await searchParams;
  const params: SearchParams = {};
  for (const key of KEYS) if (typeof raw[key] === "string" && raw[key]) params[key] = raw[key] as string;
  const [{ rows, total, page, pages }, places] = await Promise.all([searchListings(params), locations()]);

  const select = (
    name: keyof SearchParams,
    title: string,
    options: readonly (readonly [string, string])[],
    any = "Any",
  ) => (
    <label className="block text-sm font-medium">
      {title}
      <select name={name} defaultValue={params[name] ?? ""} className="input mt-1">
        <option value="">{any}</option>
        {options.map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
  const pairs = (values: readonly string[]) => values.map((v) => [v, label(v)] as const);

  return (
    <Page title="Find internships" intro={`${total} open ${total === 1 ? "internship" : "internships"}`}>
      <div className="grid gap-6 lg:grid-cols-[16rem_1fr]">
        <div>
          {/* Phones: filters start collapsed so results come first. */}
          <input type="checkbox" id="filters" className="peer sr-only" />
          <label htmlFor="filters" className="btn-quiet w-full peer-focus-visible:outline-2 lg:!hidden">
            Show or hide filters
          </label>
          <form
            key={JSON.stringify(params)}
            className="card mt-3 hidden h-fit space-y-3 !p-4 peer-checked:block lg:mt-0 lg:block"
            role="search"
          >
            <label className="block text-sm font-medium">
              Keyword
              <input name="q" defaultValue={params.q} className="input mt-1" placeholder="Title, company or skill" />
            </label>
            <label className="block text-sm font-medium">
              Location
              <input name="location" defaultValue={params.location} className="input mt-1" list="places" />
              <datalist id="places">
                {places.map((p) => (
                  <option key={p} value={p} />
                ))}
              </datalist>
            </label>
            {select("category", "Category", pairs(CATEGORIES))}
            {select("arrangement", "Work arrangement", pairs(ARRANGEMENTS))}
            {select(
              "sort",
              "Sort by",
              [
                ["deadline", "Deadline soonest"],
                ["pay", "Highest pay"],
              ],
              "Newest first",
            )}
            <details open={["type", "maxWeeks", "paid", "minPay", "posted", "closing"].some((k) => k in params)}>
              <summary className="cursor-pointer py-1 text-sm font-medium text-brand">More filters</summary>
              <div className="mt-2 space-y-3">
                {select("type", "Schedule", pairs(EMPLOYMENT_TYPES))}
                {select("maxWeeks", "Duration", [
                  ["8", "Up to 8 weeks"],
                  ["12", "Up to 12 weeks"],
                  ["26", "Up to 6 months"],
                ])}
                {select("paid", "Compensation", [["1", "Paid only"]])}
                <label className="block text-sm font-medium">
                  Minimum monthly pay
                  <input name="minPay" type="number" min={0} defaultValue={params.minPay} className="input mt-1" />
                </label>
                {select(
                  "posted",
                  "Posted",
                  [
                    ["1", "Last 24 hours"],
                    ["7", "Last 7 days"],
                    ["30", "Last 30 days"],
                  ],
                  "Any time",
                )}
                {select("closing", "Deadline", [
                  ["7", "Within 7 days"],
                  ["30", "Within 30 days"],
                ])}
              </div>
            </details>
            <div className="flex gap-2">
              <button className="btn flex-1">Apply filters</button>
              <Link href="/internships" className="btn-quiet">
                Clear
              </Link>
            </div>
          </form>
        </div>
        <section aria-label="Results">
          {rows.length ? (
            <div className="grid gap-4 md:grid-cols-2">
              {rows.map((l) => (
                <ListingCard key={l.id} listing={l} />
              ))}
            </div>
          ) : (
            <Empty title="No internships match these filters">
              <Link className="link" href="/internships">
                Clear all filters
              </Link>
            </Empty>
          )}
          <Pager page={page} pages={pages} params={params} path="/internships" />
        </section>
      </div>
    </Page>
  );
}
