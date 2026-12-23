import { migrate } from "drizzle-orm/postgres-js/migrator";
import { closeDb, getDb } from "../src/lib/db/index.ts";

await migrate(getDb(), { migrationsFolder: "drizzle" });
await closeDb();
console.log("Migrations applied.");
