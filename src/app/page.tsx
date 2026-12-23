import Link from "next/link";
import { ListingCard, ListingGrid, Logo } from "@/components/listing";
import { Empty, formatDate } from "@/components/ui";
import { getDb, schema } from "@/lib/db";
import { latestListings, openListing, searchListings } from "@/lib/services/internships";
import { count, eq } from "drizzle-orm";

async function platformCounts() {
  const { internships, companies, users } = schema;
  const [[open], [firms], [students]] = await Promise.all([
    getDb()
      .select({ n: count() })
      .from(internships)
      .innerJoin(companies, eq(companies.id, internships.companyId))
      .where(openListing()),
    getDb().select({ n: count() }).from(companies).where(eq(companies.status, "active")),
    getDb().select({ n: count() }).from(users).where(eq(users.role, "student")),
  ]);
  return [
    ["Open internships", open.n],
    ["Companies", firms.n],
    ["Students", students.n],
  ] as const;
}

const STEPS = [
  ["Build your profile", "Add your studies, skills and a PDF resume once, and reuse them for every application."],
  ["Find the right role", "Search by skill, place, work arrangement, pay and deadline."],
  ["Follow every step", "Every status change is recorded on your application and sent to your notifications."],
] as const;

export default async function Home() {
  const [featured, counts, byDeadline] = await Promise.all([
    latestListings(6),
    platformCounts(),
    searchListings({ sort: "deadline" }),
  ]);
  const closingSoon = byDeadline.rows.slice(0, 4);
  return (
    <>
      <section className="border-b border-line bg-white">
        <div className="wrap grid items-center gap-12 py-12 sm:py-16 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <h1 className="max-w-3xl !text-4xl !leading-tight sm:!text-5xl">
              Discover opportunities. Build connections. Launch your career.
            </h1>
            <p className="mt-4 max-w-xl text-lg text-muted">
              InternHub connects university students seeking internships with companies looking for emerging talent.
            </p>
            <form action="/internships" className="mt-8 flex max-w-2xl flex-col gap-2 sm:flex-row" role="search">
              <input className="input" name="q" aria-label="Search internships" placeholder="Title, company or skill" />
              <input className="input sm:max-w-52" name="location" aria-label="Location" placeholder="Location" />
              <button className="btn">Search</button>
            </form>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link className="btn" href="/register?role=student">
                I&rsquo;m a student
              </Link>
              <Link className="btn-quiet" href="/register?role=employer">
                I&rsquo;m hiring interns
              </Link>
            </div>
            <dl className="mt-10 flex flex-wrap gap-x-8 gap-y-2 border-t border-line pt-4">
              {counts.map(([name, value]) => (
                <div key={name} className="flex flex-row-reverse items-baseline gap-1.5">
                  <dt className="muted">{name}</dt>
                  <dd className="text-lg font-semibold tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
          {closingSoon.length > 0 && (
            <div className="rounded-xl border border-line bg-paper p-2">
              <h2 className="px-3 py-2">Closing soonest</h2>
              <ul className="divide-y divide-line rounded-lg bg-white">
                {closingSoon.map((l) => (
                  <li key={l.id}>
                    <Link href={`/internships/${l.id}`} className="flex items-center gap-3 p-3 hover:bg-brand-soft">
                      <Logo id={l.logoId} name={l.companyName} size={40} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{l.title}</span>
                        <span className="muted block truncate">{l.companyName}</span>
                      </span>
                      <span className="shrink-0 text-right text-sm font-medium text-accent">
                        {formatDate(l.deadline)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>
      <section className="wrap py-12">
        <div className="mb-4 flex items-end justify-between gap-3">
          <h2>Recently posted internships</h2>
          <Link className="link text-sm" href="/internships">
            Browse all
          </Link>
        </div>
        {featured.length ? (
          <ListingGrid>
            {featured.map((l) => (
              <ListingCard key={l.id} listing={l} />
            ))}
          </ListingGrid>
        ) : (
          <Empty title="No internships are open yet">Employers can publish the first one today.</Empty>
        )}
      </section>
      <section className="wrap py-6">
        <h2 className="mb-4">How InternHub works</h2>
        <ol className="grid gap-8 md:grid-cols-3">
          {STEPS.map(([title, body], i) => (
            <li key={title} className="border-t border-line pt-4">
              <h3 className="font-semibold">
                <span className="mr-2 text-accent">{i + 1}.</span>
                {title}
              </h3>
              <p className="muted mt-2">{body}</p>
            </li>
          ))}
        </ol>
      </section>
      <section className="wrap grid gap-4 py-6 md:grid-cols-2">
        <div className="card">
          <h2>For students</h2>
          <ul className="muted mt-3 list-disc space-y-1 pl-5">
            <li>Recommendations that show which of your skills matched</li>
            <li>Saved internships with deadline reminders</li>
            <li>A visible status history on every application</li>
            <li>Your resume is seen only by companies you apply to</li>
          </ul>
          <Link className="btn mt-5" href="/register?role=student">
            Create a student account
          </Link>
        </div>
        <div className="card">
          <h2>For employers</h2>
          <ul className="muted mt-3 list-disc space-y-1 pl-5">
            <li>Draft, publish, pause and duplicate listings</li>
            <li>Review resumes, keep private notes, schedule interviews</li>
            <li>Ask your own screening questions</li>
            <li>Funnel analytics built from your real applications</li>
          </ul>
          <Link className="btn mt-5" href="/register?role=employer">
            Create an employer account
          </Link>
        </div>
      </section>
    </>
  );
}
