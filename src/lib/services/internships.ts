import { and, asc, count, desc, eq, gte, ilike, isNull, lte, or, sql, type SQL } from "drizzle-orm";
import { assertRole, employerCompany, type Actor } from "../actor.ts";
import { getDb, schema } from "../db/index.ts";
import { AppError, notFound } from "../errors.ts";
import {
  ARRANGEMENTS,
  CATEGORIES,
  EMPLOYMENT_TYPES,
  isOpen,
  LISTING_TRANSITIONS,
  type ListingStatus,
} from "../rules.ts";
import * as v from "../validation.ts";
import { notifyAdmins } from "./notifications.ts";

const { internships, companies, savedInternships, applications, studentProfiles, reports } = schema;
export const PAGE_SIZE = 12;

/** The single definition of "visible to the public". rules.isOpen mirrors it for one loaded row. */
export const openListing = () =>
  and(
    eq(internships.status, "published"),
    eq(internships.removed, false),
    eq(companies.status, "active"),
    or(isNull(internships.deadline), gte(internships.deadline, sql`current_date`)),
  )!;

const card = {
  id: internships.id,
  title: internships.title,
  category: internships.category,
  location: internships.location,
  arrangement: internships.arrangement,
  employmentType: internships.employmentType,
  durationWeeks: internships.durationWeeks,
  monthlyPay: internships.monthlyPay,
  currency: internships.currency,
  deadline: internships.deadline,
  publishedAt: internships.publishedAt,
  skills: internships.skills,
  status: internships.status,
  removed: internships.removed,
  companyName: companies.name,
  companySlug: companies.slug,
  companyStatus: companies.status,
  logoId: companies.logoId,
};

const listings = () =>
  getDb().select(card).from(internships).innerJoin(companies, eq(companies.id, internships.companyId));
export type ListingCard = Awaited<ReturnType<typeof listings>>[number];

const like = (value: string) => `%${value.replace(/[\\%_]/g, "\\$&")}%`;
const oneOf = <T extends string>(allowed: readonly T[], value: string | undefined) => allowed.find((a) => a === value);
const positive = (value: string | undefined, max = 100_000_000) => {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 && n <= max ? n : undefined;
};

export type SearchParams = Partial<
  Record<
    | "q"
    | "location"
    | "category"
    | "arrangement"
    | "type"
    | "maxWeeks"
    | "minPay"
    | "paid"
    | "posted"
    | "closing"
    | "sort"
    | "page",
    string
  >
>;

export async function searchListings(params: SearchParams) {
  const where: (SQL | undefined)[] = [openListing()];
  const q = params.q?.trim().slice(0, 100);
  if (q) {
    // shortcut: computed per row; add a stored tsvector column with a GIN index past a few thousand listings.
    const document = sql`to_tsvector('english', ${internships.title} || ' ' || ${internships.description} || ' ' || array_to_string(${internships.skills}, ' ') || ' ' || ${internships.location})`;
    where.push(
      or(
        sql`${document} @@ websearch_to_tsquery('english', ${q})`,
        ilike(internships.title, like(q)),
        ilike(companies.name, like(q)),
      ),
    );
  }
  const location = params.location?.trim().slice(0, 100);
  if (location) where.push(ilike(internships.location, like(location)));
  const category = oneOf(CATEGORIES, params.category);
  if (category) where.push(eq(internships.category, category));
  const arrangement = oneOf(ARRANGEMENTS, params.arrangement);
  if (arrangement) where.push(eq(internships.arrangement, arrangement));
  const type = oneOf(EMPLOYMENT_TYPES, params.type);
  if (type) where.push(eq(internships.employmentType, type));
  const maxWeeks = positive(params.maxWeeks);
  if (maxWeeks) where.push(lte(internships.durationWeeks, maxWeeks));
  const minPay = positive(params.minPay);
  if (minPay) where.push(gte(internships.monthlyPay, minPay));
  if (params.paid === "1") where.push(sql`${internships.monthlyPay} > 0`);
  const posted = positive(params.posted, 3650);
  if (posted) where.push(gte(internships.publishedAt, new Date(Date.now() - posted * 86_400_000)));
  const closing = positive(params.closing, 3650);
  if (closing) where.push(sql`${internships.deadline} <= current_date + ${closing}::int`);

  const order =
    params.sort === "deadline"
      ? asc(internships.deadline)
      : params.sort === "pay"
        ? sql`${internships.monthlyPay} desc nulls last`
        : desc(internships.publishedAt);
  const condition = and(...where);
  const [{ total }] = await getDb()
    .select({ total: count() })
    .from(internships)
    .innerJoin(companies, eq(companies.id, internships.companyId))
    .where(condition);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(positive(params.page) ?? 1, pages);
  const rows = await listings()
    .where(condition)
    .orderBy(order, desc(internships.createdAt))
    .limit(PAGE_SIZE)
    .offset((page - 1) * PAGE_SIZE);
  return { rows, total, page, pages };
}

