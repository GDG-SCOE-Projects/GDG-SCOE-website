import "server-only";
import { mkdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { Pool } from "@neondatabase/serverless";
import { drizzle as drizzleNeon } from "drizzle-orm/neon-serverless";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { env } from "@/server/env";
import * as schema from "./schema";

/**
 * Production: Neon over WebSockets (supports the interactive transactions used by submissions
 * and host commands).
 * Local development: DATABASE_URL="pglite:./.localdb" runs a real Postgres inside this process,
 * stored in that folder — no account or install needed. Create it with `npm run db:local`.
 */
const isLocal = env.DATABASE_URL.startsWith("pglite:");

const pool = isLocal ? null : new Pool({ connectionString: env.DATABASE_URL, connectionTimeoutMillis: 5000 });
const localDir = isLocal ? env.DATABASE_URL.slice("pglite:".length) : "";
if (isLocal) mkdirSync(localDir, { recursive: true });
// Next.js can load this module more than once (server actions and route handlers are bundled
// separately). PGlite keeps state in memory, so every copy must share the one instance.
const shared = globalThis as unknown as { __gdgPglite?: PGlite };
const local = isLocal ? (shared.__gdgPglite ??= new PGlite(localDir)) : null;

const neonDb = () => drizzleNeon({ client: pool!, schema });
// Both are Postgres drivers with the same query API; typed as the production one.
export const db = (local ? (drizzlePglite({ client: local, schema }) as unknown as ReturnType<typeof neonDb>) : neonDb());
export type Db = typeof db;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

/** Scripts call this before exiting so the process doesn't hang on open sockets. */
export async function closeDb() {
  await pool?.end();
  await local?.close();
}
