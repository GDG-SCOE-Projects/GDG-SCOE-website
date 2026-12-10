import "server-only";

/** Postgres error code for a unique-constraint violation. Drizzle may wrap the driver error in `cause`. */
export function isUniqueViolation(error: unknown, constraint?: string): boolean {
  let e: unknown = error;
  for (let depth = 0; e && depth < 4; depth++) {
    const err = e as { code?: string; constraint?: string; message?: string; cause?: unknown };
    if (err.code === "23505") {
      if (!constraint) return true;
      return err.constraint === constraint || (err.message ?? "").includes(constraint);
    }
    e = err.cause;
  }
  return false;
}
