import { PGlite } from "@electric-sql/pglite";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import * as schema from "@/server/db/schema";

/** In-memory Postgres with the real migrations applied. Used via vi.mock("@/server/db/client"). */
export async function createTestDb() {
  const client = new PGlite();
  const db = drizzle({ client, schema });
  await migrate(db, { migrationsFolder: "drizzle" });
  return { db, closeDb: async () => client.close() };
}

export async function resetDb(db: { execute: (q: ReturnType<typeof sql>) => Promise<unknown> }) {
  await db.execute(
    sql`TRUNCATE login_failures, room_answers, room_players, rooms, hosts, responses, attempts, participants, options, questions, quizzes CASCADE`,
  );
}