export const latestListings = (limit: number) =>
  listings().where(openListing()).orderBy(desc(internships.publishedAt)).limit(limit);

export const companyOpenListings = (companyId: string) =>
  listings()
    .where(and(openListing(), eq(internships.companyId, companyId)))
    .orderBy(desc(internships.publishedAt));

export const locations = async () =>
  (
    await getDb()
      .selectDistinct({ location: internships.location })
      .from(internships)
      .innerJoin(companies, eq(companies.id, internships.companyId))
      .where(openListing())
      .orderBy(asc(internships.location))
      .limit(100)
  ).map((r) => r.location);

/** Explainable recommendations: open listings sharing at least one skill with the student, most shared first. */
export async function recommendedListings(actor: Actor, limit = 4) {
  assertRole(actor, "student");
  const [profile] = await getDb().select().from(studentProfiles).where(eq(studentProfiles.userId, actor.id));
  if (!profile?.skills.length) return [];
  const mine = new Map(profile.skills.map((s) => [s.toLowerCase(), s]));
  const lowered = sql`lower(array_to_string(${internships.skills}, ','))`;
  const rows = await listings()
    .where(
      and(
        openListing(),
        or(...[...mine.keys()].map((s) => sql`${s} = any(string_to_array(${lowered}, ','))`)),
        sql`not exists (select 1 from ${applications} where ${applications.internshipId} = ${internships.id} and ${applications.studentId} = ${actor.id})`,
      ),
    )
    .orderBy(desc(internships.publishedAt))
    .limit(100);
  return rows
    .map((r) => ({ ...r, matched: r.skills.filter((s) => mine.has(s.toLowerCase())) }))
    .sort((a, b) => b.matched.length - a.matched.length)
    .slice(0, limit);
}

/**
 * A listing page. Closed or unpublished listings are visible only to the owning company, administrators,
 * and students who saved or applied to them while they were open.
 */
export async function getListing(actor: Actor | null, id: string) {
  const [row] = await getDb()
    .select({ listing: internships, company: companies })
    .from(internships)
    .innerJoin(companies, eq(companies.id, internships.companyId))
    .where(eq(internships.id, id));
  if (!row) throw notFound();
  const open = isOpen(row.listing, row.company.status);
  const owner = actor?.role === "employer" && actor.companyId === row.company.id;
  let saved = false;
  let applicationId: string | null = null;
  if (actor?.role === "student") {
    const [s] = await getDb()
      .select()
      .from(savedInternships)
      .where(and(eq(savedInternships.userId, actor.id), eq(savedInternships.internshipId, id)));
    const [a] = await getDb()
      .select({ id: applications.id })
      .from(applications)
      .where(and(eq(applications.studentId, actor.id), eq(applications.internshipId, id)));
    saved = !!s;
    applicationId = a?.id ?? null;
  }
  if (!open && !owner && actor?.role !== "admin" && !saved && !applicationId) throw notFound();
  return { ...row, open, owner, saved, applicationId };
}

export async function countView(actor: Actor | null, id: string) {
  if (actor?.role === "employer" || actor?.role === "admin") return;
  await getDb()
    .update(internships)
    .set({ views: sql`${internships.views} + 1` })
    .where(eq(internships.id, id));
}

