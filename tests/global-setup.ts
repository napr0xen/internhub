import { freshDatabase } from "./database.ts";

export default async function setup() {
  await freshDatabase("internhub_test"); // sets DATABASE_URL, inherited by the test workers
}
