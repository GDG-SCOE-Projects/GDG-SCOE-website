import "server-only";
import { Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import { env } from "@/server/env";
import * as schema from "./schema";

// WebSocket-backed pool: supports the interactive transactions used by submissions and host commands.
const pool = new Pool({ connectionString: env.DATABASE_URL, connectionTimeoutMillis: 5000 });

export const db = drizzle({ client: pool, schema });
export type Db = typeof db;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

/** Scripts call this before exiting so the process doesn't hang on open sockets. */
export async function closeDb() {
  await pool.end();
}
