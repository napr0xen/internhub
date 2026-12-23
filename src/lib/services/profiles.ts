import { and, eq, exists, ne } from "drizzle-orm";
import { assertRole, employerCompany, type Actor } from "../actor.ts";
import { getDb, schema } from "../db/index.ts";
import { AppError, notFound } from "../errors.ts";
import { allowedMime, FILE_LIMITS, safeFilename, sniffMime, type DocumentKind } from "../rules.ts";
import * as v from "../validation.ts";

const { users, documents, studentProfiles, companies, applications, internships } = schema;
type Tx = Pick<ReturnType<typeof getDb>, "insert" | "select" | "update" | "delete">;
export type Upload = { name: string; size: number; arrayBuffer(): Promise<ArrayBuffer> };

export async function storeDocument(db: Tx, ownerId: string, kind: DocumentKind, file: Upload) {
  const field = kind === "resume" ? "resume" : kind;
  const fail = (message: string) => new AppError(message, 422, { [field]: message });
  if (!file.size) throw fail("Choose a file.");
  const limit = FILE_LIMITS[kind];
  if (file.size > limit) throw fail(`The file must be ${limit / 1024 / 1024} MB or smaller.`);
  const data = Buffer.from(await file.arrayBuffer());
  const mime = sniffMime(data);
  if (!allowedMime(kind, mime))
    throw fail(kind === "resume" ? "Upload a PDF file." : "Upload a PNG, JPEG or WebP image.");
  const [doc] = await db
    .insert(documents)
    .values({ ownerId, kind, filename: safeFilename(file.name), mime: mime!, size: data.length, data })
    .returning({ id: documents.id });
  return doc.id;
}

/** Delete a replaced file unless a submitted application still points at it. */
export async function discard(db: Tx, documentId: string | null) {
  if (!documentId) return;
  const used = await db.select({ id: applications.id }).from(applications).where(eq(applications.resumeId, documentId));
  if (!used.length) await db.delete(documents).where(eq(documents.id, documentId));
}

export async function getStudentProfile(userId: string) {
  const [row] = await getDb()
    .select({ profile: studentProfiles, name: users.name, email: users.email, resumeName: documents.filename })
    .from(studentProfiles)
    .innerJoin(users, eq(users.id, studentProfiles.userId))
    .leftJoin(documents, eq(documents.id, studentProfiles.resumeId))
    .where(eq(studentProfiles.userId, userId));
  if (!row) throw notFound();
  return { ...row.profile, name: row.name, email: row.email, resumeName: row.resumeName };
}

export async function updateStudentProfile(actor: Actor, input: unknown) {
  assertRole(actor, "student");
  const { name, ...profile } = v.parse(v.studentProfile, input);
  await getDb().transaction(async (tx) => {
    await tx.update(users).set({ name }).where(eq(users.id, actor.id));
    await tx.update(studentProfiles).set(profile).where(eq(studentProfiles.userId, actor.id));
  });
}

export async function setStudentFile(actor: Actor, kind: "resume" | "photo", file: Upload | null) {
  assertRole(actor, "student");
  const column = kind === "resume" ? "resumeId" : "photoId";
  await getDb().transaction(async (tx) => {
    const [profile] = await tx.select().from(studentProfiles).where(eq(studentProfiles.userId, actor.id)).for("update");
    const next = file ? await storeDocument(tx, actor.id, kind, file) : null;
    await tx
      .update(studentProfiles)
      .set({ [column]: next })
      .where(eq(studentProfiles.userId, actor.id));
    await discard(tx, profile[column]);
  });
}

export async function getCompany(companyId: string) {
  const [company] = await getDb().select().from(companies).where(eq(companies.id, companyId));
  if (!company) throw notFound();
  return company;
}

export async function getPublicCompany(slug: string) {
  const [company] = await getDb()
    .select()
    .from(companies)
    .where(and(eq(companies.slug, slug), eq(companies.status, "active")));
  if (!company) throw notFound();
  return company;
}

export async function updateCompany(actor: Actor, input: unknown, logo?: Upload | null) {
  const companyId = employerCompany(actor);
  const data = v.parse(v.companyProfile, input);
  await getDb().transaction(async (tx) => {
    const [before] = await tx.select().from(companies).where(eq(companies.id, companyId)).for("update");
    const logoId = logo?.size ? await storeDocument(tx, actor.id, "logo", logo) : before.logoId;
    await tx
      .update(companies)
      .set({ ...data, logoId })
      .where(eq(companies.id, companyId));
    if (logoId !== before.logoId) await discard(tx, before.logoId);
  });
}

/**
 * Who may read a file: company logos are public; resumes and photos are readable by their owner and by members of a
 * company holding a non-withdrawn application from that owner (for resumes, only the one attached to it).
 * Everyone else gets "not found", so ids cannot be probed. Administrators have no access to student files.
 */
export async function readDocument(actor: Actor | null, documentId: string) {
  const db = getDb();
  const [doc] = await db.select().from(documents).where(eq(documents.id, documentId));
  if (!doc) throw notFound();
  if (doc.kind === "logo" || actor?.id === doc.ownerId) return doc;
  if (actor?.role === "employer" && actor.companyId && actor.companyStatus === "active") {
    const [match] = await db
      .select({ id: applications.id })
      .from(applications)
      .innerJoin(internships, eq(internships.id, applications.internshipId))
      .where(
        and(
          eq(internships.companyId, actor.companyId),
          eq(applications.studentId, doc.ownerId),
          ne(applications.status, "withdrawn"),
          doc.kind === "resume"
            ? eq(applications.resumeId, doc.id)
            : exists(db.select().from(studentProfiles).where(eq(studentProfiles.photoId, doc.id))),
        ),
      )
      .limit(1);
    if (match) return doc;
  }
  throw notFound();
}
