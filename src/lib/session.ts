import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import type { Actor } from "./actor.ts";
import { AppError } from "./errors.ts";
import type { Role } from "./rules.ts";
import { actorFromToken } from "./services/accounts.ts";

const COOKIE = "internhub_session";

export const sessionToken = async () => (await cookies()).get(COOKIE)?.value;

export const getActor = cache(async (): Promise<Actor | null> => {
  const token = await sessionToken();
  return token ? actorFromToken(token) : null;
});

export async function setSessionCookie(session: { token: string; expiresAt: Date }) {
  (await cookies()).set(COOKIE, session.token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: session.expiresAt,
  });
}
export const clearSessionCookie = async () => void (await cookies()).delete(COOKIE);

export const home = (role: Role) => `/${role}`;

/** Page guard. Services repeat the check; this only decides where to send the visitor. */
export async function requirePage(...roles: Role[]) {
  const actor = await getActor();
  if (!actor) redirect("/login");
  if (roles.length && !roles.includes(actor.role)) redirect(home(actor.role));
  return actor;
}

// The last hop is the one our own proxy added; earlier entries are whatever the client sent.
export const clientIp = async () => (await headers()).get("x-forwarded-for")?.split(",").at(-1)?.trim() || "local";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function uuidParam(value: string) {
  if (!UUID.test(value)) notFound();
  return value;
}

/** For pages: turn a service "not found / not yours" into the 404 page. */
export async function orNotFound<T>(promise: Promise<T>): Promise<T> {
  try {
    return await promise;
  } catch (error) {
    if (error instanceof AppError && [403, 404].includes(error.status)) notFound();
    throw error;
  }
}
