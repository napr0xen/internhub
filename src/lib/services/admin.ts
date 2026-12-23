import { and, count, desc, eq, ilike, ne, or, sql } from "drizzle-orm";
import { assertRole, type Actor } from "../actor.ts";
import { getDb, schema } from "../db/index.ts";
import { AppError, notFound } from "../errors.ts";
import { openListing } from "./internships.ts";

const { users, sessions, companies, companyMembers, internships, applications, reports, auditLogs, studentProfiles } =
  schema;
export const ADMIN_PAGE_SIZE = 20;

const like = (value: string) => `%${value.replace(/[\\%_]/g, "\\$&")}%`;
const pageOf = (value?: string) => Math.max(1, Math.min(10_000, Math.floor(Number(value)) || 1));

export async function overview(actor: Actor) {
  assertRole(actor, "admin");
  const db = getDb();
  const total = async (query: Promise<{ n: number }[]>) => (await query)[0].n;
  const n = { n: count() };
  return {
    students: await total(db.select(n).from(users).where(eq(users.role, "student"))),
    employers: await total(db.select(n).from(users).where(eq(users.role, "employer"))),
    companies: await total(db.select(n).from(companies)),
    internships: await total(db.select(n).from(internships)),
    activeInternships: await total(
      db.select(n).from(internships).innerJoin(companies, eq(companies.id, internships.companyId)).where(openListing()),
    ),
    applications: await total(db.select(n).from(applications)),
    openReports: await total(db.select(n).from(reports).where(eq(reports.resolved, false))),
  };
}

export async function trends(actor: Actor) {
  assertRole(actor, "admin");
  const rows = await getDb().execute<{
    month: string;
    students: number;
    employers: number;
    listings: number;
    applications: number;
  }>(sql`
    select to_char(m, 'YYYY-MM') as month,
      (select count(*)::int from users where role = 'student' and date_trunc('month', created_at) = m) as students,
      (select count(*)::int from users where role = 'employer' and date_trunc('month', created_at) = m) as employers,
      (select count(*)::int from internships where date_trunc('month', created_at) = m) as listings,
      (select count(*)::int from applications where date_trunc('month', created_at) = m) as applications
    from generate_series(date_trunc('month', now()) - interval '5 months', date_trunc('month', now()), interval '1 month') as m
    order by m`);
  const status = await getDb()
    .select({ status: applications.status, n: count() })
    .from(applications)
    .groupBy(applications.status);
  return { months: [...rows], status };
}

export async function recentActivity(actor: Actor) {
  assertRole(actor, "admin");
  const rows = await getDb().execute<{ kind: string; label: string; at: string }>(sql`
    (select 'Account created' as kind, name || ' (' || role || ')' as label, created_at as at from users order by created_at desc limit 10)
    union all (select 'Listing created', title, created_at from internships order by created_at desc limit 10)
    union all (select 'Application submitted', i.title, a.created_at from applications a join internships i on i.id = a.internship_id order by a.created_at desc limit 10)
    order by at desc limit 12`);
  return [...rows];
}

export async function auditTrail(actor: Actor) {
  assertRole(actor, "admin");
  return getDb()
    .select({ entry: auditLogs, actor: users.name })
    .from(auditLogs)
    .leftJoin(users, eq(users.id, auditLogs.actorId))
    .orderBy(desc(auditLogs.createdAt))
    .limit(100);
}

export async function listUsers(actor: Actor, params: { q?: string; role?: string; page?: string }) {
  assertRole(actor, "admin");
  const q = params.q?.trim().slice(0, 100);
  const role = (["student", "employer", "admin"] as const).find((r) => r === params.role);
  const where = and(
    q ? or(ilike(users.name, like(q)), ilike(users.email, like(q))) : undefined,
    role ? eq(users.role, role) : undefined,
  );
  const [{ total }] = await getDb().select({ total: count() }).from(users).where(where);
  const page = pageOf(params.page);
  const rows = await getDb()
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      status: users.status,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(where)
    .orderBy(desc(users.createdAt))
    .limit(ADMIN_PAGE_SIZE)
    .offset((page - 1) * ADMIN_PAGE_SIZE);
  return { rows, total, page, pages: Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE)) };
}

export async function userDetail(actor: Actor, id: string) {
  assertRole(actor, "admin");
  const db = getDb();
  const [user] = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      status: users.status,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(eq(users.id, id));
  if (!user) throw notFound();
  const [profile] = await db.select().from(studentProfiles).where(eq(studentProfiles.userId, id));
  const [company] = await db
    .select({ name: companies.name, id: companies.id })
    .from(companyMembers)
    .innerJoin(companies, eq(companies.id, companyMembers.companyId))
    .where(eq(companyMembers.userId, id));
  const [{ n }] = await db.select({ n: count() }).from(applications).where(eq(applications.studentId, id));
  return { user, profile: profile ?? null, company: company ?? null, applications: n };
}

