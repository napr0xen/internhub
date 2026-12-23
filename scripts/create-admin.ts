// The only way to create an administrator. Run by someone with server and database access.
import { closeDb } from "../src/lib/db/index.ts";
import { createAdmin } from "../src/lib/services/accounts.ts";

const { ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME } = process.env;
if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
  console.error("Set ADMIN_EMAIL and ADMIN_PASSWORD (at least 10 characters) in the environment.");
  process.exit(1);
}
try {
  await createAdmin({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD, name: ADMIN_NAME || "Administrator" });
  console.log("Administrator created.");
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
} finally {
  await closeDb();
}
