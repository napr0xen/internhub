import { AppError, forbidden } from "./errors.ts";
import type { Role } from "./rules.ts";

/** The authenticated user, loaded from the session on the server. Services authorize against this only. */
export type Actor = {
  id: string;
  name: string;
  email: string;
  role: Role;
  companyId: string | null;
  companyStatus: "active" | "disabled" | null;
};

export function assertRole(actor: Actor | null, ...roles: Role[]): asserts actor is Actor {
  if (!actor) throw new AppError("Please sign in to continue.", 401);
  if (!roles.includes(actor.role)) throw forbidden();
}

/** Employer who belongs to a company that is allowed to recruit. Returns the company id. */
export function employerCompany(actor: Actor | null): string {
  assertRole(actor, "employer");
  if (!actor.companyId) throw forbidden();
  if (actor.companyStatus !== "active") throw new AppError("Your company account has been disabled.", 403);
  return actor.companyId;
}
