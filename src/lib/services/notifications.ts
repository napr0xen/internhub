import { and, count, desc, eq, inArray, isNull } from "drizzle-orm";
import { assertRole, type Actor } from "../actor.ts";
import { getDb, schema } from "../db/index.ts";

const { notifications, companyMembers, users } = schema;
type Db = Pick<ReturnType<typeof getDb>, "insert" | "select">;
type Message = { title: string; body?: string; link: string };

export async function notify(db: Db, userIds: string[], message: Message) {
  if (userIds.length) await db.insert(notifications).values(userIds.map((userId) => ({ userId, ...message })));
}

export async function notifyCompany(db: Db, companyId: string, message: Message) {
  const rows = await db
    .select({ id: companyMembers.userId })
    .from(companyMembers)
    .where(eq(companyMembers.companyId, companyId));
  await notify(
    db,
    rows.map((r) => r.id),
    message,
  );
}

export async function notifyAdmins(db: Db, message: Message) {
  const rows = await db.select({ id: users.id }).from(users).where(eq(users.role, "admin"));
  await notify(
    db,
    rows.map((r) => r.id),
    message,
  );
}

export async function listNotifications(actor: Actor) {
  assertRole(actor, "student", "employer", "admin");
  return getDb()
    .select()
    .from(notifications)
    .where(eq(notifications.userId, actor.id))
    .orderBy(desc(notifications.createdAt))
    .limit(50);
}

export async function unreadCount(actor: Actor) {
  const [row] = await getDb()
    .select({ n: count() })
    .from(notifications)
    .where(and(eq(notifications.userId, actor.id), isNull(notifications.readAt)));
  return row.n;
}

/** Marks the actor's own notifications read; ids belonging to others are ignored. Returns the rows changed. */
export async function markRead(actor: Actor, ids?: string[]) {
  assertRole(actor, "student", "employer", "admin");
  return getDb()
    .update(notifications)
    .set({ readAt: new Date() })
    .where(
      and(
        eq(notifications.userId, actor.id),
        isNull(notifications.readAt),
        ids ? inArray(notifications.id, ids) : undefined,
      ),
    )
    .returning({ id: notifications.id, link: notifications.link });
}
