import "server-only";
import { z } from "zod";

/**
 * Validated server environment. Import `env` instead of reading process.env directly,
 * so a missing or malformed variable fails loudly rather than mid-request.
 * Google OAuth values are optional until sign-in is implemented.
 */
const optionalString = z.union([z.string().min(1), z.literal("")]).optional();

const EnvSchema = z.object({
  /** A postgres:// URL (Neon), or pglite:<folder> for a local development database. */
  DATABASE_URL: z.string().refine((v) => v.startsWith("pglite:") || URL.canParse(v), "Must be a database URL or pglite:<folder>"),
  /** Signs host session cookies (and Auth.js sessions later). */
  AUTH_SECRET: z.string().min(32),
  AUTH_GOOGLE_ID: optionalString,
  AUTH_GOOGLE_SECRET: optionalString,
  AUTH_REDIRECT_PROXY_URL: z.union([z.url(), z.literal("")]).optional(),
  /** Shared code coordinators enter to create a host account. Unset = sign-up disabled. */
  HOST_SIGNUP_CODE: z.union([z.string().min(6), z.literal("")]).optional(),
});

export const env = EnvSchema.parse(process.env);
