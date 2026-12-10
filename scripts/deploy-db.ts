/**
 * Runs before every production build (see "vercel-build" in package.json):
 *   1. applies pending migrations in drizzle/
 *   2. loads every quizzes/*.json, so a quiz added to the repo appears for hosts after deploy.
 * A quiz that has already been played is kept as it is (its answer key must not change under
 * existing scores); publish changes under a new slug.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { migrate as migrateNeon } from "drizzle-orm/neon-serverless/migrator";
import { migrate as migratePglite } from "drizzle-orm/pglite/migrator";
import { QuizFileSchema } from "../src/lib/schemas";
import { closeDb, db } from "../src/server/db/client";
import { loadQuizFile } from "../src/server/quiz/load";

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set. Connect a Neon database to this Vercel project first.");
  process.exit(1);
}

const local = process.env.DATABASE_URL.startsWith("pglite:");
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- one db object, two drivers (see client.ts)
await (local ? migratePglite(db as any, { migrationsFolder: "drizzle" }) : migrateNeon(db, { migrationsFolder: "drizzle" }));
console.log("✓ migrations applied");

for (const name of readdirSync("quizzes").filter((f) => f.endsWith(".json"))) {
  const file = QuizFileSchema.parse(JSON.parse(readFileSync(join("quizzes", name), "utf8")));
  try {
    const { action } = await loadQuizFile(file);
    console.log(`✓ ${name}: ${action}`);
  } catch (e) {
    console.log(`• ${name}: kept as is (${(e as Error).message})`);
  }
}
await closeDb();
