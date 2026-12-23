// Starts the built app for browser tests: fresh database, one administrator, then `next start`.
import { spawn } from "node:child_process";
import { closeDb } from "../../src/lib/db/index.ts";
import { createAdmin } from "../../src/lib/services/accounts.ts";
import { freshDatabase } from "../database.ts";

const url = await freshDatabase("internhub_e2e");
await createAdmin({ name: "E2E Admin", email: "admin@example.test", password: "e2e-test-password" });
await closeDb();

const server = spawn("npx", ["next", "start", "-p", "3100"], {
  stdio: "inherit",
  env: { ...process.env, DATABASE_URL: url, APP_URL: "http://localhost:3100", REGISTER_LIMIT: "100" },
});
for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, () => server.kill(signal));
server.on("exit", (code) => process.exit(code ?? 0));
