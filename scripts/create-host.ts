/**
 * Create a host who can run rooms, or reset a host's password.
 *   npm run host:create -- --username aryan --name "Aryan B"
 *   npm run host:create -- --username aryan --reset
 * The password is read from HOST_PASSWORD, or prompted for.
 */
import { createInterface } from "node:readline/promises";
import { parseArgs } from "node:util";
import { eq } from "drizzle-orm";
import { CreateHostInputSchema } from "../src/lib/schemas";
import { closeDb, db } from "../src/server/db/client";
import { hosts } from "../src/server/db/schema";
import { hashPassword } from "../src/server/rooms/crypto";

const { values } = parseArgs({
  options: { username: { type: "string" }, name: { type: "string" }, reset: { type: "boolean", default: false } },
});

async function readPassword(): Promise<string> {
  if (process.env.HOST_PASSWORD) return process.env.HOST_PASSWORD;
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await rl.question("Password (min 10 chars, shown as you type): ");
  rl.close();
  return answer;
}

try {
  const password = await readPassword();
  const parsed = CreateHostInputSchema.safeParse({
    username: values.username,
    displayName: values.name ?? values.username,
    password,
  });
  if (!parsed.success) {
    for (const issue of parsed.error.issues) console.error(`✗ ${issue.path.join(".")}: ${issue.message}`);
    process.exitCode = 1;
  } else if (values.reset) {
    const updated = await db
      .update(hosts)
      .set({ passwordHash: hashPassword(parsed.data.password) })
      .where(eq(hosts.username, parsed.data.username))
      .returning({ id: hosts.id });
    if (updated.length === 0) {
      console.error(`✗ No host "${parsed.data.username}"`);
      process.exitCode = 1;
    } else console.log(`✓ Password reset for "${parsed.data.username}"`);
  } else {
    const [existing] = await db.select({ id: hosts.id }).from(hosts).where(eq(hosts.username, parsed.data.username));
    if (existing) {
      console.error(`✗ Host "${parsed.data.username}" already exists (use --reset to change the password)`);
      process.exitCode = 1;
    } else {
      await db.insert(hosts).values({
        username: parsed.data.username,
        displayName: parsed.data.displayName,
        passwordHash: hashPassword(parsed.data.password),
      });
      console.log(`✓ Host "${parsed.data.username}" created`);
    }
  }
} finally {
  await closeDb();
}
