import { and, eq, gt, sql } from "drizzle-orm";
import { assertRole, type Actor } from "../actor.ts";
import { getDb, schema } from "../db/index.ts";
import { AppError } from "../errors.ts";
import { sendMail } from "../mail.ts";
import { hashPassword, hashToken, newToken, verifyPassword } from "../password.ts";
import * as v from "../validation.ts";

const { users, sessions, passwordResets, rateLimits, studentProfiles, companies, companyMembers, internships } = schema;
export const SESSION_DAYS = 7;

export async function rateLimit(key: string, max: number, windowSeconds: number) {
  const reset = sql`now() + make_interval(secs => ${windowSeconds})`;
  const [row] = await getDb()
    .insert(rateLimits)
    .values({ key: hashToken(key), count: 1, resetAt: reset })
    .onConflictDoUpdate({
      target: rateLimits.key,
      set: {
        count: sql`case when ${rateLimits.resetAt} < now() then 1 else ${rateLimits.count} + 1 end`,
        resetAt: sql`case when ${rateLimits.resetAt} < now() then ${reset} else ${rateLimits.resetAt} end`,
      },
    })
    .returning({ count: rateLimits.count });
  if (row.count > max) throw new AppError("Too many attempts. Please wait a few minutes and try again.", 429);
}

async function createSession(userId: string) {
  const token = newToken();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await getDb()
    .insert(sessions)
    .values({ tokenHash: hashToken(token), userId, expiresAt });
  return { token, expiresAt };
}

export const slugify = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60) || "company";

export async function register(input: unknown) {
  const data = v.parse(v.registration, input);
  const passwordHash = await hashPassword(data.password);
  const userId = await getDb().transaction(async (tx) => {
    const [user] = await tx
      .insert(users)
      .values({ email: data.email, name: data.name, role: data.role, passwordHash })
      .onConflictDoNothing({ target: users.email })
      .returning({ id: users.id });
    if (!user) throw new AppError("An account with this email already exists.", 409, { email: "Already registered." });
    if (data.role === "student") {
      const { university, degree, major, graduationYear, location, skills, bio } = data;
      await tx
        .insert(studentProfiles)
        .values({ userId: user.id, university, degree, major, graduationYear, location, skills, bio });
    } else {
      const { industry, website, location, description } = data;
      const [company] = await tx
        .insert(companies)
        .values({
          name: data.companyName,
          slug: `${slugify(data.companyName)}-${newToken().slice(0, 6).toLowerCase()}`,
          industry,
          website,
          location,
          description,
        })
        .returning({ id: companies.id });
      await tx.insert(companyMembers).values({ userId: user.id, companyId: company.id });
    }
    return user.id;
  });
  return { ...(await createSession(userId)), role: data.role };
}

// Verified against when the email is unknown, so response time does not reveal which emails exist.
let decoy: Promise<string> | undefined;

export async function login(emailInput: string, password: string) {
  const email = emailInput.trim().toLowerCase();
  const [user] = await getDb().select().from(users).where(eq(users.email, email));
  const valid = await verifyPassword(password, user?.passwordHash ?? (await (decoy ??= hashPassword(newToken()))));
  if (!user || !valid) throw new AppError("Incorrect email or password.", 401);
  if (user.status !== "active") throw new AppError("This account has been suspended. Contact support.", 403);
  return { ...(await createSession(user.id)), role: user.role };
}

export async function actorFromToken(token: string): Promise<Actor | null> {
  const [row] = await getDb()
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      companyId: companyMembers.companyId,
      companyStatus: companies.status,
    })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .leftJoin(companyMembers, eq(companyMembers.userId, users.id))
    .leftJoin(companies, eq(companies.id, companyMembers.companyId))
    .where(
      and(eq(sessions.tokenHash, hashToken(token)), gt(sessions.expiresAt, new Date()), eq(users.status, "active")),
    );
  return row ?? null;
}

export async function logout(token: string) {
  await getDb()
    .delete(sessions)
    .where(eq(sessions.tokenHash, hashToken(token)));
}

export async function requestPasswordReset(emailInput: string) {
  const email = v.parse(v.email, emailInput);
  const [user] = await getDb().select().from(users).where(eq(users.email, email));
  if (!user || user.status !== "active") return; // same response either way: no account enumeration
  const token = newToken();
  await getDb()
    .insert(passwordResets)
    .values({ tokenHash: hashToken(token), userId: user.id, expiresAt: new Date(Date.now() + 30 * 60_000) });
  const base = process.env.APP_URL ?? "http://localhost:3000";
  await sendMail(
    email,
    "Reset your InternHub password",
    `Use this link within 30 minutes to choose a new password:\n${base}/reset-password?token=${token}`,
  );
}

export async function resetPassword(token: string, password: string) {
  const passwordHash = await hashPassword(v.parse(v.password, password));
  await getDb().transaction(async (tx) => {
    const [reset] = await tx
      .delete(passwordResets)
      .where(and(eq(passwordResets.tokenHash, hashToken(token)), gt(passwordResets.expiresAt, new Date())))
      .returning();
    if (!reset) throw new AppError("This reset link is invalid or has expired.", 400);
    await tx.update(users).set({ passwordHash }).where(eq(users.id, reset.userId));
    await tx.delete(passwordResets).where(eq(passwordResets.userId, reset.userId));
    await tx.delete(sessions).where(eq(sessions.userId, reset.userId));
  });
}

async function checkPassword(userId: string, password: string) {
  const [user] = await getDb().select({ hash: users.passwordHash }).from(users).where(eq(users.id, userId));
  if (!user || !(await verifyPassword(password, user.hash)))
    throw new AppError("Your current password is incorrect.", 403, { currentPassword: "Incorrect password." });
}

/** Changing the password signs out every session, then returns a fresh one. */
export async function changePassword(actor: Actor, current: string, next: string) {
  assertRole(actor, "student", "employer", "admin");
  await checkPassword(actor.id, current);
  const passwordHash = await hashPassword(v.parse(v.password, next));
  await getDb().update(users).set({ passwordHash }).where(eq(users.id, actor.id));
  await getDb().delete(sessions).where(eq(sessions.userId, actor.id));
  await getDb().delete(passwordResets).where(eq(passwordResets.userId, actor.id));
  return createSession(actor.id);
}

export async function deleteAccount(actor: Actor, password: string) {
  assertRole(actor, "student", "employer");
  await checkPassword(actor.id, password);
  await getDb().transaction(async (tx) => {
    await tx.delete(users).where(eq(users.id, actor.id));
    if (!actor.companyId) return;
    const others = await tx.select().from(companyMembers).where(eq(companyMembers.companyId, actor.companyId));
    if (others.length) return;
    await tx.update(companies).set({ status: "disabled" }).where(eq(companies.id, actor.companyId));
    await tx.update(internships).set({ status: "closed" }).where(eq(internships.companyId, actor.companyId));
  });
}

export async function createAdmin(input: { name: string; email: string; password: string }) {
  const passwordHash = await hashPassword(v.parse(v.password, input.password));
  const [user] = await getDb()
    .insert(users)
    .values({ name: input.name, email: v.parse(v.email, input.email), role: "admin", passwordHash })
    .onConflictDoNothing({ target: users.email })
    .returning({ id: users.id });
  if (!user) throw new AppError("That email already belongs to an account; admin accounts are never converted.", 409);
  return user.id;
}
