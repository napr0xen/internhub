import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { closeDb, getDb } from "../src/lib/db/index.ts";

const BASE = "postgres://internhub:internhub@localhost:54329";

/** A new, empty, migrated database for one test run. Nothing existing is touched; `docker compose down -v` clears them. */
export async function freshDatabase(prefix: "internhub_test" | "internhub_e2e") {
  const name = `${prefix}_${Date.now()}`;
  const admin = postgres(`${BASE}/internhub`, { max: 1, onnotice: () => {} });
  await admin.unsafe(`create database ${name}`);
  await admin.end();
  const url = `${BASE}/${name}`;
  process.env.DATABASE_URL = url;
  await migrate(getDb(), { migrationsFolder: "drizzle" });
  await closeDb();
  return url;
}
