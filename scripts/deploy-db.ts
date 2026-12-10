/**
 * Runs before every production build (see "vercel-build" in package.json):
 *   1. applies pending migrations in drizzle/
 *   2. creates or updates the admin account from ADMIN_USERNAME / ADMIN_PASSWORD
 *   3. adds each quizzes/*.json that isn't in the database yet, so a quiz committed to the repo
 *      appears for staff after deploy. Existing quizzes are left alone: after the first load,
 *      the admin edits them in the app, and a redeploy must not overwrite those edits.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { migrate as migrateNeon } from "drizzle-orm/neon-serverless/migrator";
import { migrate as migratePglite } from "drizzle-orm/pglite/migrator";
import { eq } from "drizzle-orm";
import { QuizFileSchema } from "../src/lib/schemas";
import { closeDb, db } from "../src/server/db/client";
import { quizzes } from "../src/server/db/schema";
import { loadQuizFile } from "../src/server/quiz/load";
import { ensureAdmin } from "../src/server/rooms/staff";

process.env.DATABASE_URL ||= process.env.POSTGRES_URL;
if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set. Connect a Neon database to this Vercel project first.");
  process.exit(1);
}

const local = process.env.DATABASE_URL.startsWith("pglite:");
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- one db object, two drivers (see client.ts)
await (local ? migratePglite(db as any, { migrationsFolder: "drizzle" }) : migrateNeon(db, { migrationsFolder: "drizzle" }));
console.log("✓ migrations applied");

const adminUser = (process.env.ADMIN_USERNAME || "admin").trim().toLowerCase();
const adminPassword = process.env.ADMIN_PASSWORD ?? "";
if (adminPassword.length >= 10) {
  console.log(`✓ admin "${adminUser}": ${await ensureAdmin(adminUser, adminPassword)}`);
} else {
  console.warn("! ADMIN_PASSWORD is missing or shorter than 10 characters: admin account not set. Nobody can sign in at /admin until it is.");
}

for (const name of readdirSync("quizzes").filter((f) => f.endsWith(".json"))) {
  const file = QuizFileSchema.parse(JSON.parse(readFileSync(join("quizzes", name), "utf8")));
  const [existing] = await db.select({ id: quizzes.id }).from(quizzes).where(eq(quizzes.slug, file.slug)).limit(1);
  if (existing) {
    console.log(`• ${name}: already loaded, left as is`);
    continue;
  }
  await loadQuizFile(file);
  console.log(`✓ ${name}: added`);
}
await closeDb();
