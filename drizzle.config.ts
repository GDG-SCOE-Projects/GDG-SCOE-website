import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";

config({ path: ".env.local" });

const url = process.env.DATABASE_URL ?? "";
const local = url.startsWith("pglite:");

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/server/db/schema.ts",
  out: "./drizzle",
  // pglite:<folder> = the local development database (see src/server/db/client.ts).
  ...(local ? { driver: "pglite" as const, dbCredentials: { url: url.slice("pglite:".length) } } : { dbCredentials: { url } }),
  strict: true,
  verbose: true,
});