type Tx = Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0];
const audit = (tx: Tx, actor: Actor, action: string, targetType: string, targetId: string, detail: string) =>
  tx.insert(auditLogs).values({ actorId: actor.id, action, targetType, targetId, detail });

export async function setUserStatus(actor: Actor, id: string, status: "active" | "suspended") {
  assertRole(actor, "admin");
  await getDb().transaction(async (tx) => {
    const [user] = await tx
      .update(users)
      .set({ status })
      .where(and(eq(users.id, id), ne(users.role, "admin")))
      .returning({ email: users.email });
    if (!user) throw new AppError("Administrator accounts cannot be changed here.", 403);
    if (status === "suspended") await tx.delete(sessions).where(eq(sessions.userId, id));
    await audit(tx, actor, status === "suspended" ? "user.suspend" : "user.reactivate", "user", id, user.email);
  });
}

export async function listCompanies(actor: Actor, q?: string) {
  assertRole(actor, "admin");
  return getDb()
    .select({
      company: companies,
      members:
        sql<number>`(select count(*) from ${companyMembers} where ${companyMembers.companyId} = ${companies.id})`.mapWith(
          Number,
        ),
      listings:
        sql<number>`(select count(*) from ${internships} where ${internships.companyId} = ${companies.id})`.mapWith(
          Number,
        ),
    })
    .from(companies)
    .where(q?.trim() ? ilike(companies.name, like(q.trim().slice(0, 100))) : undefined)
    .orderBy(desc(companies.createdAt))
    .limit(100);
}

export async function companyDetail(actor: Actor, id: string) {
  assertRole(actor, "admin");
  const db = getDb();
  const [company] = await db.select().from(companies).where(eq(companies.id, id));
  if (!company) throw notFound();
  const members = await db
    .select({ id: users.id, name: users.name, email: users.email, status: users.status })
    .from(companyMembers)
    .innerJoin(users, eq(users.id, companyMembers.userId))
    .where(eq(companyMembers.companyId, id));
  const listings = await db
    .select()
    .from(internships)
    .where(eq(internships.companyId, id))
    .orderBy(desc(internships.createdAt));
  return { company, members, listings };
}

export async function setCompanyStatus(actor: Actor, id: string, status: "active" | "disabled") {
  assertRole(actor, "admin");
  await getDb().transaction(async (tx) => {
    const [company] = await tx
      .update(companies)
      .set({ status })
      .where(eq(companies.id, id))
      .returning({ name: companies.name });
    if (!company) throw notFound();
    await audit(
      tx,
      actor,
      status === "disabled" ? "company.disable" : "company.reactivate",
      "company",
      id,
      company.name,
    );
  });
}

export async function listListings(actor: Actor, q?: string) {
  assertRole(actor, "admin");
  return getDb()
    .select({ listing: internships, company: companies.name })
    .from(internships)
    .innerJoin(companies, eq(companies.id, internships.companyId))
    .where(
      and(
        ne(internships.status, "draft"),
        q?.trim()
          ? or(
              ilike(internships.title, like(q.trim().slice(0, 100))),
              ilike(companies.name, like(q.trim().slice(0, 100))),
            )
          : undefined,
      ),
    )
    .orderBy(desc(internships.createdAt))
    .limit(100);
}

export async function setListingRemoved(actor: Actor, id: string, removed: boolean) {
  assertRole(actor, "admin");
  await getDb().transaction(async (tx) => {
    const [listing] = await tx
      .update(internships)
      .set({ removed })
      .where(eq(internships.id, id))
      .returning({ title: internships.title });
    if (!listing) throw notFound();
    await audit(tx, actor, removed ? "listing.remove" : "listing.restore", "internship", id, listing.title);
  });
}

export async function listReports(actor: Actor) {
  assertRole(actor, "admin");
  return getDb()
    .select({ report: reports, title: internships.title, removed: internships.removed, reporter: users.name })
    .from(reports)
    .innerJoin(internships, eq(internships.id, reports.internshipId))
    .innerJoin(users, eq(users.id, reports.reporterId))
    .orderBy(reports.resolved, desc(reports.createdAt))
    .limit(100);
}

export async function resolveReport(actor: Actor, id: string) {
  assertRole(actor, "admin");
  await getDb().transaction(async (tx) => {
    const [report] = await tx
      .update(reports)
      .set({ resolved: true })
      .where(eq(reports.id, id))
      .returning({ reason: reports.reason });
    if (!report) throw notFound();
    await audit(tx, actor, "report.resolve", "report", id, report.reason.slice(0, 200));
  });
}
