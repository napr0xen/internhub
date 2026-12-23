import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema.ts";

const connect = () => {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  const client = postgres(url, { max: 10, onnotice: () => {} });
  return { client, db: drizzle(client, { schema }) };
};

// One pool per process (also survives dev hot reload); created on first use so `next build` needs no database.
const store = globalThis as unknown as { internhub?: ReturnType<typeof connect> };
export const getDb = () => (store.internhub ??= connect()).db;
export const closeDb = async () => {
  await store.internhub?.client.end();
  store.internhub = undefined;
};
export { schema };