export async function setSaved(actor: Actor, internshipId: string, saved: boolean) {
  assertRole(actor, "student");
  if (!saved) {
    await getDb()
      .delete(savedInternships)
      .where(and(eq(savedInternships.userId, actor.id), eq(savedInternships.internshipId, internshipId)));
    return;
  }
  const [open] = await listings().where(and(openListing(), eq(internships.id, internshipId)));
  if (!open) throw new AppError("This internship is no longer open.", 409);
  await getDb().insert(savedInternships).values({ userId: actor.id, internshipId }).onConflictDoNothing();
}

export async function savedListings(actor: Actor) {
  assertRole(actor, "student");
  return listings()
    .innerJoin(savedInternships, eq(savedInternships.internshipId, internships.id))
    .where(eq(savedInternships.userId, actor.id))
    .orderBy(desc(savedInternships.createdAt));
}

/** Loads a listing only if it belongs to the actor's company; anything else is "not found". */
export async function ownedListing(actor: Actor, id: string) {
  const companyId = employerCompany(actor);
  const [row] = await getDb()
    .select()
    .from(internships)
    .where(and(eq(internships.id, id), eq(internships.companyId, companyId)));
  if (!row) throw notFound();
  return row;
}

export async function createListing(actor: Actor, input: unknown) {
  const companyId = employerCompany(actor);
  const data = v.parse(v.internship, input);
  const [row] = await getDb()
    .insert(internships)
    .values({ ...data, companyId })
    .returning({ id: internships.id });
  return row.id;
}

export async function updateListing(actor: Actor, id: string, input: unknown) {
  const existing = await ownedListing(actor, id);
  if (existing.status === "archived")
    throw new AppError("Archived listings cannot be edited. Duplicate it instead.", 409);
  const data = v.parse(v.internship, input);
  if (existing.status === "published") v.assertPublishable(data);
  await getDb()
    .update(internships)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(internships.id, id));
}

export async function setListingStatus(actor: Actor, id: string, status: ListingStatus) {
  const existing = await ownedListing(actor, id);
  if (!LISTING_TRANSITIONS[existing.status].includes(status))
    throw new AppError(`A ${existing.status} listing cannot be changed to ${status}.`, 409);
  if (status === "published") {
    if (existing.removed) throw new AppError("This listing was removed by moderators and cannot be published.", 403);
    v.assertPublishable(existing);
  }
  const now = new Date();
  await getDb()
    .update(internships)
    .set({
      status,
      updatedAt: now,
      publishedAt: status === "published" ? (existing.publishedAt ?? now) : existing.publishedAt,
    })
    .where(and(eq(internships.id, id), eq(internships.status, existing.status)));
}

export async function duplicateListing(actor: Actor, id: string) {
  const source = await ownedListing(actor, id);
  if (source.removed) throw new AppError("This listing was removed by moderators and cannot be copied.", 403);
  const [row] = await getDb()
    .insert(internships)
    .values({
      ...source,
      id: undefined,
      title: `${source.title} (copy)`.slice(0, 140),
      status: "draft",
      removed: false,
      views: 0,
      publishedAt: null,
      createdAt: undefined,
      updatedAt: undefined,
    })
    .returning({ id: internships.id });
  return row.id;
}

export async function companyListings(actor: Actor) {
  const companyId = employerCompany(actor);
  return getDb()
    .select({
      listing: internships,
      applications:
        sql<number>`(select count(*) from ${applications} where ${applications.internshipId} = ${internships.id})`.mapWith(
          Number,
        ),
    })
    .from(internships)
    .where(eq(internships.companyId, companyId))
    .orderBy(desc(internships.updatedAt));
}

export async function reportListing(actor: Actor, id: string, reason: string) {
  assertRole(actor, "student", "employer");
  const text = reason.trim();
  if (text.length < 10 || text.length > 1000)
    throw new AppError("Describe the problem in 10 to 1000 characters.", 422, { reason: "10 to 1000 characters." });
  const { listing } = await getListing(actor, id);
  const [created] = await getDb()
    .insert(reports)
    .values({ internshipId: id, reporterId: actor.id, reason: text })
    .onConflictDoNothing()
    .returning({ id: reports.id });
  if (!created) throw new AppError("You have already reported this listing.", 409);
  await notifyAdmins(getDb(), { title: "New listing report", body: listing.title, link: "/admin/reports" });
}
